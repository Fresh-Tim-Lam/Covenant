#!/usr/bin/env node
/**
 * I3 写盘扫描（v0.2 P0-5 / C2）：.cvn.yaml 文档写入唯一走 L3。
 *
 * 规则（docs/design/porting-architecture-v1.md §7 I3）：
 *   1. 文档写入 = 唯一入口 `packages/command/src/writeback/**` → 现存写点冻结在
 *      `scripts/i3-write-baseline.json`（基线后只减不增）；edit-flow 文档写入是
 *      **Lead 签名过渡例外**，P2 迁 L3。
 *   2. 产物写点（dist/evidence/审计/导出/开发脚本）在基线 `whitelist` 里登记；
 *      新增写点既不在基线、也不命中白名单 → FAIL（非零退出）。
 *   3. 基线中已迁移/删除的条目 → warning 提示更新基线（--strict 时也失败）。
 *
 * 识别方式：TypeScript AST 扫描 write/append/rename/copy 等调用（含 .mjs），
 * 不是数据流分析 —— 见基线 owner_rules.limitation。
 *
 * 用法：
 *   node scripts/check-i3-write.mjs            # 门禁：0=PASS，1=有未登记写点
 *   node scripts/check-i3-write.mjs --json     # 机器可读
 *   node scripts/check-i3-write.mjs --strict   # 基线陈旧/白名单未命中也按失败
 *   node scripts/check-i3-write.mjs --help
 *
 * 维护：新写点必须先经 Lead 批准，再登记进基线（sites 或 whitelist）；
 * 迁移完成时删除对应 site（扫描器会提示）。基线属共享治理文件，只减不增。
 */
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const BASELINE_PATH = join(ROOT, "scripts", "i3-write-baseline.json");
const SCAN_DIRS = ["packages", "scripts"];
const SKIP_DIRS = new Set([
  "node_modules",
  "dist",
  "__golden__",
  "coverage",
  "artifacts",
  ".git",
  ".vite",
  ".tmp",
  ".audit",
]);
const WRITE_APIS = new Set([
  "writeFileSync",
  "writeFile",
  "appendFileSync",
  "appendFile",
  "renameSync",
  "rename",
  "copyFileSync",
  "copyFile",
  "createWriteStream",
  "showSaveFilePicker",
  "writeTextFile",
]);
/** 文档写入语义线索（优先于白名单）：.cvn / docPath / 任意 .yaml|.yml 字面量 */
const DOC_HINT = /\bcvn\b|docPath|documentPath|\.ya?ml\b/i;
const MAX_TARGET = 120;

const argv = process.argv.slice(2);
const asJson = argv.includes("--json");
const strict = argv.includes("--strict");
if (argv.includes("--help") || argv.includes("-h")) {
  console.log("用法: node scripts/check-i3-write.mjs [--json] [--strict]");
  process.exit(0);
}

const rel = (p) => relative(ROOT, p).split("\\").join("/");
const normalize = (s) => s.replace(/\s+/g, " ").trim().slice(0, MAX_TARGET);
const keyOf = (site) => `${site.file}|${site.callee}|${site.target}`;

function collect(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name) || entry.name.startsWith(".")) continue;
    const full = join(dir, entry.name);
    if (entry.isDirectory()) collect(full, out);
    else if (/\.(ts|mjs)$/.test(entry.name) && !/\.test\.(ts|mjs)$/.test(entry.name)) out.push(full);
  }
  return out;
}

function calleeName(expr) {
  if (ts.isIdentifier(expr)) return expr.text;
  if (ts.isPropertyAccessExpression(expr)) return expr.name.text;
  return "";
}

function scanFile(file) {
  const text = readFileSync(file, "utf8");
  const scriptKind = file.endsWith(".mjs") ? ts.ScriptKind.JS : ts.ScriptKind.TS;
  const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, scriptKind);
  const sites = [];
  const visit = (node) => {
    if (ts.isCallExpression(node)) {
      const callee = calleeName(node.expression);
      if (WRITE_APIS.has(callee)) {
        const first = node.arguments[0];
        sites.push({
          file: rel(file),
          line: source.getLineAndCharacterOfPosition(node.getStart()).line + 1,
          callee,
          target: normalize(first ? first.getText() : ""),
          docHint: DOC_HINT.test(normalize(node.getText())),
        });
      }
    }
    ts.forEachChild(node, visit);
  };
  visit(source);
  return sites;
}

function bump(map, key, delta = 1) {
  const next = (map.get(key) ?? 0) + delta;
  if (next === 0) map.delete(key);
  else map.set(key, next);
}

function fail(message) {
  console.error(`check-i3-write: ${message}`);
  process.exit(2);
}

