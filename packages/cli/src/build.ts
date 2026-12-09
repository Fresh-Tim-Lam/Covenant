/**
 * `covenant build` 命令（task-44 projection、task-58 --web、task-67 侧栏分组）。
 * 扫描 .cvn.yaml → 校验 → 逐视图布局/渲染 SVG → 自包含 HTML：默认旧 `renderHtml`（字节级不变），
 * `--web` 走新前端 `@covenant/web`（viewer-data/v2 + shell + 与旧版同源的侧栏分组，见 web-build.ts）。
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import type { CovenantDoc, Finding } from "@covenant/core";
import { layout, selectView } from "@covenant/layout";
import { renderSvg } from "@covenant/render";
import type { DocView } from "@covenant/render";
import { collectFiles, loadDoc, renderFinding } from "./load";
import { EXIT } from "./exit-codes";
import { renderSiteHtml } from "./site-html";
import { usage } from "./usage";
import { buildWebHtml } from "./web-build";

export function cmdBuild(args: string[], out?: string, web = false): number {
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
  const viewSources: string[] = [];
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
      viewSources.push(display.split("\\").join("/"));
    }
  }

  // 输出分支：默认 build = 旧 renderHtml（字节级不变）；--web = 新前端 @covenant/web shell。
  let html: string;
  let webNote = "";
  if (web) {
    const built = buildWebHtml(views, undefined, viewSources);
    if (built.warning) console.error(`build --web: ${built.warning}`);
    html = built.html;
    webNote = built.appInlined ? ", web-shell+app" : ", web-shell";
  } else {
    // namespace projection（task-44）与 bundle 同源（renderSiteHtml）：无 use / 无 projection → 不传。
    html = renderSiteHtml(views, args[0]!);
  }
  const outPath = resolve(out ?? "dist/covenant.html");
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, html, "utf8");
  console.log(
    `built ${relative(process.cwd(), outPath)}  (${views.length} docs, ${(html.length / 1024).toFixed(1)} KB${webNote})`,
  );
  return EXIT.OK;
}
