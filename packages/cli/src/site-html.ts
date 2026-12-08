/**
 * 站点 HTML 渲染（`build` / `bundle` 共用，task-44/45）。
 *
 * 职责：把已布局/渲染的视图交给 renderHtml，并注入可选的 namespace projection。
 * projection 来源：从 target（文件/目录）向上找项目 covenant.yaml；项目启用 `use.element`
 * 且 namespace 声明了 `projection` 段时按 kind 汇总传入，否则**不传**（renderHtml 省略该键，
 * 产物与历史字节级一致）。projection 冲突等 soft findings 只警示、不中断。
 */
import { resolve } from "node:path";
import { renderHtml } from "@covenant/render";
import type { DocView } from "@covenant/render";
import { renderFinding } from "./load";
import { findProjectRoot } from "./namespace-files";
import { loadNamespaceProjections } from "./namespaces";

export function renderSiteHtml(views: DocView[], target: string): string {
  const projectRoot = findProjectRoot(resolve(target));
  const namespaceProjections = projectRoot ? loadNamespaceProjections(projectRoot) : undefined;
  for (const w of namespaceProjections?.warnings ?? []) {
    console.error(renderFinding({ ...w, severity: "warning" }));
  }
  return renderHtml(views, {
    title: views[0]?.doc.meta?.title,
    ...(namespaceProjections?.projections ? { projections: namespaceProjections.projections } : {}),
  });
}
