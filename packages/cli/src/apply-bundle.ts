/**
 * `covenant apply-bundle` 命令（从 index.ts 移出，控制入口行数；行为不变）。
 *
 * 看板「导出全部 JSON」产出的 covenant-all.patches.json → 逐个 docId 定位文件、
 * 过补丁门禁后写回；dry-run 只预览。任一失败 → exit 1，全成 → 0。
 */
import { readFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import { parseDocument } from "@covenant/core";
import { applyPatch, gatePatch, parseActor } from "@covenant/patch";
import type { Patch } from "@covenant/patch";
import { collectFiles, renderFinding } from "./load";
import { EXIT } from "./exit-codes";
import { usage } from "./usage";

export function cmdApplyBundle(
  bundleArg: string | undefined,
  rootArg: string | undefined,
  by?: string,
  dryRun?: boolean,
): number {
  if (!bundleArg) {
    console.error("apply-bundle 需要 <all.patches.json> [--root <dir>]\n");
    console.error(usage());
    return EXIT.TOOL_FAILURE;
  }
  const bundlePath = resolve(bundleArg);
  let data: { patches?: Patch[] };
  try {
    data = JSON.parse(readFileSync(bundlePath, "utf8")) as { patches?: Patch[] };
  } catch (e) {
    console.error(`无法读取/解析 bundle: ${(e as Error).message}`);
    return EXIT.TOOL_FAILURE;
  }
  const patches = Array.isArray(data.patches) ? data.patches : [];
  if (patches.length === 0) {
    console.error("bundle 里没有 patches");
    return EXIT.ERROR;
  }

  const actorRaw = by ?? "human:you";
  const actor = parseActor(actorRaw);
  if (!actor) {
    console.error(`--by 必须是 human:<id> 或 ai:<name>，实际 "${actorRaw}"`);
    return EXIT.TOOL_FAILURE;
  }

  // docId → 文件路径（扫 --root，默认当前目录）
  const root = resolve(rootArg ?? ".");
  const files = collectFiles(root);
  const idToPath = new Map<string, string>();
  for (const f of files) {
    const parsed = parseDocument(readFileSync(f, "utf8"), f);
    if (parsed.doc?.id) idToPath.set(parsed.doc.id, f);
  }

  let okCount = 0;
  const failed: string[] = [];
  for (const patch of patches) {
    const docPath = idToPath.get(patch.doc);
    if (!docPath) {
      console.error(`跳过 ${patch.doc}：在 ${root} 下找不到该 id 的 .cvn.yaml`);
      failed.push(patch.doc);
      continue;
    }
    const docParsed = parseDocument(readFileSync(docPath, "utf8"), docPath);
    if (!docParsed.doc) {
      console.error(`跳过 ${patch.doc}：文档解析失败`);
      for (const f of docParsed.findings) console.error(renderFinding(f));
      failed.push(patch.doc);
      continue;
    }
    const gateFindings = gatePatch(docParsed.doc, patch, { actor });
    if (gateFindings.length > 0) {
      console.error(`跳过 ${patch.doc}：门禁拒绝`);
      for (const f of gateFindings) console.error(renderFinding(f));
      failed.push(patch.doc);
      continue;
    }
    const result = applyPatch(docPath, patch, { by: actorRaw, dryRun: Boolean(dryRun) });
    if (!result.ok) {
      console.error(`跳过 ${patch.doc}：写回失败`);
      for (const f of result.findings) console.error(renderFinding(f));
      failed.push(patch.doc);
      continue;
    }
    okCount++;
    console.log(
      `${dryRun ? "[dry-run] 将应用" : "applied"} ${result.applied} op(s) → ${relative(process.cwd(), docPath)}  (rev ${patch.base_rev} → ${result.newRev})`,
    );
  }

  console.log(`\nbundle 汇总：成功 ${okCount} / ${patches.length}${failed.length ? `，失败 ${failed.length}（${failed.join(", ")}）` : ""}`);
  if (dryRun) console.log("dry-run：未写入磁盘");
  return failed.length === 0 ? EXIT.OK : EXIT.ERROR;
}
