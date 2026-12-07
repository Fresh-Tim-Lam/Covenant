/** CLI 共享加载工具：文件收集、finding 渲染、文档加载（从 index.ts 移出，控制入口行数）。 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseDocument } from "@covenant/core";
import type { CovenantDoc, Finding } from "@covenant/core";
import { checkDocument } from "@covenant/validate";

export function collectFiles(target: string): string[] {
  const abs = resolve(target);
  const st = statSync(abs);
  if (st.isFile()) return [abs];
  if (!st.isDirectory()) return [];
  const out: string[] = [];
  for (const entry of readdirSync(abs, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const child = join(abs, entry.name);
    if (entry.isDirectory()) out.push(...collectFiles(child));
    else if (entry.name.endsWith(".cvn.yaml") || entry.name.endsWith(".cvn")) {
      out.push(child);
    }
  }
  return out;
}

export function renderFinding(f: Finding): string {
  const where = f.elementId ? ` ${f.elementId}` : "";
  const lines = [`  ${f.severity.toUpperCase().padEnd(5)} ${f.level} ${f.code}${where}  ${f.message}`];
  if (f.fixHint) lines.push(`  ${" ".repeat(5)}fix: ${f.fixHint}`);
  return lines.join("\n");
}

export function loadDoc(file: string): { doc?: CovenantDoc; findings: Finding[] } {
  const text = readFileSync(file, "utf8");
  const parsed = parseDocument(text, file);
  if (!parsed.doc) return { findings: parsed.findings };
  return { doc: parsed.doc, findings: [...parsed.findings, ...checkDocument(parsed.doc, file)] };
}
