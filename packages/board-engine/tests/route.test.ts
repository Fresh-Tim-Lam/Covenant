import { describe, expect, it } from "vitest";
import { avoidOffset, buildPath, buildPathD, junctionPoint, layoutOffsets, pairOffset, selfLoopPath } from "../src/geometry/route.js";
describe("route", () => {
  it("builds an orthogonal path with stubs", () => {
    const r = buildPath({ x: 0, y: 0 }, { x: 100, y: 50 });
    expect(r.points.length).toBeGreaterThanOrEqual(6);
    expect(r.d.startsWith("M")).toBe(true);
    expect(r.length).toBeGreaterThan(100);
  });
  it("uses straight style when asked", () => {
    const r = buildPath({ x: 0, y: 0 }, { x: 3, y: 4 }, { style: "straight" });
    expect(r.points).toEqual([{ x: 0, y: 0 }, { x: 3, y: 4 }]);
    expect(r.length).toBe(5);
  });
  it("creates a closed self loop", () => {
    const r = buildPath({ x: 10, y: 10 }, { x: 10, y: 10 });
    expect(r.selfLoop).toBe(true);
    expect(r.points.length).toBe(6);
    expect(selfLoopPath({ x: 0, y: 0 })[0]).toEqual({ x: 0, y: 0 });
  });
  it("builds an SVG path string", () => {
    expect(buildPathD({ x: 0, y: 0 }, { x: 10, y: 10 })).toContain("L");
  });
  it("returns deterministic offsets and fan layout", () => {
    expect(pairOffset({ x: 0, y: 0 }, { x: 10, y: 0 }, 0)).toBe(pairOffset({ x: 0, y: 0 }, { x: 10, y: 0 }, 0));
    expect(layoutOffsets(3)).toEqual([-12, 0, 12]);
    expect(layoutOffsets(1)).toEqual([0]);
  });
  it("increases offset when obstacles overlap", () => {
    expect(avoidOffset([{ x: 0, y: 0, width: 100, height: 100 }], { x: 10, y: 10 }, { x: 20, y: 20 })).toBe(12);
    expect(avoidOffset([], { x: 0, y: 0 }, { x: 1, y: 1 })).toBe(0);
  });
  it("snaps a junction to nearby polyline vertices", () => {
    expect(junctionPoint([{ x: 0, y: 0 }, { x: 20, y: 0 }], { x: 18, y: 2 })).toEqual({ x: 20, y: 0 });
    expect(junctionPoint([{ x: 0, y: 0 }], { x: 100, y: 100 })).toBeNull();
  });
});
