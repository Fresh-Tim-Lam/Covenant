import type { Point, Rect } from "../types.js";
import { clamp } from "../geometry/geometry.js";
export interface ViewportState { scale: number; tx: number; ty: number; width: number; height: number }
export interface ViewportController {
  readonly state: ViewportState;
  toWorld(screen: Point): Point;
  toScreen(world: Point): Point;
  panBy(dx: number, dy: number): void;
  zoomAt(factor: number, screen?: Point): void;
  setScale(scale: number, screen?: Point): void;
  reset(width?: number, height?: number): void;
  fit(bounds: Rect, padding?: number): void;
  visibleWorld(): Rect;
  subscribe(fn: (state: ViewportState) => void): () => void;
}
export const MIN_SCALE = 0.05, MAX_SCALE = 8;
export function createViewport(init: Partial<ViewportState> = {}): ViewportController {
  const state: ViewportState = { scale: init.scale ?? 1, tx: init.tx ?? 0, ty: init.ty ?? 0, width: init.width ?? 0, height: init.height ?? 0 };
  const listeners = new Set<(s: ViewportState) => void>();
  const notify = () => listeners.forEach((fn) => fn({ ...state }));
  const applyScale = (next: number, screen?: Point) => {
    const s = clamp(next, MIN_SCALE, MAX_SCALE);
    const p = screen ?? { x: state.width / 2, y: state.height / 2 };
    const before = { x: (p.x - state.tx) / state.scale, y: (p.y - state.ty) / state.scale };
    state.scale = s; state.tx = p.x - before.x * s; state.ty = p.y - before.y * s; notify();
  };
  const ctrl: ViewportController = {
    get state() { return state; },
    toWorld: (p) => ({ x: (p.x - state.tx) / state.scale, y: (p.y - state.ty) / state.scale }),
    toScreen: (p) => ({ x: p.x * state.scale + state.tx, y: p.y * state.scale + state.ty }),
    panBy(dx, dy) { state.tx += dx; state.ty += dy; notify(); },
    zoomAt(factor, screen) { applyScale(state.scale * factor, screen); },
    setScale(scale, screen) { applyScale(scale, screen); },
    reset(width, height) { state.scale = 1; state.tx = 0; state.ty = 0; if (width != null) state.width = width; if (height != null) state.height = height; notify(); },
    fit(bounds, padding = 40) {
      if (bounds.width <= 0 || bounds.height <= 0 || !state.width || !state.height) return;
      const scale = clamp(Math.min((state.width - padding * 2) / bounds.width, (state.height - padding * 2) / bounds.height), MIN_SCALE, MAX_SCALE);
      state.scale = scale;
      state.tx = (state.width - bounds.width * scale) / 2 - bounds.x * scale;
      state.ty = (state.height - bounds.height * scale) / 2 - bounds.y * scale;
      notify();
    },
    visibleWorld() {
      const a = ctrl.toWorld({ x: 0, y: 0 }), b = ctrl.toWorld({ x: state.width, y: state.height });
      return { x: a.x, y: a.y, width: b.x - a.x, height: b.y - a.y };
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  return ctrl;
}
