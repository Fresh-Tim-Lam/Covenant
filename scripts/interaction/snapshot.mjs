/**
 * 交互剧本快照沉淀与回放（P1-10）。设计：docs/design/snapshot-replay-design.md
 * 契约：docs/audits/interaction/contract.md「快照与回放」。
 *
 *   createSnapshot({name,scenario,steps,results,distSha256,commit,...}) -> {dir,meta,results}
 *   loadSnapshot(dirOrName) -> {dir,meta,steps,results}
 *   compareSnapshot(replayResults,snapshot,{consoleErrors}) -> {status,diffs,screenshotDiffs,summary}
 *   listSnapshots(root) -> [{name,dir,createdAt,scenario,commit,distSha256,total,passed}]
 *   finalizeRun({...}) -> run.mjs 收尾（--snapshot/--replay/--accept），返回退出码
 *
 * 快照三要素：①输入 steps；②输出 results + screenshots；③环境 commit/distSha256。
 * 不可变：同名快照已存在时抛错；只有人工 `--accept` 才 overwrite。
 *
 * CLI：node scripts/interaction/snapshot.mjs list [--root <dir>]
 *      node scripts/interaction/snapshot.mjs compare <name> [--report <report.json>] [--root <dir>]
 * 退出码：0 identical / 1 changed / 2 broken（与 run.mjs --replay 一致）
 */
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

export const SNAPSHOT_SCHEMA = "covenant-snapshot/v1";
export const SNAPSHOT_ARTIFACTS = ["snapshot.json", "steps.json", "results.json", "summary.md"];

export class SnapshotError extends Error {
  constructor(code, message) { super(message); this.name = "SnapshotError"; this.code = code; }
}

const cwd = () => process.cwd();
export const defaultSnapshotsRoot = (base = cwd()) => resolve(base, "docs/audits/snapshots");
export const sha256Text = (text) => createHash("sha256").update(String(text)).digest("hex");
export const sha256File = (file) => (file && existsSync(file) ? createHash("sha256").update(readFileSync(file)).digest("hex") : null);

function readJson(file, what) {
  try { return JSON.parse(readFileSync(file, "utf8")); }
  catch (err) { throw new SnapshotError("corrupt", `快照文件损坏/缺失（${what}）：${file}（${err.message}）`); }
}
function writeJson(file, value) { writeFileSync(file, JSON.stringify(value, null, 2) + "\n", "utf8"); }
function safeName(name) {
  if (typeof name !== "string" || !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(name)) throw new SnapshotError("bad-name", `非法快照名「${name}」：只允许字母数字与 . _ -`);
  return name;
}
const norm = (value) => JSON.stringify(value === undefined ? null : value);
const resultSummary = (results) => ({ total: results.length, passed: results.filter((r) => r && r.pass).length, failed: results.filter((r) => !(r && r.pass)).length });

/** 把运行结果规范化为快照结构，并复制截图到 screenshots/。 */
function materializeResults(results, dir, screenshotDir, base) {
  const shotsDir = join(dir, "screenshots");
  mkdirSync(shotsDir, { recursive: true });
  const used = new Set();
  return results.map((r, i) => {
    const step = r && r.step != null ? r.step : i + 1;
    let source = r && r.screenshot ? resolve(base, r.screenshot) : null;
    if (source && !existsSync(source) && screenshotDir) source = join(resolve(base, screenshotDir), basename(source));
    const out = { step, action: r?.action ?? "unknown", desc: r?.desc ?? "", pass: Boolean(r?.pass) };
    if (r?.value !== undefined) out.value = r.value;
    if (r?.error) out.error = String(r.error);
    if (r?.ms != null) out.ms = r.ms;
    if (source) {
      if (!existsSync(source)) throw new SnapshotError("screenshot-missing", `第 ${step} 步截图不存在：${source}`);
      const raw = basename(source);
      let fileName = raw.startsWith(`${String(step).padStart(2, "0")}-`) ? raw : `${String(step).padStart(2, "0")}-${raw}`;
      if (used.has(fileName)) fileName = `${String(i + 1).padStart(2, "0")}-${raw}`;
      used.add(fileName);
      copyFileSync(source, join(shotsDir, fileName));
      out.screenshot = `screenshots/${fileName}`;
      out.screenshotSha256 = sha256File(join(shotsDir, fileName));
    } else { out.screenshot = null; out.screenshotSha256 = null; }
    return out;
  });
}

