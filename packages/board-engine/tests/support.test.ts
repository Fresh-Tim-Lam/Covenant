import { describe, expect, it } from "vitest";
import { createViewport } from "../src/interaction/canvas.js";
import { emptyTable, tableStub } from "../src/complex/table.js";
import { LIFELINE_TYPES, sequenceStub } from "../src/complex/sequence.js";
import { mindmapStub } from "../src/complex/mindmap.js";
import { normalizeImage, normalizeSvg, payloadStub } from "../src/complex/payload.js";
import { assertGraphVersion, emptyGraph, GRAPH_VERSION } from "../src/io/io.js";
import { createEmitter } from "../src/events.js";
describe("viewport", () => {
  it("converts screen and world coordinates", () => {
    const v = createViewport({ scale: 2, tx: 10, ty: 20, width: 800, height: 600 });
    expect(v.toScreen({ x: 5, y: 5 })).toEqual({ x: 20, y: 30 });
    expect(v.toWorld({ x: 20, y: 30 })).toEqual({ x: 5, y: 5 });
  });
  it("zooms around a screen anchor and clamps", () => {
    const v = createViewport({ width: 100, height: 100 }); v.zoomAt(2, { x: 50, y: 50 });
    expect(v.toWorld({ x: 50, y: 50 })).toEqual({ x: 50, y: 50 });
    v.setScale(100); expect(v.state.scale).toBeLessThanOrEqual(8);
  });
  it("fits bounds into the viewport", () => {
    const v = createViewport({ width: 1000, height: 800 }); v.fit({ x: 100, y: 100, width: 200, height: 100 }, 40);
    expect(v.state.scale).toBeGreaterThan(1);
  });
});
describe("complex stubs", () => {
  it("summarizes tables", () => {
    const stub = tableStub({ ...emptyTable(2, 3), title: "alt", cells: [{ row_index: 1, col_index: 1, text: { text: "x" }, row_span: 2 }] });
    expect(stub).toMatchObject({ kind: "table", rows: 2, cols: 3, title: "alt", cells: 1 });
  });
  it("summarizes sequence", () => {
    expect(LIFELINE_TYPES).toHaveLength(8);
    expect(sequenceStub({ type: "control", size: 360 }, [{ parentId: "a", y: 10, height: 40 }], ["alt"])).toMatchObject({ kind: "sequence", lifeline: "control", activations: 1, operators: ["alt"] });
  });
  it("summarizes mindmap", () => {
    const stub = mindmapStub({ layout: "tree_right", type: "mind_map_round_rect", line_style: "curve", collapsed: false }, [{ parent_id: "r", type: "mind_map_text", z_index: 0, layout_position: "right", collapsed: false }]);
    expect(stub).toMatchObject({ kind: "mindmap", layout: "tree_right", nodes: 2, depth: 1 });
  });
  it("normalizes payload urls and svg length", () => {
    expect(normalizeImage({ url: "javascript:alert(1)", fit: "bad" as never })).toEqual({ url: "", fit: "contain", alt: "", natural: undefined });
    expect(normalizeImage({ url: "data:image/png;base64,AAAA", fit: "cover" }).url).toContain("data:image");
    expect(normalizeSvg({ svg_code: "x".repeat(300 * 1024) }).svg_code.length).toBe(200 * 1024);
    expect(payloadStub("image", { url: "" }).state).toBe("empty");
  });
});
describe("io + events", () => {
  it("asserts graph version", () => {
    expect(emptyGraph().covenant).toBe(GRAPH_VERSION);
    expect(() => assertGraphVersion({ covenant: "0.1" })).toThrow();
    expect(() => assertGraphVersion(emptyGraph())).not.toThrow();
  });
  it("emits typed events", () => {
    const e = createEmitter<{ ping: { n: number } }>(); const got: number[] = []; const off = e.on("ping", (p) => got.push(p.n));
    e.emit("ping", { n: 1 }); off(); e.emit("ping", { n: 2 }); expect(got).toEqual([1]);
  });
});
