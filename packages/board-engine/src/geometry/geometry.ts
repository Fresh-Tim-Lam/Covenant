import type { Point, Rect } from "../types.js";
export const EPS = 1e-9;
export const clamp = (v: number, min: number, max: number): number => Math.max(min, Math.min(max, v));
export const distance = (a: Point, b: Point): number => Math.hypot(a.x - b.x, a.y - b.y);
export function rectOf(x: number, y: number, width: number, height: number): Rect { return { x, y, width, height }; }
export function centerOf(r: Rect): Point { return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }
export function rectContainsPoint(r: Rect, p: Point): boolean { return p.x >= r.x && p.y >= r.y && p.x <= r.x + r.width && p.y <= r.y + r.height; }
export function rectContainsRect(outer: Rect, inner: Rect): boolean {
  return inner.x >= outer.x && inner.y >= outer.y && inner.x + inner.width <= outer.x + outer.width && inner.y + inner.height <= outer.y + outer.height;
}
export function rectIntersects(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}
export function rectExpand(r: Rect, pad: number): Rect { return { x: r.x - pad, y: r.y - pad, width: r.width + pad * 2, height: r.height + pad * 2 }; }
export function boundsOfPoints(points: readonly Point[]): Rect {
  if (!points.length) return { x: 0, y: 0, width: 0, height: 0 };
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const p of points) { minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); maxX = Math.max(maxX, p.x); maxY = Math.max(maxY, p.y); }
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}
export function unionBounds(rects: readonly Rect[]): Rect { return boundsOfPoints(rects.flatMap((r) => [{ x: r.x, y: r.y }, { x: r.x + r.width, y: r.y + r.height }])); }
export function polylineLength(points: readonly Point[]): number {
  let total = 0; for (let i = 1; i < points.length; i += 1) total += distance(points[i - 1]!, points[i]!); return total;
}
export function pointAt(points: readonly Point[], t: number): Point {
  if (!points.length) return { x: 0, y: 0 };
  if (points.length === 1) return { ...points[0]! };
  const target = clamp(t, 0, 1) * polylineLength(points);
  let acc = 0;
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1]!, b = points[i]!; const d = distance(a, b);
    if (acc + d >= target || i === points.length - 1) {
      const u = d < EPS ? 0 : (target - acc) / d;
      return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u };
    }
    acc += d;
  }
  return { ...points[points.length - 1]! };
}
export function pointToSegment(p: Point, a: Point, b: Point): { point: Point; distance: number; t: number } {
  const dx = b.x - a.x, dy = b.y - a.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < EPS) return { point: { ...a }, distance: distance(p, a), t: 0 };
  const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len2, 0, 1);
  const point = { x: a.x + dx * t, y: a.y + dy * t };
  return { point, distance: distance(p, point), t };
}
export function nearestOnPolyline(points: readonly Point[], p: Point): { point: Point; distance: number; seg: number; t: number } {
  let best = { point: { x: 0, y: 0 }, distance: Infinity, seg: 0, t: 0 };
  for (let i = 1; i < points.length; i += 1) {
    const hit = pointToSegment(p, points[i - 1]!, points[i]!);
    if (hit.distance < best.distance) best = { ...hit, seg: i - 1 };
  }
  return best;
}
export function hitPolyline(points: readonly Point[], p: Point, tolerance = 6): boolean {
  return nearestOnPolyline(points, p).distance <= tolerance;
}
export function anchorPoint(rect: Rect, anchor: number): Point {
  if (!Number.isFinite(anchor)) return { x: rect.x, y: rect.y + rect.height / 2 };
  const a = ((anchor % 1) + 1) % 1;
  const per = 2 * (rect.width + rect.height);
  let d = a * per;
  if (d <= rect.width) return { x: rect.x + d, y: rect.y };
  d -= rect.width;
  if (d <= rect.height) return { x: rect.x + rect.width, y: rect.y + d };
  d -= rect.height;
  if (d <= rect.width) return { x: rect.x + rect.width - d, y: rect.y + rect.height };
  d -= rect.width;
  return { x: rect.x, y: rect.y + rect.height - d };
}
export function boundaryPoint(rect: Rect, toward: Point): Point {
  const c = centerOf(rect); const dx = toward.x - c.x, dy = toward.y - c.y;
  if (Math.abs(dx) < EPS && Math.abs(dy) < EPS) return { x: c.x, y: c.y };
  const sx = dx === 0 ? Infinity : (rect.width / 2) / Math.abs(dx);
  const sy = dy === 0 ? Infinity : (rect.height / 2) / Math.abs(dy);
  const s = Math.min(sx, sy);
  return { x: c.x + dx * s, y: c.y + dy * s };
}
