/**
 * contact 关系渲染（task-41）：`representation: "contact"` 的关系不画线，
 * 改为两节点之间的"双短刻线"接触标记（与 junction 圆点区分）。
 *
 * 说明：v0 不做自动吸附/几何求解；布局仍按普通 relation 参与 rank，标记落在
 * 关系路径两个端点（端口 stub 内外侧）的中点。
 */
import type { Point } from "@covenant/layout";

const CONTACT_COLOR = "#7c3aed";
const round = (n: number): number => Math.round(n * 100) / 100;

export function contactMarker(points: Point[], id: string): string {
  const a = points[0]!;
  const b = points[points.length - 1]!;
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  // 横关系画两条短竖线，纵关系画两条短横线（类似"接触面"）
  const d =
    Math.abs(b.x - a.x) >= Math.abs(b.y - a.y)
      ? `M${round(mx - 3)},${round(my - 4)} V${round(my + 4)} M${round(mx + 3)},${round(my - 4)} V${round(my + 4)}`
      : `M${round(mx - 4)},${round(my - 3)} H${round(mx + 4)} M${round(mx - 4)},${round(my + 3)} H${round(mx + 4)}`;
  return (
    `<g class="edge contact" data-id="${id}" data-representation="contact">` +
    `<circle class="contact-hit" cx="${round(mx)}" cy="${round(my)}" r="11" fill="transparent" pointer-events="all"/>` +
    `<path class="contact-mark" d="${d}" fill="none" stroke="${CONTACT_COLOR}" stroke-width="1.8" stroke-linecap="round"/>` +
    `</g>`
  );
}