function summaryMarkdown({ name, meta, results }) {
  const rows = results.map((r) => `| ${r.step} | ${r.action} | ${String(r.desc).replace(/\|/g, "\\|")} | ${r.pass ? "pass" : "fail"} | ${(r.error ? r.error.slice(0, 60) : r.value !== undefined ? JSON.stringify(r.value) : "").replace(/\|/g, "\\|")} |`).join("\n");
  return `# 交互快照：${name}\n\n> 由 scripts/interaction/snapshot.mjs 生成；除人工 \`--accept\` 外不可变。\n\n` +
    `- 场景：\`${meta.scenario.name}\`${meta.scenario.file ? `（${meta.scenario.file}）` : ""}\n- 创建时间：${meta.createdAt}\n` +
    `- commit：${meta.env.commit ?? "（非 git 环境）"}\n- dist sha256：${meta.env.distSha256 ?? "（未采集）"}\n` +
    `- 通过率：**${meta.counts.passed}/${meta.counts.total}**（failed ${meta.counts.failed}）\n` +
    `- 浏览器：${meta.env.browser ?? "Edge headless（剧本运行器默认）"}\n\n` +
    `## 步骤结果\n\n| # | action | desc | 结果 | 断言值/错误 |\n|---|---|---|---|---|\n${rows}\n\n` +
    `## 已知差异\n\n- ${meta.knownDifferences?.length ? meta.knownDifferences.join("\n- ") : "无（快照创建时剧本全绿）"}\n\n` +
    `## 截图\n\n${results.filter((r) => r.screenshot).map((r) => `- \`${r.screenshot}\`（${r.screenshotSha256?.slice(0, 12) ?? "?"}）`).join("\n") || "- 无"}\n`;
}

/** 沉淀一次运行结果为快照（默认写 docs/audits/snapshots/<name>/）。 */
export function createSnapshot(opts = {}) {
  const {
    name, scenario, steps, results, distSha256 = null, commit = null, screenshotDir = null,
    root = defaultSnapshotsRoot(), overwrite = false, now = new Date(), consoleErrors = [],
    knownDifferences = [], browser = null, base = cwd(),
  } = opts;
  safeName(name);
  if (!scenario || typeof scenario !== "object") throw new SnapshotError("bad-input", "缺少 scenario");
  if (!Array.isArray(steps)) throw new SnapshotError("bad-input", "steps 必须是数组");
  if (!Array.isArray(results)) throw new SnapshotError("bad-input", "results 必须是数组");
  const dir = join(root, name);
  if (existsSync(join(dir, "snapshot.json")) && !overwrite) {
    throw new SnapshotError("exists", `快照「${name}」已存在且不可变；人工审差异后用 --accept 更新：${dir}`);
  }
  mkdirSync(dir, { recursive: true });
  const normalized = materializeResults(results, dir, screenshotDir, base);
  const meta = {
    schema: SNAPSHOT_SCHEMA, name, createdAt: now.toISOString(),
    scenario: { name: scenario.name ?? name, file: scenario.file ? String(scenario.file).split("\\").join("/") : null, desc: scenario.desc ?? "" },
    env: { commit, distSha256, browser, node: process.version, platform: process.platform },
    counts: resultSummary(normalized), consoleErrors: consoleErrors.length, knownDifferences,
  };
  writeJson(join(dir, "snapshot.json"), meta);
  writeJson(join(dir, "steps.json"), { schema: SNAPSHOT_SCHEMA, scenario: scenario.name ?? name, steps });
  writeJson(join(dir, "results.json"), { schema: SNAPSHOT_SCHEMA, results: normalized });
  writeFileSync(join(dir, "summary.md"), summaryMarkdown({ name, meta, results: normalized }), "utf8");
  return { dir, meta, results: normalized };
}

/** 读取快照（目录或快照名）。截图路径解析为绝对路径：results[*].screenshotPath。 */
export function loadSnapshot(input, { root = defaultSnapshotsRoot(), base = cwd() } = {}) {
  let dir = resolve(base, input);
  if (!existsSync(dir)) dir = join(root, input);
  if (!existsSync(join(dir, "snapshot.json"))) throw new SnapshotError("not-found", `找不到快照：${input}（${dir}）`);
  for (const file of SNAPSHOT_ARTIFACTS) if (!existsSync(join(dir, file))) throw new SnapshotError("corrupt", `快照缺少约定产物：${file}`);
  const meta = readJson(join(dir, "snapshot.json"), "snapshot.json");
  const stepsDoc = readJson(join(dir, "steps.json"), "steps.json");
  const resultsDoc = readJson(join(dir, "results.json"), "results.json");
  if (meta.schema !== SNAPSHOT_SCHEMA) throw new SnapshotError("corrupt", `快照 schema 不匹配：${meta.schema}`);
  if (!Array.isArray(stepsDoc.steps) || !Array.isArray(resultsDoc.results)) throw new SnapshotError("corrupt", "steps/results 不是数组");
  const results = resultsDoc.results.map((r) => ({ ...r, screenshotPath: r.screenshot ? join(dir, r.screenshot) : null }));
  return { dir, meta, steps: stepsDoc.steps, results };
}

/**
 * 回放结果与快照比对。v0 判据 = 断言值 + 步骤成败 + 截图存在性；
 * 截图哈希只记录不判失败（实测同一交互两次运行 PNG 编码不稳定，见 contract.md）。
 */
export function compareSnapshot(replayResults, snapshot, { consoleErrors = null } = {}) {
  const diffs = [];
  const screenshotDiffs = [];
  const summary = { total: 0, changed: 0, screenshotHashesChanged: 0 };
  if (!snapshot || !Array.isArray(snapshot.results)) return { status: "broken", diffs: [{ step: null, kind: "snapshot-invalid", expected: "loaded snapshot", actual: null }], screenshotDiffs, summary };
  if (!Array.isArray(replayResults)) return { status: "broken", diffs: [{ step: null, kind: "replay-invalid", expected: "results array", actual: null }], screenshotDiffs, summary };
  const expected = snapshot.results;
  const total = Math.max(expected.length, replayResults.length);
  let missingScreenshots = 0;
  if (expected.length !== replayResults.length) diffs.push({ step: null, kind: "step-count", expected: expected.length, actual: replayResults.length });
  for (let i = 0; i < total; i++) {
    const e = expected[i];
    const a = replayResults[i];
    const step = (e && e.step) ?? (a && a.step) ?? i + 1;
    if (!e) { diffs.push({ step, kind: "extra-step", expected: null, actual: a?.action ?? null }); continue; }
    if (!a) { diffs.push({ step, kind: "missing-step", expected: e.action, actual: null }); continue; }
    if (e.screenshot && (!e.screenshotPath || !existsSync(e.screenshotPath))) { missingScreenshots++; diffs.push({ step, kind: "screenshot-missing", expected: e.screenshot, actual: null }); }
    if (a.screenshot && !existsSync(a.screenshot)) { missingScreenshots++; diffs.push({ step, kind: "replay-screenshot-missing", expected: null, actual: a.screenshot }); }
    if (Boolean(e.pass) !== Boolean(a.pass)) { diffs.push({ step, kind: "pass", expected: Boolean(e.pass), actual: Boolean(a.pass) }); continue; }
    if (norm(e.value) !== norm(a.value)) diffs.push({ step, kind: "value", expected: e.value ?? null, actual: a.value ?? null });
    else if (e.error && a.error && e.error !== a.error) diffs.push({ step, kind: "error", expected: e.error, actual: a.error });
    if (e.screenshot && a.screenshot && e.screenshotSha256) {
      const actualHash = sha256File(a.screenshot);
      if (actualHash && actualHash !== e.screenshotSha256) screenshotDiffs.push({ step, expected: e.screenshotSha256, actual: actualHash });
    }
  }
  if (consoleErrors && consoleErrors.length > 0) diffs.push({ step: null, kind: "console-errors", expected: 0, actual: consoleErrors.length, sample: consoleErrors.slice(0, 3) });
  const status = missingScreenshots > 0 ? "broken" : diffs.length > 0 ? "changed" : "identical";
  return { status, diffs, screenshotDiffs, summary: { total, changed: diffs.length, screenshotHashesChanged: screenshotDiffs.length } };
}

/** 列出快照（按创建时间升序）；损坏快照不抛错，标记 error。 */
export function listSnapshots(root = defaultSnapshotsRoot()) {
  if (!existsSync(root)) return [];
  return readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => {
    try {
      const snap = loadSnapshot(join(root, d.name));
      return {
        name: d.name, dir: snap.dir, createdAt: snap.meta.createdAt,
        scenario: snap.meta.scenario?.name ?? null, commit: snap.meta.env?.commit ?? null,
        distSha256: snap.meta.env?.distSha256 ?? null,
        total: snap.meta.counts?.total ?? snap.results.length, passed: snap.meta.counts?.passed ?? null,
      };
    } catch (err) { return { name: d.name, dir: join(root, d.name), error: String(err.message) }; }
  }).sort((a, b) => (a.error ? 1 : 0) - (b.error ? 1 : 0) || String(a.createdAt ?? "").localeCompare(String(b.createdAt ?? "")));
}

/** 场景第一步若指向 file:// 本地文件则取该文件 sha256；否则回退 dist/covenant.html。 */
export function computeDistSha256(scenario, base = cwd()) {
  const url = (scenario?.steps ?? []).map((s) => s?.url).find((u) => typeof u === "string" && u.startsWith("file://"));
  let file = null;
  if (url) { try { file = fileURLToPath(url); } catch { file = null; } }
  if (!file || !existsSync(file)) file = resolve(base, "dist/covenant.html");
  return sha256File(file);
}

/** 当前 commit（非 git 环境返回 null）。 */
export function detectCommit(base = cwd()) {
  try { return execFileSync("git", ["rev-parse", "--short", "HEAD"], { cwd: base, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null; }
  catch { return null; }
}

/** run.mjs 收尾：--snapshot/--replay/--accept 分支，返回进程退出码。 */
export function finalizeRun({ scenario, scenarioFile = null, results, consoleErrors = [], failed = false, snapshotName = null, replay = null, accept = false, browser = null, base = cwd() }) {
  const root = defaultSnapshotsRoot(base);
  const scenarioMeta = { name: scenario?.name ?? "scenario", file: scenarioFile, desc: scenario?.desc ?? "" };
  const distSha256 = computeDistSha256(scenario, base);
  const commit = detectCommit(base);
  const snapArgs = (overwrite) => ({ name: snapshotName ?? undefined, scenario: scenarioMeta, steps: scenario?.steps ?? [], results, distSha256, commit, browser, consoleErrors, base, overwrite });
  if (snapshotName) {
    if (failed) { console.error(`✗ 剧本未全绿，拒绝沉淀快照「${snapshotName}」`); return 1; }
    try {
      const created = createSnapshot(snapArgs(false));
      console.log(`\n快照已沉淀: ${created.dir}（${created.meta.counts.passed}/${created.meta.counts.total}，dist ${String(created.meta.env.distSha256 ?? "").slice(0, 12)}）`);
    } catch (err) { console.error(`✗ 快照沉淀失败：${err.message}`); return 2; }
  }
  if (!replay) return failed ? 1 : 0;
  let snap;
  try { snap = loadSnapshot(replay, { root, base }); } catch (err) { console.error(`✗ ${err.message}`); return 2; }
  if (failed) { console.error("✗ 回放剧本本身未跑绿 → broken"); return 2; }
  const cmp = compareSnapshot(results, snap, { consoleErrors: consoleErrors.length ? consoleErrors : null });
  printCompare(snap.meta.name ?? replay, cmp);
  if (cmp.status === "identical") return 0;
  if (!accept) return cmp.status === "changed" ? 1 : 2;
  try {
    createSnapshot({ ...snapArgs(true), name: snap.meta.name, browser: browser ?? snap.meta.env?.browser ?? null });
    console.log(`\n已 --accept：快照「${snap.meta.name}」已用本次结果更新（人工确认差异后生效）`);
    return 0;
  } catch (err) { console.error(`✗ --accept 更新失败：${err.message}`); return 2; }
}

function usage() {
  return "用法：node scripts/interaction/snapshot.mjs list [--root <dir>]\n      node scripts/interaction/snapshot.mjs compare <name> [--report <report.json>] [--root <dir>]";
}
function printCompare(name, cmp) {
  const label = cmp.status === "identical" ? "基本一致（identical）" : cmp.status === "changed" ? "有差异（changed）" : "环境/证据损坏（broken）";
  console.log(`快照 ${name} 比对：${label}`);
  console.log(`  步骤 ${cmp.summary.total}；差异 ${cmp.summary.changed}；截图哈希变化 ${cmp.summary.screenshotHashesChanged}（哈希仅记录，不判失败）`);
  for (const d of cmp.diffs) console.log(`  ✗ step ${d.step ?? "-"} ${d.kind}: 期望 ${JSON.stringify(d.expected)} 实际 ${JSON.stringify(d.actual)}`);
}

/** CLI 入口（返回退出码，便于测试）。 */
export function main(argv = process.argv.slice(2), { base = cwd() } = {}) {
  const valueOf = (flag) => { const i = argv.indexOf(flag); return i >= 0 ? argv[i + 1] : undefined; };
  const root = valueOf("--root") ? resolve(base, valueOf("--root")) : defaultSnapshotsRoot(base);
  const positional = argv.filter((a, i) => !a.startsWith("--") && !["--root", "--report"].includes(argv[i - 1]));
  if (positional[0] === "list") {
    const snaps = listSnapshots(root);
    if (!snaps.length) { console.log(`（无快照）${root}`); return 0; }
    console.log(`快照根目录：${root}`);
    for (const s of snaps) console.log(s.error ? `  ✗ ${s.name}  ${s.error}` : `  ${s.name}  ${s.scenario ?? "?"}  ${s.passed}/${s.total}  ${s.createdAt}  commit=${s.commit ?? "?"}  dist=${(s.distSha256 ?? "").slice(0, 12)}`);
    return 0;
  }
  if (positional[0] === "compare") {
    const name = positional[1];
    if (!name) { console.error(usage()); return 2; }
    let snap;
    try { snap = loadSnapshot(name, { root, base }); } catch (err) { console.error(`✗ ${err.message}`); return 2; }
    const reportPath = valueOf("--report") ? resolve(base, valueOf("--report")) : resolve(base, "docs/audits/interaction", snap.meta.scenario?.name ?? name, "report.json");
    if (!existsSync(reportPath)) { console.error(`✗ 找不到回放报告：${reportPath}（先跑 run.mjs 剧本）`); return 2; }
    const report = readJson(reportPath, "report.json");
    const cmp = compareSnapshot(report.steps ?? [], snap, { consoleErrors: report.consoleErrors ?? [] });
    printCompare(name, cmp);
    return cmp.status === "identical" ? 0 : cmp.status === "changed" ? 1 : 2;
  }
  console.error(usage());
  return 2;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) process.exit(main());
