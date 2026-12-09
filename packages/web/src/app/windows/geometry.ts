/**
 * M2 悬浮窗纯几何：锚点、引导线最近边、放置避让、跟随位移、夹取。
 * 不依赖 DOM，供 windows.ts 与 jsdom 单测共用。
 */
import type { ViewerDoc } from "../../contract/viewer-data";

export const HOVER_CLOSE_MS = 120;
export const SUPPRESS_AFTER_DRAG_MS = 260;
export const WIN_W = 360;
export const CASCADE = 18;
export const COLOR_MEMO_MS = 400;
export const COLOR_TTL_MS = 10_000;
export const WINDOW_PALETTE = [
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#65a30d",
] as const;

export interface Point {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type WinKind = "element" | "relation" | "segment" | "frame";

/** 元素中心 / 整边弧长中点 / 段中点（SVG 用户坐标）。 */
export function anchorUser(
  doc: ViewerDoc,
  kind: WinKind,
  id: string,
  segment: number | null,
): Point | null {
  const view = doc.view;
  if (kind === "frame") {
    const r = view.frames[id]?.rect;
    return r ? { x: r.x + r.w, y: r.y + 8 } : null;
  }
  if (kind === "element") {
    const c = view.centers.elements[id];
    if (c) return { x: c.x, y: c.y };
    const n = view.layout.nodes[id];
    return n ? { x: n.x + n.w / 2, y: n.y + n.h / 2 } : null;
  }
  const seg = view.segments[id];
  if (!seg || seg.points.length === 0) return null;
  if (kind === "segment" && segment != null) {
    const a = seg.points[segment];
    const b = seg.points[segment + 1];
    return a && b ? { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 } : null;
  }
  return polylineMidpoint(seg.points);
}

/** 折线按弧长中点（与旧版 relationSegments 的引导线锚点同口径）。 */
export function polylineMidpoint(points: [number, number][]): Point {
  if (points.length === 1) return { x: points[0]![0], y: points[0]![1] };
  let total = 0;
  for (let i = 0; i + 1 < points.length; i++) {
    total += Math.hypot(points[i + 1]![0] - points[i]![0], points[i + 1]![1] - points[i]![1]);
  }
  let want = total / 2;
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!, b = points[i + 1]!;
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (want <= len || i === points.length - 2) {
      const t = len === 0 ? 0 : want / len;
      return { x: a[0] + (b[0] - a[0]) * t, y: a[1] + (b[1] - a[1]) * t };
    }
    want -= len;
  }
  return { x: points[0]![0], y: points[0]![1] };
}

/** 窗口矩形离锚点最近的边中点（窗口端引导线连接点）。 */
export function nearestEdgePoint(win: Rect, anchor: Point): Point {
  const candidates = [
    { x: win.x, y: win.y + win.h / 2 },
    { x: win.x + win.w, y: win.y + win.h / 2 },
    { x: win.x + win.w / 2, y: win.y },
    { x: win.x + win.w / 2, y: win.y + win.h },
  ];
  let best = candidates[0]!;
  let bestD = Infinity;
  for (const c of candidates) {
    const d = Math.hypot(c.x - anchor.x, c.y - anchor.y);
    if (d < bestD) {
      bestD = d;
      best = c;
    }
  }
  return best;
}

export function clampOrigin(
  x: number,
  y: number,
  w: number,
  h: number,
  viewport: Rect,
  margin = 8,
): Point {
  return {
    x: Math.max(margin, Math.min(x, Math.max(margin, viewport.w - w - margin))),
    y: Math.max(margin, Math.min(y, Math.max(margin, viewport.h - h - margin))),
  };
}

export function overlaps(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

/**
 * 打开/移动避让：候选方向（右/左/下/上）优先不遮锚点矩形与当前悬停/点击障碍，
 * 都重叠时取重叠面积最小者；最后夹取到视口内。
 */
export function placeAvoiding(
  desired: Point,
  w: number,
  h: number,
  viewport: Rect,
  obstacles: Rect[],
  margin = 8,
): Point {
  const gap = 12;
  const candidates = [
    { x: desired.x, y: desired.y },
    { x: desired.x + w + gap, y: desired.y },
    { x: desired.x - w - gap, y: desired.y },
    { x: desired.x, y: desired.y + h + gap },
    { x: desired.x, y: desired.y - h - gap },
    { x: desired.x + gap, y: desired.y + gap },
  ];
  let best = clampOrigin(desired.x, desired.y, w, h, viewport, margin);
  let bestScore = Infinity;
  for (const c of candidates) {
    const p = clampOrigin(c.x, c.y, w, h, viewport, margin);
    const rect = { x: p.x, y: p.y, w, h };
    let score = 0;
    for (const o of obstacles) {
      if (!overlaps(rect, o)) continue;
      score +=
        Math.min(rect.x + rect.w, o.x + o.w) -
        Math.max(rect.x, o.x) +
        Math.max(0, Math.min(rect.y + rect.h, o.y + o.h) - Math.max(rect.y, o.y));
    }
    if (score < bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** 画布变换后窗口本体跟随：保持窗口相对锚点的屏幕偏移。 */
export function followPosition(win: Point, prevAnchor: Point, nextAnchor: Point): Point {
  return { x: win.x + (nextAnchor.x - prevAnchor.x), y: win.y + (nextAnchor.y - prevAnchor.y) };
}
