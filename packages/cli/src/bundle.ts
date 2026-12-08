/**
 * `covenant bundle` 命令（从 index.ts 移出，task-45 接线 namespace projection）。
 *
 * 职责：把一套契约图打成文件夹站点（index.html = 主查看器同款 + manifest.json +
 * views/*.svg + annotations.json）。index.html 与 `build` 共用 renderSiteHtml，
 * 因而已启用 namespace projection 的项目会同样注入 CDV 双区投影；无声明时字节级现状。
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { relative, resolve } from "node:path";
import type { CovenantDoc, Finding } from "@covenant/core";
import { layout, selectView } from "@covenant/layout";
import { renderSvg } from "@covenant/render";
import type { DocView } from "@covenant/render";
import { collectFiles, loadDoc, renderFinding } from "./load";
import { EXIT } from "./exit-codes";
import { renderSiteHtml } from "./site-html";
import { usage } from "./usage";

export function cmdBundle(args: string[], out?: string): number {
  if (args.length === 0) {
    console.error("bundle 需要目标目录或文件\n");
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
    console.error("bundle: 没有找到 .cvn.yaml 文件");
    return EXIT.GATE_FAILURE;
  }
  const outDir = resolve(out ?? "dist/site");
  mkdirSync(resolve(outDir, "views"), { recursive: true });

  interface BundleAnnotation {
    id: string;
    status: string;
    severity: string;
    type: string;
    title: string;
    body: string;
    author: string;
    target: unknown;
  }
  interface BundleDoc {
    id: string;
    viewId?: string;
    title: string;
    svg: string;
    annotations: BundleAnnotation[];
  }
  const docs: BundleDoc[] = [];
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
      console.error(`拒绝打包 ${display}：先修正校验错误`);
      for (const f of errors) console.error(renderFinding(f));
      return EXIT.ERROR;
    }
    const doc = loaded.doc;
    const docViews = doc.views ?? [];
    for (const v of docViews.length > 0 ? docViews : [undefined]) {
      const selection = selectView(doc, v);
      const result = layout(doc, {
        direction: v?.layout?.direction,
        rankGap: v?.layout?.spacing?.rank,
        nodeGap: v?.layout?.spacing?.node,
        pins: v?.layout?.pins,
        includeIds: selection.elementIds,
        includeRelationIds: selection.relationIds,
      });
      // 与主查看器一致：角标由浏览器端绘制
      const svg = renderSvg(doc, result, {
        title: v?.title ?? doc.meta?.title,
        view: v,
        showBadges: false,
      });
      views.push({ doc, viewId: v?.id, viewTitle: v?.title, svg, layout: result });
      const safe = `${doc.id}${v?.id ? "." + v.id : ""}`.replace(/[^a-zA-Z0-9._-]+/g, "-");
      writeFileSync(resolve(outDir, "views", `${safe}.svg`), svg, "utf8");
      docs.push({
        id: doc.id,
        viewId: v?.id,
        title: v?.title ?? doc.meta?.title ?? doc.id,
        svg: `views/${safe}.svg`,
        annotations: (doc.annotations ?? []).map((a) => ({
          id: a.id,
          status: a.status,
          severity: a.severity,
          type: a.type,
          title: a.title,
          body: a.body ?? "",
          author: a.author,
          target: a.target,
        })),
      });
    }
  }

  // index.html：直接复用主查看器（悬浮窗/钉住/批注编辑/删除撤销/缩放拖拽全部一致）；
  // namespace projection 与 build 同源（renderSiteHtml），无声明时不传。
  const html = renderSiteHtml(views, args[0]!);
  writeFileSync(resolve(outDir, "index.html"), html, "utf8");
  writeFileSync(
    resolve(outDir, "manifest.json"),
    JSON.stringify({ version: 3, generatedAt: new Date().toISOString(), entries: docs }, null, 2),
    "utf8",
  );
  writeFileSync(
    resolve(outDir, "annotations.json"),
    JSON.stringify(docs.map((d) => ({ doc: d.id, view: d.viewId, annotations: d.annotations })), null, 2),
    "utf8",
  );
  console.log(
    `bundled ${relative(process.cwd(), outDir)}  (${views.length} views; index.html=主查看器同款 + views/*.svg + manifest/annotations)`,
  );
  return EXIT.OK;
}
