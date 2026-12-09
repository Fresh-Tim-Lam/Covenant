/** IC-1 画布动作辅助：选中框几何 + DELETE 前置检查/pending。 */
import type { ViewerDoc } from "../contract/viewer-data";
import { deleteBlockers, deleteOps, type PatchOp } from "./editor/commands";

export interface SelectionBox {
  left: number;
  top: number;
  width: number;
  height: number;
}

export function selectionBox(
  doc: ViewerDoc | null,
  id: string,
  positions: Record<string, [number, number]>,
  project: (x: number, y: number) => { x: number; y: number },
  scale: number,
): SelectionBox | null {
  const n = doc?.view.layout.nodes[id];
  if (!n) return null;
  const [x, y] = positions[id] ?? [n.x, n.y];
  const p = project(x, y);
  return { left: p.x - 3, top: p.y - 3, width: n.w * scale + 6, height: n.h * scale + 6 };
}

/** 本地引用检查通过则写 pending remove 并隐藏节点；返回 blockers（空=已删除）。 */
export function removeElement(
  doc: ViewerDoc | null,
  id: string,
  stage: ((label: string, ops: PatchOp[]) => void) | undefined,
  svg: SVGSVGElement | null,
): string[] {
  if (!doc) return ["无文档"];
  const blockers = deleteBlockers("element", id, doc);
  if (blockers.length) return blockers;
  stage?.(`删除元素 ${id}`, deleteOps("element", id));
  const g = svg?.querySelector(`.node[data-id="${id.replace(/["\\]/g, "\\$&")}"]`) as SVGElement | null;
  g?.setAttribute("visibility", "hidden");
  return [];
}
