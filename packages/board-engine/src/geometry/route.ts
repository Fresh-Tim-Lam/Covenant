import type { Point, Rect } from "../types.js";
import { boundsOfPoints, distance, polylineLength, pointAt, rectIntersects } from "./geometry.js";
import type { Rect as R } from "../types.js";
export type RouteStyle = "orthogonal" | "straight";
export interface RouteOptions { style?: RouteStyle; stub?: number; gap?: number; obstacles?: readonly Rect[]; selfLoop?: boolean }
export interface RouteResult { points: Point[]; d: string; length: number; selfLoop: boolean }
const buildD = (points: readonly Point[]): string => points.map((p, i) => `${i ? "L" : "M"}${round(p.x)},${round(p.y)}`).join(" ");
const round = (n: number): number => Math.round(n * 100) / 100;
export function selfLoopPath(at: Point, size = 22): Point[] {
  const { x, y } = at;
  return [{ x, y }, { x: x + size, y }, { x: x + size, y: y - size }, { x: x - size, y: y - size }, { x: x - size, y }, { x, y }];
}
function avoidMid(points: Point[], obstacles: readonly Rect[], gap: number): Point[] {
  if (!obstacles.length || points.length < 4) return points;
  const out = points.map((p) => ({ ...p }));
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const b = boundsOfPoints(out);
    if (!obstacles.some((r) => rectIntersects(b, r))) return out;
    const mid = out[Math.floor(out.length / 2)]!;
    mid.y += (attempt % 2 ? -1 : 1) * (gap + attempt * 8);
  }
  return out;
}
export function buildPath(start: Point, end: Point, opts: RouteOptions = {}): RouteResult {
  const stub = opts.stub ?? 12; const gap = opts.gap ?? 16;
  if (opts.selfLoop || distance(start, end) < 1) {
    const points = selfLoopPath(start); return { points, d: buildD(points), length: polylineLength(points), selfLoop: true };
  }
  if (opts.style === "straight") {
    const points = [start, end]; return { points, d: buildD(points), length: distance(start, end), selfLoop: false };
  }
  const dx = end.x - start.x, dy = end.y - start.y;
  const horizontalFirst = Math.abs(dx) >= Math.abs(dy);
  let points: Point[];
  if (horizontalFirst) {
    const sx = start.x + Math.sign(dx || 1) * stub, ex = end.x - Math.sign(dx || 1) * stub;
    const midX = (sx + ex) / 2;
    points = [start, { x: sx, y: start.y }, { x: midX, y: start.y }, { x: midX, y: end.y }, { x: ex, y: end.y }, end];
  } else {
    const sy = start.y + Math.sign(dy || 1) * stub, ey = end.y - Math.sign(dy || 1) * stub;
    const midY = (sy + ey) / 2;
    points = [start, { x: start.x, y: sy }, { x: start.x, y: midY }, { x: end.x, y: midY }, { x: end.x, y: ey }, end];
  }
  points = avoidMid(points, opts.obstacles ?? [], gap);
  return { points, d: buildD(points), length: polylineLength(points), selfLoop: false };
}
export function buildPathD(start: Point, end: Point, opts?: RouteOptions): string { return buildPath(start, end, opts).d; }
export function pairOffset(a: Point, b: Point, index = 0, step = 5): number {
  const seed = Math.round((distance(a, b) + index * 7) * 13); return ((seed % 5) - 2) * step;
}
export function layoutOffsets(count: number, span = 24): number[] {
  if (count <= 0) return []; if (count === 1) return [0];
  return Array.from({ length: count }, (_, i) => Math.round((-span / 2) + (span * i) / (count - 1)));
}
export function avoidOffset(obstacles: readonly Rect[], from: Point, to: Point): number {
  if (!obstacles.length) return 0;
  const b = boundsOfPoints([from, to]);
  let offset = 0;
  for (const r of obstacles) if (rectIntersects(b, r)) offset += 12;
  return offset;
}
export function junctionPoint(points: readonly Point[], at: Point): Point | null {
  if (points.length === 0) return null;
  let best: Point | null = null, bestD = Infinity;
  for (const p of points) { const d = distance(p, at); if (d < bestD) { bestD = d; best = { ...p }; } }
  return bestD <= 8 ? best : null;
}
export { polylineLength, pointAt as polylinePointAt, buildD as pointsToPathD };
export type { R as RoutedRect };
