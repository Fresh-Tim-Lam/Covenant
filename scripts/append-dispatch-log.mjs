#!/usr/bin/env node
/**
 * dispatch-log 原子追加器（Lead 唯一写者使用）。
 *
 * 背景：直接 AppendAllText 在"文件末尾没有换行"时会把新记录粘到最后一行，
 * 产生"一行两条 JSON"的损坏行（2026-12-14 甲方发现 28 行损坏）。
 *
 * 本命令保证：
 *  1) 追加前检查文件末字节；非空且末尾不是 '\n' 时先补一个换行，避免粘连；
 *  1.5) 追加前校验目标文件**已有全部行**均为合法 JSON；存在损坏行时拒绝追加（exit 1）并指出行号，
 *       禁止向已损坏文件继续追加（否则损坏被静默保留，审计永远看不到坏行）；
 *  2) 记录以单次 O_APPEND 写入（appendFileSync），行内容 + 结尾换行；
 *  3) 写入前校验输入是合法单行 JSON，写入后重新读取末行校验可解析；
 *  4) 任何一步失败非零退出，且不写入半条记录。
 *
 * 用法：
 *   node scripts/append-dispatch-log.mjs '{"ts":"...","actor":"lead",...}'
 *   echo '{"..."}' | node scripts/append-dispatch-log.mjs --stdin
 * 默认目标：team/dispatch-log.jsonl（可用 --file <path> 覆盖）
 */
import { appendFileSync, existsSync, openSync, readSync, closeSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

function die(msg) {
  process.stderr.write(`append-dispatch-log: ${msg}\n`);
  process.exit(1);
}

function readArgv() {
  const argv = process.argv.slice(2);
  let file = "team/dispatch-log.jsonl";
  let useStdin = false;
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--file") { file = argv[++i] ?? die("--file 缺少参数"); }
    else if (argv[i] === "--stdin") { useStdin = true; }
    else rest.push(argv[i]);
  }
  return { file: resolve(process.cwd(), file), useStdin, payload: rest.join(" ") };
}

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8").trim();
}

/** 文件末尾字节（空文件返回 null）。 */
function tailByte(file) {
  if (!existsSync(file)) return null;
  const size = statSync(file).size;
  if (size === 0) return null;
  const fd = openSync(file, "r");
  try {
    const buf = Buffer.alloc(1);
    readSync(fd, buf, 0, 1, size - 1);
    return buf.toString("utf8");
  } finally {
    closeSync(fd);
  }
}

function lastLine(file) {
  if (!existsSync(file)) return "";
  const text = readFileSync(file, "utf8");
  const lines = text.split("\n").filter((l) => l.length > 0);
  return lines.length ? lines[lines.length - 1] : "";
}

const { file, useStdin, payload } = readArgv();
const line = useStdin ? await readStdin() : payload;
if (!line) die("没有输入记录（参数或 --stdin）");
if (line.includes("\n")) die("记录必须是单行 JSON（不得包含换行）");

let parsed;
try { parsed = JSON.parse(line); } catch (e) { die(`输入不是合法 JSON: ${e.message}`); }
if (parsed === null || typeof parsed !== "object") die("输入必须是 JSON 对象");

// 追加前校验目标文件已有内容：任何一行不可解析 ⇒ 拒绝追加（让损坏可见，L6）
function assertExistingLinesValid(file) {
  if (!existsSync(file)) return;
  const text = readFileSync(file, "utf8");
  const rows = text.split("\n");
  const bad = [];
  rows.forEach((row, idx) => {
    if (!row.trim()) return;
    try { JSON.parse(row); } catch { bad.push(idx + 1); }
  });
  if (bad.length > 0) {
    die(
      `目标文件已有 ${bad.length} 行非法 JSON（行号 ${bad.slice(0, 10).join(", ")}${bad.length > 10 ? "…" : ""}），` +
      `拒绝追加：不得向已损坏文件继续追加。请先修复（如 scripts/repair-dispatch-log.mjs）后重试：${file}`
    );
  }
}
assertExistingLinesValid(file);

// 末尾无换行 → 先补换行，避免与上一条粘连
const tb = tailByte(file);
if (tb !== null && tb !== "\n") {
  appendFileSync(file, "\n", "utf8");
}

// 原子追加一条记录
appendFileSync(file, line + "\n", "utf8");

// 写入后校验末行
const written = lastLine(file);
if (written !== line) {
  die("写入后末行与输入不一致（可能发生并发写入），请检查");
}
try { JSON.parse(written); } catch { die("写入后末行不可解析，请检查文件"); }

process.stdout.write(`appended ok: ${file}\n`);
