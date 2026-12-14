#!/usr/bin/env node
/**
 * dispatch-log 损坏行修复器（Lead 用）。
 *
 * 背景：2026-12-14 发现 28 行"一行粘两条 JSON"的损坏（追加时文件末尾无换行导致）。
 * 本命令用字符串感知的括号切分把粘连行拆成多条记录，并校验修复后全部行可解析。
 *
 * 行为：
 *  - 只处理"一行内含多个完整 JSON 对象"的粘连行；拆出的每条必须自身可解析；
 *  - 无法安全拆分（如中间被截断）的行原样保留并在报告中列出，需人工处理；
 *  - 修复后重写整个文件；写前打印报告；`--dry-run` 只报告不写；
 *  - 修复后自动校验全文件并可交给 append 流程继续追加。
 *
 * 用法：
 *   node scripts/repair-dispatch-log.mjs                 # 修复 team/dispatch-log.jsonl
 *   node scripts/repair-dispatch-log.mjs --file <path>   # 指定文件
 *   node scripts/repair-dispatch-log.mjs --dry-run       # 只报告
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

function die(msg) {
  process.stderr.write(`repair-dispatch-log: ${msg}\n`);
  process.exit(1);
}

const argv = process.argv.slice(2);
let file = "team/dispatch-log.jsonl";
let dryRun = false;
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === "--file") file = argv[++i] ?? die("--file 缺少参数");
  else if (argv[i] === "--dry-run") dryRun = true;
  else die(`未知参数: ${argv[i]}`);
}
file = resolve(process.cwd(), file);
if (!existsSync(file)) die(`文件不存在: ${file}`);

/** 在字符串感知下按括号深度切出一行内的多个 JSON 对象。 */
function splitObjects(s) {
  const out = [];
  let depth = 0;
  let inStr = false;
  let esc = false;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inStr) {
      if (esc) esc = false;
      else if (c === "\\") esc = true;
      else if (c === '"') inStr = false;
      continue;
    }
    if (c === '"') { inStr = true; continue; }
    if (c === "{") { if (depth === 0) start = i; depth++; }
    else if (c === "}") {
      depth--;
      if (depth === 0) out.push(s.slice(start, i + 1));
    }
  }
  return out;
}

const text = readFileSync(file, "utf8");
const lines = text.split("\n");
const fixed = [];
const report = { total: lines.filter((l) => l.trim()).length, repairedLines: 0, splitInto: 0, unrepairable: [] };

for (const line of lines) {
  if (!line.trim()) { fixed.push(line); continue; }
  try { JSON.parse(line); fixed.push(line); continue; } catch {}
  const parts = splitObjects(line);
  const allValid = parts.length > 1 && parts.every((p) => { try { JSON.parse(p); return true; } catch { return false; } });
  if (allValid) {
    fixed.push(...parts);
    report.repairedLines++;
    report.splitInto += parts.length;
  } else {
    fixed.push(line);
    report.unrepairable.push(line.slice(0, 60));
  }
}

let ok = 0;
const stillBad = [];
fixed.forEach((l, i) => { if (!l.trim()) return; try { JSON.parse(l); ok++; } catch { stillBad.push(i + 1); } });
const trailingNewline = fixed.length > 0 && fixed[fixed.length - 1] === "";

process.stdout.write(
  `repair-dispatch-log: ${file}\n` +
  `  原非空行 ${report.total} | 修复粘连行 ${report.repairedLines}（拆出 ${report.splitInto} 条）\n` +
  `  修复后合法 ${ok} | 仍损坏 ${stillBad.length}${stillBad.length ? "（行号 " + stillBad.slice(0, 10).join(", ") + "）" : ""}\n` +
  `  末尾换行 ${trailingNewline} | 不可安全拆分 ${report.unrepairable.length}\n`
);
if (report.unrepairable.length) {
  process.stderr.write("需人工处理的行（前 60 字符）:\n" + report.unrepairable.map((x) => `  ${x}`).join("\n") + "\n");
}

if (dryRun) {
  process.stdout.write("dry-run：未写入\n");
  process.exit(0);
}
if (stillBad.length || report.unrepairable.length) {
  die("存在无法自动修复的行，未写入；请人工处理后重跑");
}
writeFileSync(file, fixed.join("\n"), "utf8");
process.stdout.write("已写入修复结果\n");
