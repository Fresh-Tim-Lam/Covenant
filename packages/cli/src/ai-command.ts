/**
 * `covenant ai` 命令（brief / annotate，从 index.ts 移出以控制入口行数）。
 *
 * 信任边界不变：AI 只能生成「新增批注」补丁，不写 ai_hint、不改状态；
 * 写盘仍走 gate（`covenant apply` / patch-check）。
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { parseDocument } from "@covenant/core";
import type { CovenantDoc } from "@covenant/core";
import { buildAnnotationPatch, buildBrief, formatBrief } from "@covenant/ai";
import { renderFinding } from "./load";
import { EXIT } from "./exit-codes";
import { usage } from "./usage";

export interface AiFlags {
  target?: string;
  title?: string;
  body?: string;
  aiType?: string;
  aiSeverity?: string;
  intent?: string;
  actor?: string;
  out?: string;
  json?: boolean;
}

export function cmdAi(args: string[], flags: AiFlags): number {
  const [sub, docArg] = args;
  if (!sub || !docArg) {
    console.error("ai 需要子命令与文档（brief | annotate）\n");
    console.error(usage());
    return EXIT.TOOL_FAILURE;
  }
  let doc: CovenantDoc;
  try {
    const parsed = parseDocument(readFileSync(resolve(docArg), "utf8"), docArg);
    if (!parsed.doc) {
      for (const f of parsed.findings) console.error(renderFinding(f));
      return EXIT.ERROR;
    }
    doc = parsed.doc;
  } catch (e) {
    console.error(`读取失败 ${docArg}: ${(e as Error).message}`);
    return EXIT.TOOL_FAILURE;
  }

  if (sub === "brief") {
    const brief = buildBrief(doc);
    console.log(flags.json ? JSON.stringify(brief, null, 2) : formatBrief(brief));
    return EXIT.OK;
  }

  if (sub === "annotate") {
    if (!flags.target || !flags.title) {
      console.error("annotate 需要 --target <id> 与 --title <文字>");
      return EXIT.TOOL_FAILURE;
    }
    const actor = flags.actor ?? "ai:claude";
    const r = buildAnnotationPatch({
      doc,
      actor,
      targetId: flags.target,
      title: flags.title,
      body: flags.body,
      type: flags.aiType,
      severity: flags.aiSeverity,
      intent: flags.intent,
    });
    if (!r.patch) {
      for (const f of r.findings) console.error(renderFinding(f));
      return EXIT.ERROR;
    }
    const out = resolve(flags.out ?? `dist/${doc.id.replace(/\//g, "-")}-ai.patch.json`);
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, `${JSON.stringify(r.patch, null, 2)}\n`, "utf8");
    console.log(
      `drafted patch → ${relative(process.cwd(), out)}  (target=${r.targetKind}/${flags.target}, base_rev=${r.patch.base_rev})`,
    );
    return EXIT.OK;
  }

  console.error(`未知 ai 子命令: ${sub}\n`);
  console.error(usage());
  return EXIT.TOOL_FAILURE;
}
