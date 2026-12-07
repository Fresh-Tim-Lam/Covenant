/**
 * covenant align <dir> --json —— CDV 0.5.0：设计与实现对齐计算（covenant/alignment/v1）。
 *
 * 只读命令：不写回 .cvn.yaml；viewer 构建（B2）与此结果同源。
 */
import { computeAlignment } from "@covenant/validate/alignment";
import type { CovenantDoc } from "@covenant/core";
import { collectFiles, loadDoc } from "./load";
import { EXIT } from "./exit-codes";

const SCHEMA = "covenant/alignment/v1";

export function cmdAlign(args: string[], json?: boolean): number {
  const target = args[0] ?? ".";
  let files: string[];
  try {
    files = [...new Set(collectFiles(target))].sort();
  } catch (e) {
    console.error(`无法读取目标: ${(e as Error).message}`);
    return EXIT.TOOL_FAILURE;
  }
  if (files.length === 0) {
    console.error("align: 扫描到 0 个 .cvn.yaml 文件（路径错误或门禁配置异常）");
    return EXIT.GATE_FAILURE;
  }

  const docs: CovenantDoc[] = [];
  for (const file of files) {
    try {
      const { doc } = loadDoc(file);
      if (doc) docs.push(doc);
    } catch (e) {
      console.error(`读取失败 ${file}: ${(e as Error).message}`);
      return EXIT.TOOL_FAILURE;
    }
  }

  const { items, counts } = computeAlignment(docs);
  const project = docs[0]?.id?.split("/")[0] || "unknown";
  const result = { schema: SCHEMA, project, counts, items };

  if (json) {
    console.log(JSON.stringify(result, null, 2));
    return EXIT.OK;
  }
  console.log(`covenant align  ${project}`);
  for (const [state, n] of Object.entries(counts)) console.log(`  ${state.padEnd(14)} ${n}`);
  const drifted = items.filter((i) => i.alignment === "drifted");
  if (drifted.length) {
    console.log("\ndrifted items:");
    for (const i of drifted) console.log(`  ${i.id}  (${i.reasons.join("; ")})`);
  }
  return EXIT.OK;
}