if (!existsSync(BASELINE_PATH)) fail(`缺少基线文件 ${rel(BASELINE_PATH)}；由 Lead 批准后创建`);
let baseline;
try {
  baseline = JSON.parse(readFileSync(BASELINE_PATH, "utf8"));
} catch (error) {
  fail(`基线不是合法 JSON：${error.message}`);
}
if (!Array.isArray(baseline.sites) || !Array.isArray(baseline.whitelist)) {
  fail("基线缺少 sites[] / whitelist[]（schema covenant-i3-write-baseline/v1）");
}

const siteQuota = new Map();
for (const site of baseline.sites) {
  if (!site.file || !site.callee || typeof site.target !== "string" || !site.kind || !site.plan || !site.owner) {
    fail(`基线条目字段不完整（需 file/line/callee/target/kind/plan/owner）：${JSON.stringify(site)}`);
  }
  bump(siteQuota, keyOf(site));
}
const whitelist = baseline.whitelist.map((rule) => {
  if (!rule.id || !rule.file) fail(`白名单条目缺少 id/file：${JSON.stringify(rule)}`);
  try {
    return {
      ...rule,
      fileRe: new RegExp(rule.file),
      targetRe: new RegExp(rule.target ?? ".*"),
      hits: 0,
    };
  } catch (error) {
    fail(`白名单规则 ${rule.id} 正则非法：${error.message}`);
  }
});

const files = SCAN_DIRS.flatMap((dir) => collect(join(ROOT, dir)));
const sites = files.flatMap((file) => scanFile(file)).sort((a, b) =>
  a.file === b.file ? a.line - b.line : a.file.localeCompare(b.file),
);
const lineOfBaseline = new Map(baseline.sites.map((site) => [keyOf(site), site.line]));

const violations = [];
const drift = [];
let registered = 0;
let whitelisted = 0;
for (const site of sites) {
  const key = keyOf(site);
  if ((siteQuota.get(key) ?? 0) > 0) {
    bump(siteQuota, key, -1);
    registered++;
    const baselineLine = lineOfBaseline.get(key);
    if (baselineLine !== undefined && baselineLine !== site.line) drift.push({ ...site, baselineLine });
    continue;
  }
  if (site.docHint) {
    violations.push({
      ...site,
      reason: "文档写入未登记：I3 要求唯一走 L3 writeback；edit-flow 例外需 Lead 签名并登记基线",
    });
    continue;
  }
  const rule = whitelist.find(
    (candidate) =>
      candidate.fileRe.test(site.file) &&
      (!candidate.callee || candidate.callee === site.callee) &&
      candidate.targetRe.test(site.target),
  );
  if (rule) {
    rule.hits++;
    whitelisted++;
    continue;
  }
  violations.push({ ...site, reason: "写点未登记且不在产物白名单（新写点须 Lead 批准后入基线）" });
}

const staleSites = baseline.sites.filter((site) => (siteQuota.get(keyOf(site)) ?? 0) > 0);
const staleRules = whitelist.filter((rule) => rule.hits === 0);
const ok = violations.length === 0 && (!strict || (staleSites.length === 0 && staleRules.length === 0));

if (asJson) {
  console.log(
    JSON.stringify(
      {
        ok,
        baseline: rel(BASELINE_PATH),
        files: files.length,
        sites: sites.length,
        registered,
        whitelisted,
        violations,
        staleSites: staleSites.map((site) => ({ file: site.file, line: site.line, kind: site.kind, plan: site.plan })),
        staleWhitelist: staleRules.map((rule) => rule.id),
        drift,
        strict,
      },
      null,
      2,
    ),
  );
} else {
  console.log(`I3 写盘扫描 — ${rel(BASELINE_PATH)}`);
  console.log(
    `扫描：${files.length} 文件 / ${sites.length} 写点（登记 ${registered} + 白名单 ${whitelisted}）`,
  );
  for (const violation of violations) {
    console.error(`❌ ${violation.file}:${violation.line}  ${violation.callee}(${violation.target})`);
    console.error(`     ${violation.reason}`);
  }
  for (const site of staleSites) {
    console.warn(
      `⚠️  基线条目已不存在（可能已迁移/删除）：${site.file}:${site.line} ${site.kind} plan=${site.plan} → 请更新基线`,
    );
  }
  for (const rule of staleRules) {
    console.warn(`⚠️  白名单规则未命中（可能已过时）：${rule.id} → 请复核后删除或修正`);
  }
  if (strict) {
    for (const site of drift) {
      console.warn(`⚠️  行号漂移（--strict 下仅提示）：${site.file}:${site.baselineLine} → ${site.line}`);
    }
  }
  console.log(
    ok
      ? `✅ PASS：${sites.length} 写点全部登记/白名单内${staleSites.length + staleRules.length > 0 ? "（有陈旧条目，提示更新）" : ""}`
      : `合计：FAIL ${violations.length}（未登记写点）${strict ? ` + 陈旧 ${staleSites.length + staleRules.length}` : ""}`,
  );
}

process.exit(ok ? 0 : 1);
