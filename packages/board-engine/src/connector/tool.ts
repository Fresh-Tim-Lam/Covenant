import type { BoardNode, ConnectorSpec, Point, SceneStore } from "../types.js";
import { anchorPoint, centerOf, distance, rectOf } from "../geometry/geometry.js";
import { buildPath } from "../geometry/route.js";
export type ConnectorState = "idle" | "armed" | "pending" | "hand";
export interface AnchorHit { nodeId: string; anchor: number; point: Point; distance: number }
export interface ConnectorTool {
  readonly state: ConnectorState;
  readonly sourceId: string | null;
  arm(sourceId?: string): void;
  start(point: Point, targetId?: string): boolean;
  move(point: Point): void;
  resolveAnchor(point: Point, candidates: readonly BoardNode[], threshold?: number): AnchorHit | null;
  preview(): Point[];
  commit(store: SceneStore, id?: string): string | null;
  cancel(): void;
  subscribe(fn: (state: ConnectorState) => void): () => void;
}
export function pickSnap(point: Point, candidates: readonly BoardNode[], threshold = 14): AnchorHit | null {
  let best: AnchorHit | null = null;
  for (const n of candidates) {
    const r = rectOf(n.x, n.y, n.width, n.height);
    const center = centerOf(r);
    const anchors = [0.25, 0.375, 0.5, 0.625, 0.75].map((a) => anchorPoint(r, a));
    for (let i = 0; i < anchors.length; i += 1) {
      const pt = anchors[i]!; const d = distance(pt, point);
      if (d <= threshold && (!best || d < best.distance)) best = { nodeId: n.id, anchor: [0.25, 0.375, 0.5, 0.625, 0.75][i]!, point: pt, distance: d };
    }
    if (distance(center, point) <= threshold && !best) best = { nodeId: n.id, anchor: 0.5, point: center, distance: distance(center, point) };
  }
  return best;
}
export function resolveAnchor(point: Point, candidates: readonly BoardNode[], threshold = 14): AnchorHit | null {
  return pickSnap(point, candidates, threshold);
}
export function createConnectorTool(): ConnectorTool {
  let state: ConnectorState = "idle";
  let sourceId: string | null = null;
  let from: Point | null = null;
  let to: Point | null = null;
  let fromAnchor: AnchorHit | null = null;
  const listeners = new Set<(s: ConnectorState) => void>();
  const setState = (next: ConnectorState) => { if (next !== state) { state = next; listeners.forEach((fn) => fn(state)); } };
  const tool: ConnectorTool = {
    get state() { return state; },
    get sourceId() { return sourceId; },
    arm(id) { sourceId = id ?? null; from = null; to = null; fromAnchor = null; setState("armed"); },
    start(point, targetId) {
      if (state === "idle" || state === "armed") { from = { ...point }; to = { ...point }; sourceId = targetId ?? sourceId; setState("pending"); return true; }
      return false;
    },
    move(point) { if (state !== "pending") return; to = { ...point }; },
    resolveAnchor,
    preview() { return from && to ? buildPath(from, to).points : []; },
    commit(store, id) {
      if (state !== "pending" || !from || !to) return null;
      const nodeId = id ?? `connector_${Date.now().toString(36)}`;
      const spec: ConnectorSpec = {
        start: { attached_object: sourceId ? { id: sourceId, anchor: fromAnchor?.anchor ?? 0.5 } : null, position: from, seg_ref: null },
        end: { attached_object: null, position: to, seg_ref: null },
      };
      store.add({ id: nodeId, type: "connector", x: 0, y: 0, width: 0, height: 0, connector: spec });
      setState("idle"); sourceId = null; from = null; to = null; fromAnchor = null; return nodeId;
    },
    cancel() { setState("idle"); sourceId = null; from = null; to = null; fromAnchor = null; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  return tool;
}
