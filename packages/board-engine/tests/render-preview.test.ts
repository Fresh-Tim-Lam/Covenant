// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { createScene } from "../src/scene/store.js";
import { createRenderer, LAYERS } from "../src/render/render-core.js";
import { connectorPreview, createPreview, previewSelector } from "../src/render/preview.js";
import type { BoardNode } from "../src/types.js";
const SVG = "http://www.w3.org/2000/svg";
const node = (id: string, extra: Partial<BoardNode> = {}): BoardNode => ({ id, type: "composite_shape", x: 0, y: 0, width: 100, height: 50, ...extra });
const svg = () => document.createElementNS(SVG, "svg") as SVGSVGElement;
describe("preview", () => {
  it("marks all preview nodes with kind and target id", () => {
    const root = svg(); const p = createPreview(document, root);
    p.mark("snap", "n1"); p.mark("paint", null);
    expect(root.querySelectorAll('[data-kind="snap"][data-target-id="n1"]').length).toBe(1);
    expect(root.querySelector(previewSelector("snap", "n1"))).not.toBeNull();
    expect(p.count).toBe(2); p.clear(); expect(p.count).toBe(0);
  });
  it("builds a connector preview path", () => {
    const root = svg(); const g = connectorPreview(document, root, "e1", "M0,0 L10,10");
    expect(g.getAttribute("data-kind")).toBe("connector");
    expect(g.querySelector("path")?.getAttribute("stroke-dasharray")).toBe("6 4");
  });
});
describe("renderer", () => {
  it("mounts explicit layers", () => {
    const root = svg(); const r = createRenderer(root);
    expect(Object.keys(r.layers).sort()).toEqual([...LAYERS].sort());
    expect(root.querySelectorAll("g[data-layer]").length).toBe(LAYERS.length);
  });
  it("renders nodes and connectors into layers", () => {
    const root = svg(); const r = createRenderer(root); const s = createScene();
    s.add(node("a", { text: { text: "A" } }));
    s.add({ id: "e", type: "connector", x: 0, y: 0, width: 0, height: 0, connector: { start: { position: { x: 0, y: 0 }, attached_object: null, seg_ref: null }, end: { position: { x: 50, y: 50 }, attached_object: null, seg_ref: null } } });
    r.draw(s, new Set(["a"]));
    expect(root.querySelector('[data-node-id="a"]')?.getAttribute("data-selected")).toBe("true");
    expect(root.querySelector('[data-edge-id="e"] path')).not.toBeNull();
    expect(root.querySelector('[data-node-type="connector"]')).toBeNull();
  });
  it("clears and re-renders with new content", () => {
    const root = svg(); const r = createRenderer(root); const s = createScene(); s.add(node("a")); r.draw(s);
    s.remove("a"); r.draw(s); expect(root.querySelector('[data-node-id="a"]')).toBeNull();
    r.destroy(); expect(root.querySelector("g[data-layer]")).toBeNull();
  });
});
