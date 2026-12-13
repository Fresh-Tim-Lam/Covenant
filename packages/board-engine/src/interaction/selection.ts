import type { Point, Rect, SceneStore } from "../types.js";
import { rectContainsRect, rectIntersects } from "../geometry/geometry.js";
export interface SelectionController {
  readonly ids: ReadonlySet<string>;
  has(id: string): boolean;
  set(ids: readonly string[]): void;
  add(id: string): void;
  remove(id: string): void;
  clear(): void;
  toggle(id: string): void;
  marquee(rect: Rect, mode?: "contain" | "intersect"): string[];
  move(dx: number, dy: number): number;
  resize(id: string, patch: Partial<Pick<{ x: number; y: number; width: number; height: number }, "x" | "y" | "width" | "height">>): boolean;
  bounds(): Rect | null;
  subscribe(fn: (ids: ReadonlySet<string>) => void): () => void;
}
export function isLocked(store: SceneStore, id: string): boolean {
  let cur = store.get(id); const seen = new Set<string>();
  while (cur && !seen.has(cur.id)) { if (cur.locked) return true; seen.add(cur.id); cur = cur.parent_id ? store.get(cur.parent_id) : undefined; }
  return false;
}
export function createSelection(store: SceneStore): SelectionController {
  let ids = new Set<string>(); const listeners = new Set<(ids: ReadonlySet<string>) => void>();
  const emit = () => listeners.forEach((fn) => fn(ids));
  const api: SelectionController = {
    get ids() { return ids; },
    has: (id) => ids.has(id),
    set(next) { ids = new Set(next.filter((id) => !!store.get(id))); emit(); },
    add(id) { if (store.get(id)) { ids.add(id); emit(); } },
    remove(id) { if (ids.delete(id)) emit(); },
    clear() { if (ids.size) { ids = new Set(); emit(); } },
    toggle(id) { if (!store.get(id)) return; if (ids.has(id)) ids.delete(id); else ids.add(id); emit(); },
    marquee(rect, mode = "contain") {
      const hits = store.all().filter((n) => {
        const w = store.worldOf(n); const r = { x: w.x, y: w.y, width: n.width, height: n.height };
        return mode === "contain" ? rectContainsRect(rect, r) : rectIntersects(rect, r);
      }).map((n) => n.id);
      api.set(hits); return hits;
    },
    move(dx, dy) {
      let moved = 0;
      store.transaction(() => { for (const id of ids) { if (isLocked(store, id)) continue; const n = store.get(id); if (!n) continue; store.update(id, { x: n.x + dx, y: n.y + dy }); moved += 1; } });
      return moved;
    },
    resize(id, patch) {
      if (isLocked(store, id)) return false; const n = store.get(id); if (!n) return false;
      const next: Partial<{ x: number; y: number; width: number; height: number }> = {};
      if (patch.x != null) next.x = patch.x; if (patch.y != null) next.y = patch.y;
      if (patch.width != null) next.width = Math.max(1, patch.width); if (patch.height != null) next.height = Math.max(1, patch.height);
      store.update(id, next); return true;
    },
    bounds() {
      const list = [...ids].map((id) => store.get(id)).filter((n): n is NonNullable<typeof n> => !!n);
      if (!list.length) return null;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (const n of list) { const w = store.worldOf(n); minX = Math.min(minX, w.x); minY = Math.min(minY, w.y); maxX = Math.max(maxX, w.x + n.width); maxY = Math.max(maxY, w.y + n.height); }
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
  };
  return api;
}
export function moveBy(store: SceneStore, id: string, delta: Point): boolean { if (isLocked(store, id)) return false; const n = store.get(id); if (!n) return false; store.update(id, { x: n.x + delta.x, y: n.y + delta.y }); return true; }
