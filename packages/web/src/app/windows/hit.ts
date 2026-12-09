/** M2 事件目标识别：节点/整边/段热区 → 窗口 target。 */
import type { WinKind } from "./geometry";

export interface HitTarget {
  kind: WinKind;
  id: string;
  segment: number | null;
}

export function targetAt(target: EventTarget | null): HitTarget | null {
  const el = target as Element | null;
  if (!el || typeof el.closest !== "function") return null;
  const seg = el.closest(".seg-hit") as Element | null;
  if (seg) {
    const id = seg.getAttribute("data-id");
    const n = Number(seg.getAttribute("data-segment"));
    if (id && Number.isFinite(n)) return { kind: "segment", id, segment: n };
  }
  const frame = el.closest(".frame-hit[data-id]") as Element | null;
  if (frame) return { kind: "frame", id: frame.getAttribute("data-id")!, segment: null };
  const node = el.closest(".node[data-id]") as Element | null;
  if (node) return { kind: "element", id: node.getAttribute("data-id")!, segment: null };
  const edge = el.closest(".edge[data-id]") as Element | null;
  if (edge) return { kind: "relation", id: edge.getAttribute("data-id")!, segment: null };
  return null;
}

/** Alt+点段热区 → 整边窗（P1-3 入口）。 */
export function clickTarget(target: EventTarget | null, altKey: boolean): HitTarget | null {
  const t = targetAt(target);
  return altKey && t?.kind === "segment" ? { kind: "relation", id: t.id, segment: null } : t;
}
