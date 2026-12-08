/**
 * scripts/interaction/snapshot.mjs 单测（node:test）。
 * 运行：node --test scripts/interaction/snapshot.test.mjs
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, unlinkSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  SNAPSHOT_SCHEMA,
  SnapshotError,
  compareSnapshot,
  createSnapshot,
  listSnapshots,
  loadSnapshot,
  sha256File,
  sha256Text,
} from "./snapshot.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const SNAPSHOT_CLI = join(HERE, "snapshot.mjs");

const PNG_A = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000000", "hex");
const PNG_B = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000001", "hex");
const PNG_C = Buffer.from("89504e470d0a1a0a0000000d4948445200000001000000010806000002", "hex");

function makeRoot(prefix = "covenant-snapshot-") {
  return mkdtempSync(join(tmpdir(), prefix));
}
function writeShots(dir, count = 3) {
  mkdirSync(dir, { recursive: true });
  const files = [];
  const bufs = [PNG_A, PNG_B, PNG_C];
  for (let i = 0; i < count; i++) {
    const file = join(dir, `${String(i + 1).padStart(2, "0")}-step.png`);
    writeFileSync(file, bufs[i % bufs.length]);
    files.push(file);
  }
  return files;
}
function fixture({ root, name = "f11", now = new Date("2026-12-09T00:00:00.000Z"), mutateResults } = {}) {
  const shots = writeShots(mkdtempSync(join(tmpdir(), "covenant-shots-")));
  const scenarios = [
    { action: "goto", url: "file:///D:/AAA_Project/Covenant/dist/covenant.html", desc: "打开看板" },
    { action: "assertEval", fn: "() => true", expect: true, desc: "图例断言" },
    { action: "click", selector: "#cvn-legend", desc: "折叠图例" },
  ];
  const results = [
    { step: 1, action: "goto", desc: "打开看板", pass: true, ms: 120, screenshot: shots[0] },
    { step: 2, action: "assertEval", desc: "图例断言", pass: true, ms: 20, screenshot: shots[1], value: true },
    { step: 3, action: "click", desc: "折叠图例", pass: true, ms: 15, screenshot: shots[2] },
  ];
  if (mutateResults) mutateResults(results);
  const snap = createSnapshot({
    name,
    scenario: { name: "feature11-legend", file: "scripts/interaction/feature11-legend.json", desc: "F11 图例" },
    steps: scenarios,
    results,
    distSha256: "a".repeat(64),
    commit: "f4146c8",
    root,
    now,
    browser: "Edge headless 156",
    consoleErrors: [],
  });
  return { snap, results, shots, scenarios };
}
function replayOf(snapshot) {
  return snapshot.results.map((r) => ({ ...r, screenshot: r.screenshotPath }));
}

test("createSnapshot：写出约定产物与元数据", () => {
  const root = makeRoot();
  const { snap } = fixture({ root });
  const dir = snap.dir;
  for (const file of ["snapshot.json", "steps.json", "results.json", "summary.md"]) assert.ok(existsSync(join(dir, file)), `缺少 ${file}`);
  const meta = JSON.parse(readFileSync(join(dir, "snapshot.json"), "utf8"));
  assert.equal(meta.schema, SNAPSHOT_SCHEMA);
  assert.equal(meta.name, "f11");
  assert.equal(meta.createdAt, "2026-12-09T00:00:00.000Z");
  assert.equal(meta.scenario.name, "feature11-legend");
  assert.equal(meta.env.commit, "f4146c8");
  assert.equal(meta.env.distSha256, "a".repeat(64));
  assert.deepEqual(meta.counts, { total: 3, passed: 3, failed: 0 });
  const steps = JSON.parse(readFileSync(join(dir, "steps.json"), "utf8"));
  assert.equal(steps.steps.length, 3);
  assert.equal(steps.steps[0].action, "goto");
  const results = JSON.parse(readFileSync(join(dir, "results.json"), "utf8")).results;
  assert.equal(results.length, 3);
  assert.equal(results[1].value, true);
  assert.match(results[0].screenshot, /^screenshots\/01-/);
  assert.equal(results[0].screenshotSha256, sha256File(join(dir, results[0].screenshot)));
  assert.ok(existsSync(join(dir, results[0].screenshot)));
  const summary = readFileSync(join(dir, "summary.md"), "utf8");
  assert.match(summary, /交互快照：f11/);
  assert.match(summary, /3\/3/);
  rmSync(root, { recursive: true, force: true });
});

test("createSnapshot：同名快照不可变，overwrite 才能更新", () => {
  const root = makeRoot();
  const first = fixture({ root });
  assert.throws(() => fixture({ root }), (err) => err instanceof SnapshotError && err.code === "exists");
  first.results[1].value = false;
  first.results[1].pass = false;
  const again = createSnapshot({
    name: "f11", scenario: first.snap.meta.scenario, steps: first.scenarios, results: first.results,
    root, overwrite: true, now: new Date("2026-12-09T01:00:00.000Z"),
  });
  assert.deepEqual(again.meta.counts, { total: 3, passed: 2, failed: 1 });
  rmSync(root, { recursive: true, force: true });
});

test("createSnapshot：非法快照名/缺少输入被拒绝", () => {
  const root = makeRoot();
  assert.throws(() => createSnapshot({ name: "../evil", scenario: {}, steps: [], results: [], root }), (err) => err instanceof SnapshotError && err.code === "bad-name");
  assert.throws(() => createSnapshot({ name: "ok", scenario: null, steps: [], results: [], root }), /缺少 scenario/);
  assert.throws(() => createSnapshot({ name: "ok", scenario: {}, steps: null, results: [], root }), /steps 必须是数组/);
  rmSync(root, { recursive: true, force: true });
});

test("loadSnapshot：按目录或名称读取，截图路径解析为绝对路径", () => {
  const root = makeRoot();
  const { snap } = fixture({ root });
  const byDir = loadSnapshot(snap.dir, { root });
  assert.equal(byDir.meta.name, "f11");
  assert.equal(byDir.steps.length, 3);
  assert.equal(byDir.results[0].screenshotPath, join(snap.dir, byDir.results[0].screenshot));
  assert.ok(existsSync(byDir.results[0].screenshotPath));
  const byName = loadSnapshot("f11", { root });
  assert.equal(byName.dir, snap.dir);
  rmSync(root, { recursive: true, force: true });
});

test("loadSnapshot：缺失/损坏 → SnapshotError", () => {
  const root = makeRoot();
  const { snap } = fixture({ root });
  assert.throws(() => loadSnapshot("nope", { root }), (err) => err instanceof SnapshotError && err.code === "not-found");
  unlinkSync(join(snap.dir, "results.json"));
  assert.throws(() => loadSnapshot(snap.dir, { root }), (err) => err instanceof SnapshotError && err.code === "corrupt");
  rmSync(root, { recursive: true, force: true });
});

test("compareSnapshot：identical（断言值/成败一致）", () => {
  const root = makeRoot();
  const { snap } = fixture({ root });
  const loaded = loadSnapshot(snap.dir, { root });
  const cmp = compareSnapshot(replayOf(loaded), loaded);
  assert.equal(cmp.status, "identical");
  assert.deepEqual(cmp.diffs, []);
  assert.equal(cmp.summary.total, 3);
  // 截图哈希变化只记录，不影响 identical（同一交互两次 PNG 编码可能不同）
  const replay = replayOf(loaded);
  writeFileSync(replay[0].screenshot, Buffer.from("different-bytes"));
  const cmp2 = compareSnapshot(replay, loaded);
  assert.equal(cmp2.status, "identical");
  assert.equal(cmp2.screenshotDiffs.length, 1);
  rmSync(root, { recursive: true, force: true });
});

test("compareSnapshot：changed（断言值变化 / 成败翻转 / 步数变化）", () => {
  const root = makeRoot();
  const { snap } = fixture({ root });
  const loaded = loadSnapshot(snap.dir, { root });
  const valueChanged = replayOf(loaded);
  valueChanged[1] = { ...valueChanged[1], value: false };
  const cmp1 = compareSnapshot(valueChanged, loaded);
  assert.equal(cmp1.status, "changed");
  assert.deepEqual(cmp1.diffs[0], { step: 2, kind: "value", expected: true, actual: false });

  const passFlipped = replayOf(loaded);
  passFlipped[2] = { ...passFlipped[2], pass: false };
  const cmp2 = compareSnapshot(passFlipped, loaded);
  assert.equal(cmp2.status, "changed");
  assert.equal(cmp2.diffs[0].kind, "pass");

  const extra = replayOf(loaded);
  extra.push({ step: 4, action: "assertCount", desc: "多一步", pass: true, value: 1, screenshot: null });
  const cmp3 = compareSnapshot(extra, loaded);
  assert.equal(cmp3.status, "changed");
  assert.ok(cmp3.diffs.some((d) => d.kind === "step-count"));
  assert.ok(cmp3.diffs.some((d) => d.kind === "extra-step"));
  rmSync(root, { recursive: true, force: true });
});

test("compareSnapshot：broken（截图文件缺失 / 输入非法）", () => {
  const root = makeRoot();
  const { snap } = fixture({ root });
  const loaded = loadSnapshot(snap.dir, { root });
  const replay = replayOf(loaded);
  unlinkSync(loaded.results[0].screenshotPath);
  const cmp = compareSnapshot(replay, loaded);
  assert.equal(cmp.status, "broken");
  assert.equal(cmp.diffs[0].kind, "screenshot-missing");
  assert.equal(compareSnapshot(null, loaded).status, "broken");
  assert.equal(compareSnapshot([], null).status, "broken");
  rmSync(root, { recursive: true, force: true });
});

test("compareSnapshot：consoleErrors 视为 changed 回归", () => {
  const root = makeRoot();
  const { snap } = fixture({ root });
  const loaded = loadSnapshot(snap.dir, { root });
  const cmp = compareSnapshot(replayOf(loaded), loaded, { consoleErrors: ["Uncaught TypeError: x"] });
  assert.equal(cmp.status, "changed");
  assert.ok(cmp.diffs.some((d) => d.kind === "console-errors"));
  rmSync(root, { recursive: true, force: true });
});

test("listSnapshots：按创建时间排序；损坏快照标记 error", () => {
  const root = makeRoot();
  fixture({ root, name: "b", now: new Date("2026-12-09T02:00:00.000Z") });
  fixture({ root, name: "a", now: new Date("2026-12-09T01:00:00.000Z") });
  mkdirSync(join(root, "bad"));
  writeFileSync(join(root, "bad", "snapshot.json"), "{not-json");
  const list = listSnapshots(root);
  assert.deepEqual(list.map((s) => s.name), ["a", "b", "bad"]);
  assert.equal(list[0].scenario, "feature11-legend");
  assert.ok(list[2].error);
  rmSync(root, { recursive: true, force: true });
});

test("CLI：list 可跑；compare 对相同/不同报告分别返回 0/1", () => {
  const root = makeRoot();
  const { snap } = fixture({ root });
  const loaded = loadSnapshot(snap.dir, { root });
  const reportPath = join(root, "report.json");
  writeFileSync(reportPath, JSON.stringify({ steps: replayOf(loaded), consoleErrors: [] }), "utf8");
  const list = spawnSync(process.execPath, [SNAPSHOT_CLI, "list", "--root", root], { encoding: "utf8" });
  assert.equal(list.status, 0);
  assert.match(list.stdout, /f11/);
  const compareOk = spawnSync(process.execPath, [SNAPSHOT_CLI, "compare", "f11", "--root", root, "--report", reportPath], { encoding: "utf8" });
  assert.equal(compareOk.status, 0, compareOk.stderr + compareOk.stdout);
  assert.match(compareOk.stdout, /identical/);
  const changed = replayOf(loaded);
  changed[1] = { ...changed[1], value: false };
  writeFileSync(reportPath, JSON.stringify({ steps: changed, consoleErrors: [] }), "utf8");
  const compareChanged = spawnSync(process.execPath, [SNAPSHOT_CLI, "compare", "f11", "--root", root, "--report", reportPath], { encoding: "utf8" });
  assert.equal(compareChanged.status, 1);
  assert.match(compareChanged.stdout, /changed/);
  rmSync(root, { recursive: true, force: true });
});

test("sha256Text/常量：稳定性", () => {
  assert.equal(sha256Text("covenant").length, 64);
  assert.equal(sha256Text("covenant"), sha256Text("covenant"));
  assert.notEqual(sha256Text("a"), sha256Text("b"));
  assert.equal(existsSync(resolve(HERE, "snapshot.mjs")), true);
});
