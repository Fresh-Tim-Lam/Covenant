/**
 * `covenant build` 命令（从 index.ts 移出，task-44 接入 namespace projection）。
 *
 * 职责：扫描 .cvn.yaml → 校验 → 逐视图布局/渲染 SVG → 汇总为自包含 HTML。
 * namespace projection（可选）：项目 `covenant.yaml` 有 `use.element` 且 namespace 声明了
 * `projection` 段时，按 kind 汇总后传给 renderHtml；否则不传（产物与历史字节级一致）。
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import type { CovenantDoc, Finding } from "@covenant/core";
import { layout, selectView } from "@covenant/layout";
import { renderHtml, renderSvg } from "@covenant/render";
import type { DocView } from "@covenant/render";
import { collectFiles, loadDoc, renderFinding } from "./load";
import { EXIT } from "./exit-codes";
import { loadNamespaceProjections } from "./namespaces";
import { findProjectRoot } from "./namespace-files";
import { usage } from "./usage";

export function cmdBuild(args: string[], out?: string): number {
  if (args.length === 0) {
    console.error("build 需要目标目录或文件\n");
    console.error(usage());
    return EXIT.TOOL_FAILURE;
  }
  let files: string[];
  try {
    files = [...new Set(args.flatMap(collectFiles))].sort();
  } catch (e) {
    console.error(`无法读取目标: ${(e as Error).message}`);
    return EXIT.TOOL_FAILURE;
  }
  if (files.length === 0) {
    console.error("build: 没有找到 .cvn.yaml 文件");
    return EXIT.GATE_FAILURE;
  }

  const views: DocView[] = [];
  for (const file of files) {
    const display = relative(process.cwd(), file) || file;
    let loaded: { doc?: CovenantDoc; findings: Finding[] };
    try {
      loaded = loadDoc(file);
    } catch (e) {
      console.error(`读取失败 ${display}: ${(e as Error).message}`);
      return EXIT.TOOL_FAILURE;
    }
    const errors = loaded.findings.filter((f) => f.severity === "error");
    if (!loaded.doc || errors.length > 0) {
      console.error(`拒绝构建 ${display}：先修正校验错误`);
      for (const f of errors) console.error(renderFinding(f));
      return EXIT.ERROR;
    }
    const docViews = loaded.doc.views ?? [];
    const effectiveViews = docViews.length > 0 ? docViews : [undefined];
    for (const v of effectiveViews) {
      const selection = selectView(loaded.doc, v);
      const result = layout(loaded.doc, {
        direction: v?.layout?.direction,
        rankGap: v?.layout?.spacing?.rank,
        nodeGap: v?.layout?.spacing?.node,
        pins: v?.layout?.pins,
        includeIds: selection.elementIds,
        includeRelationIds: selection.relationIds,
      });
      views.push({
        doc: loaded.doc,
        viewId: v?.id,
        viewTitle: v?.title,
        svg: renderSvg(loaded.doc, result, {
          title: v?.title ?? loaded.doc.meta?.title,
          view: v, // 与 cmdRender/cmdBundle 一致：preset（如 junction）必须随视图传入
          showBadges: false, // 角标由浏览器端统一绘制（含新加的批注）
        }),
        layout: result,
      });
    }
  }

  // namespace projection（task-44）：项目根从构建目标向上找 covenant.yaml；仅启用 use.element
  // 且声明了 projection 段时注入。冲突等 soft findings 只警示、不中断构建（loader 已按 union 语义合并）。
  const projectRoot = findProjectRoot(resolve(args[0]!));
  const namespaceProjections = projectRoot ? loadNamespaceProjections(projectRoot) : undefined;
  for (const w of namespaceProjections?.warnings ?? []) {
    console.error(renderFinding({ ...w, severity: "warning" }));
  }
  const html = renderHtml(views, {
    title: views[0]?.doc.meta?.title,
    ...(namespaceProjections?.projections ? { projections: namespaceProjections.projections } : {}),
  });
  const outPath = resolve(out ?? "dist/covenant.html");
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html, "utf8");
  console.log(
    `built ${relative(process.cwd(), outPath)}  (${views.length} docs, ${(html.length / 1024).toFixed(1)} KB)`,
  );
  return EXIT.OK;
}
