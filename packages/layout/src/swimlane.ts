/**
 * G7 泳道布局（task-50）：按 frame.axis / frame.order 排列泳道成员。
 *
 * 设计：docs/design/swimlane-design.md §3（v0 单层、无嵌套/overlap/几何吸附）。
 * 仅在文档存在 frame.axis 时由 layout/index.ts 调用；无 axis 文档不进入本模块，
 * 因此原有 rank 布局与输出字节级不变。
 */
import type { CovenantDoc, FrameDef } from "@covenant/core";

export interface SwimRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SwimlaneOptions {
  nodeWidth: number;
  nodeHeight: number;
  nodeGap: number;
  /** 泳道间距（复用 layout.rankGap） */
  gap: number;
}

const hasAxis = (f: FrameDef): f is FrameDef & { axis: "horizontal" | "vertical" } =>
  f.axis === "horizontal" || f.axis === "vertical";

export function hasSwimlaneFrames(doc: CovenantDoc): boolean {
  return (doc.frames ?? []).some(hasAxis);
}

/** order 中的成员按 order 排；未列入 order 的成员按 members 数组顺序补在其后。 */
function orderedMembers(frame: FrameDef, raw: Record<string, SwimRect>): string[] {
  const members = frame.members.filter((id) => raw[id]);
  const order = frame.order ?? [];
  const head = order.filter((id) => members.includes(id));
  const tail = members.filter((id) => !head.includes(id));
  return [...head, ...tail];
}

/**
 * 返回调整后的全部 raw 节点：
 *  - horizontal frame = 一列（组内 frame 数组序从左到右），列内成员按 order 纵向排；
 *  - vertical frame = 一行（组内 frame 数组序从上到下），行内成员按 order 横向排；
 *  - 两组混用时横向列在上、纵向行在下；非泳道成员整体平移到泳道包围盒下方。
 */
export function layoutSwimlanes(
  doc: CovenantDoc,
  raw: Record<string, SwimRect>,
  opts: SwimlaneOptions,
): Record<string, SwimRect> {
  const out: Record<string, SwimRect> = { ...raw };
  const frames = (doc.frames ?? []).filter(hasAxis);
  const hFrames = frames.filter((f) => f.axis === "horizontal");
  const vFrames = frames.filter((f) => f.axis === "vertical");
  const swimIds = new Set<string>();

  let cursorX = 0;
  let horizontalHeight = 0;
  for (const frame of hFrames) {
    const members = orderedMembers(frame, raw);
    members.forEach((id) => swimIds.add(id));
    const laneW = Math.max(
      opts.nodeWidth,
      ...members.map((id) => raw[id]!.w),
    );
    let cursorY = 0;
    for (const id of members) {
      const r = raw[id]!;
      out[id] = { ...r, x: cursorX + (laneW - r.w) / 2, y: cursorY };
      cursorY += r.h + opts.nodeGap;
    }
    horizontalHeight = Math.max(horizontalHeight, cursorY - (members.length ? opts.nodeGap : 0));
    cursorX += laneW + opts.gap;
  }

  let cursorY = hFrames.length ? horizontalHeight + opts.gap : 0;
  for (const frame of vFrames) {
    const members = orderedMembers(frame, raw);
    members.forEach((id) => swimIds.add(id));
    const laneH = Math.max(
      opts.nodeHeight,
      ...members.map((id) => raw[id]!.h),
    );
    let colX = 0;
    for (const id of members) {
      const r = raw[id]!;
      out[id] = { ...r, x: colX, y: cursorY + (laneH - r.h) / 2 };
      colX += r.w + opts.nodeGap;
    }
    cursorY += laneH + opts.gap;
  }

  const otherIds = Object.keys(raw).filter((id) => !swimIds.has(id));
  if (otherIds.length) {
    const swimRects = [...swimIds].map((id) => out[id]!);
    const otherRects = otherIds.map((id) => raw[id]!);
    if (swimRects.length) {
      const swimMaxY = Math.max(...swimRects.map((r) => r.y + r.h));
      const otherMinY = Math.min(...otherRects.map((r) => r.y));
      const dy = swimMaxY + opts.gap - otherMinY;
      for (const id of otherIds) out[id] = { ...raw[id]!, y: raw[id]!.y + dy };
    }
  }
  return out;
}
