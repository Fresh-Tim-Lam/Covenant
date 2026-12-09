/** IC-1 画布辅助：内容 bbox + 视口基础裁剪（仅 >300 元素启用，不改 DOM 结构）。 */
import type { ViewerDoc, ViewerRect } from "../contract/viewer-data";

export interface WorldRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function contentBounds(doc: ViewerDoc | null): ViewerRect {
  const b = doc?.view.contentBounds;
  if (b) return b;
  const xs = [0];
  const ys = [0];
  for (const r of Object.values(doc?.view.layout.nodes ?? {})) {
    xs.push(r.x + r.w);
    ys.push(r.y + r.h);
  }
  for (const s of Object.values(doc?.view.segments ?? {})) {
    for (const p of s.points) {
      xs.push(p[0]);
      ys.push(p[1]);
    }
  }
  for (const f of Object.values(doc?.view.frames ?? {})) {
    xs.push(f.rect.x + f.rect.w);
    ys.push(f.rect.y + f.rect.h);
  }
  return { x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
}

/** 恢复上次隐藏项后，只隐藏视口外节点（bbox 全部来自 v2 数据，不测 DOM）。 */
export function cullViewport(
  doc: ViewerDoc | null,
  svg: SVGSVGElement | null,
  positions: Record<string, [number, number]>,
  world: WorldRect,
): boolean {
  if (!doc || !svg) return false;
  svg.querySelectorAll<SVGElement>(".cvn-culled").forEach((x) => x.setAttribute("visibility", "visible"));
  const enabled = (doc.elements ?? []).length > 300;
  if (!enabled) return false;
  const hit = (r: ViewerRect): boolean =>
    r.x + r.w >= world.x && r.x <= world.x + world.w && r.y + r.h >= world.y && r.y <= world.y + world.h;
  for (const [id, n] of Object.entries(doc.view.layout.nodes)) {
    const [x, y] = positions[id] ?? [n.x, n.y];
    if (hit({ x, y, w: n.w, h: n.h })) continue;
    const g = svg.querySelector(`.node[data-id="${id.replace(/["\\]/g, "\\$&")}"]`) as SVGElement | null;
    if (g) {
      g.setAttribute("visibility", "hidden");
      g.classList.add("cvn-culled");
    }
  }
  return true;
}
