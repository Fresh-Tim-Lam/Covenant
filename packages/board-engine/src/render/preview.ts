/** 唯一预览入口：所有预览元素都带 data-kind / data-target-id，便于测试与命中判定。 */
export type PreviewKind = "snap" | "ghost" | "connector" | "paint";
export interface PreviewController {
  mark(kind: PreviewKind, targetId: string | null, className?: string): SVGGElement;
  clear(): void;
  readonly root: SVGGElement;
  readonly count: number;
}
export function createPreview(doc: Document, parent?: SVGElement): PreviewController {
  const root = doc.createElementNS("http://www.w3.org/2000/svg", "g") as SVGGElement;
  root.setAttribute("class", "engine-preview-layer");
  (parent ?? doc.documentElement).appendChild(root);
  let count = 0;
  const ctrl: PreviewController = {
    root,
    get count() { return count; },
    mark(kind, targetId, className) {
      const g = doc.createElementNS("http://www.w3.org/2000/svg", "g") as SVGGElement;
      g.setAttribute("data-kind", kind);
      if (targetId) g.setAttribute("data-target-id", targetId);
      if (className) g.setAttribute("class", className);
      root.appendChild(g); count += 1; return g;
    },
    clear() { while (root.firstChild) root.removeChild(root.firstChild); count = 0; },
  };
  return ctrl;
}
export function previewSelector(kind: PreviewKind, targetId?: string): string {
  return targetId ? `[data-kind="${kind}"][data-target-id="${targetId}"]` : `[data-kind="${kind}"]`;
}
export function connectorPreview(doc: Document, parent: SVGElement | undefined, targetId: string, d: string, color = "#2563eb"): SVGGElement {
  const c = createPreview(doc, parent); const g = c.mark("connector", targetId, "connector-preview");
  const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d); path.setAttribute("fill", "none"); path.setAttribute("stroke", color); path.setAttribute("stroke-width", "1.5"); path.setAttribute("stroke-dasharray", "6 4");
  g.appendChild(path); return g;
}
