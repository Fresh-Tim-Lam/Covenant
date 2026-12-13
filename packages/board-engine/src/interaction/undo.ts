import type { BoardSceneData, SceneStore } from "../types.js";
export interface UndoStack {
  readonly canUndo: boolean;
  readonly canRedo: boolean;
  readonly size: number;
  push(): boolean;
  record<T>(fn: () => T): T;
  undo(): boolean;
  redo(): boolean;
  clear(): void;
  labels(): string[];
}
export function createUndoStack(store: SceneStore, limit = 100): UndoStack {
  const snapshots: BoardSceneData[] = [store.snapshot()];
  const names: string[] = ["initial"];
  let index = 0;
  const eq = (a: BoardSceneData, b: BoardSceneData) => JSON.stringify(a) === JSON.stringify(b);
  const stack: UndoStack = {
    get canUndo() { return index > 0; },
    get canRedo() { return index < snapshots.length - 1; },
    get size() { return snapshots.length; },
    push() {
      const cur = store.snapshot(); if (eq(cur, snapshots[index]!)) return false;
      snapshots.splice(index + 1); names.splice(index + 1);
      snapshots.push(cur); names.push(`snapshot-${snapshots.length - 1}`);
      if (snapshots.length > limit) { snapshots.shift(); names.shift(); } else index += 1;
      return true;
    },
    record(fn) { const out = fn(); stack.push(); return out; },
    undo() { if (index <= 0) return false; index -= 1; store.restore(structuredClone(snapshots[index]!)); return true; },
    redo() { if (index >= snapshots.length - 1) return false; index += 1; store.restore(structuredClone(snapshots[index]!)); return true; },
    clear() { snapshots.splice(0, snapshots.length, store.snapshot()); names.splice(0, names.length, "initial"); index = 0; },
    labels: () => [...names],
  };
  return stack;
}
