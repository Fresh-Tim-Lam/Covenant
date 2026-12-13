/**
 * graph v0.2：YAML → model（L0 解析；结构校验在 validate-fast）。
 *
 * 复用内核 `parseDocument`：YAML 1.2 CORE_SCHEMA + 禁锚点/别名（parse/*），
 * 本文件只做 graph 特有 L0：版本检查与「v0.2 禁注释」（C1 裁决；注释在迁移中归档）。
 */
import type { Finding } from "@covenant/core";
import { parseDocument } from "../parse";
import type { GraphDoc } from "./model";

/** 注释行/行尾注释扫描（迁移归档与 v0.2 禁注释共用；引号内 `#` 的误判是 v0 已知限制） */
export function scanComments(text: string): { line: number; text: string }[] {
  const out: { line: number; text: string }[] = [];
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i] ?? "";
    const full = raw.match(/^\s*#\s?(.*)$/);
    if (full) {
      out.push({ line: i + 1, text: full[1] ?? "" });
      continue;
    }
    const trail = raw.match(/\s#\s?(.*)$/);
    if (trail) out.push({ line: i + 1, text: trail[1] ?? "" });
  }
  return out;
}

export interface ParseGraphResult {
  doc?: GraphDoc;
  findings: Finding[];
}

/**
 * 解析 v0.2 文档文本。注释存在时返回 `graph/comment-not-allowed`（error），
 * 但仍在无 L0 错误时返回 doc 供迁移/诊断读取（调用方以 findings 判定）。
 */
export function parseGraph(text: string, file = "<graph>"): ParseGraphResult {
  const findings: Finding[] = [];
  const comments = scanComments(text);
  if (comments.length > 0) {
    findings.push({
      code: "graph/comment-not-allowed",
      level: "L0",
      severity: "error",
      message: `graph v0.2 不支持注释（发现 ${comments.length} 处）`,
      path: file,
      fixHint: "删除注释；v0.1 迁移会把注释归档进 report.comments[]",
    });
  }
  const parsed = parseDocument(text, file);
  findings.push(...parsed.findings);
  if (!parsed.doc) return { findings };
  const raw = parsed.doc as unknown as Record<string, unknown>;
  if (raw["covenant"] !== "0.2") {
    findings.push({
      code: "graph/version",
      level: "L1",
      severity: "error",
      message: `covenant 必须是 "0.2"（当前 ${JSON.stringify(raw["covenant"])}）`,
      path: file,
      fixHint: "v0.1 文档请走 migrateV01",
    });
    return { findings };
  }
  return { doc: parsed.doc as unknown as GraphDoc, findings };
}
