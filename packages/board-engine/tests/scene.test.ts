import { describe, expect, it } from "vitest";
import { createScene } from "../src/scene/store.js";
import { createUndoStack } from "../src/interaction/undo.js";
import { createSelection, isLocked } from "../src/interaction/selection.js";
import type { BoardNode, BoardSceneData } from "../src/types.js";
const node = (id: string, extra: Partial<BoardNode> = {}): BoardNode => ({ id, type: "composite_shape", x: 0, y: 0, width: 10, height: 10, ...extra });
const data = (...nodes: BoardNode[]): BoardSceneData => ({ version: "board-engine/1", nodes });
describe("scene store", () => {
  it("adds and updates nodes with rev", () => {
    const s = createScene(); s.add(node("a"));
    expect(s.get("a")?.id).toBe("a"); expect(s.rev).toBeGreaterThan(0);
    s.update("a", { x: 5 }); expect(s.get("a")?.x).toBe(5);
  });
  it("computes world coordinates through parents", () => {
    const s = createScene(data(node("p", { x: 10, y: 20 }), node("c", { x: 5, y: 5, parent_id: "p" })));
    expect(s.worldOf("c")).toEqual({ x: 15, y: 25 });
    expect(s.childrenOf("p").map((n) => n.id)).toEqual(["c"]);
  });
  it("cascades remove and batches transaction events", () => {
    const s = createScene(data(node("p"), node("c", { parent_id: "p" }), node("d", { parent_id: "c" })));
    let events = 0; s.subscribe(() => { events += 1; });
    s.transaction(() => { s.add(node("x")); s.add(node("y")); });
    expect(events).toBe(1);
    s.remove("p"); expect(s.get("c")).toBeUndefined(); expect(s.get("d")).toBeUndefined();
  });
  it("breaks parent cycles during normalize", () => {
    const s = createScene(data(node("a", { parent_id: "b" }), node("b", { parent_id: "a" })));
    expect(s.get("a")?.parent_id === null || s.get("b")?.parent_id === null).toBe(true);
  });
  it("round-trips snapshots", () => {
    const s = createScene(data(node("a", { x: 7 }))); const snap = s.snapshot();
    s.update("a", { x: 99 }); s.restore(snap); expect(s.get("a")?.x).toBe(7);
  });
});
describe("undo stack", () => {
  it("undoes and redoes a mutation", () => {
    const s = createScene(); const u = createUndoStack(s);
    u.record(() => s.add(node("a"))); expect(u.canUndo).toBe(true);
    expect(u.undo()).toBe(true); expect(s.get("a")).toBeUndefined();
    expect(u.redo()).toBe(true); expect(s.get("a")).toBeDefined();
  });
  it("supports clear and labels", () => {
    const s = createScene(); const u = createUndoStack(s); u.record(() => s.add(node("a")));
    expect(u.labels().length).toBeGreaterThan(1); u.clear(); expect(u.canUndo).toBe(false);
  });
});
describe("selection", () => {
  it("filters marquee and moves selected nodes", () => {
    const s = createScene(data(node("a", { x: 10, y: 10 }), node("b", { x: 100, y: 100 })));
    const sel = createSelection(s); sel.marquee({ x: 0, y: 0, width: 30, height: 30 });
    expect([...sel.ids]).toEqual(["a"]); sel.move(5, 5); expect(s.get("a")?.x).toBe(15);
  });
  it("rejects locked nodes and locked ancestors", () => {
    const s = createScene(data(node("p", { locked: true }), node("c", { parent_id: "p" })));
    const sel = createSelection(s); sel.set(["c"]);
    expect(isLocked(s, "c")).toBe(true); expect(sel.move(5, 0)).toBe(0);
    expect(sel.resize("c", { width: 0 })).toBe(false);
  });
  it("clamps resize and reports bounds", () => {
    const s = createScene(data(node("a", { x: 10, y: 20 }))); const sel = createSelection(s); sel.set(["a"]);
    expect(sel.resize("a", { width: -5, height: 30 })).toBe(true); expect(s.get("a")?.width).toBe(1);
    expect(sel.bounds()).toEqual({ x: 10, y: 20, width: 1, height: 30 });
  });
});
