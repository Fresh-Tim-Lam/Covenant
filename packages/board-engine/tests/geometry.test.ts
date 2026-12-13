import { describe, expect, it } from "vitest";
import { anchorPoint, boundaryPoint, boundsOfPoints, pointAt, pointToSegment, polylineLength, rectContainsPoint, rectContainsRect, rectIntersects, unionBounds } from "../src/geometry/geometry.js";
describe("geometry", () => {
  it("computes polyline length", () => {
    expect(polylineLength([{ x: 0, y: 0 }, { x: 3, y: 4 }, { x: 6, y: 8 }])).toBe(10);
  });
  it("walks polyline by normalized distance", () => {
    expect(pointAt([{ x: 0, y: 0 }, { x: 10, y: 0 }], 0.5)).toEqual({ x: 5, y: 0 });
    expect(pointAt([{ x: 0, y: 0 }, { x: 10, y: 10 }], 1)).toEqual({ x: 10, y: 10 });
  });
  it("projects a point to a segment", () => {
    const hit = pointToSegment({ x: 5, y: 5 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(hit.point).toEqual({ x: 5, y: 0 }); expect(hit.distance).toBe(5); expect(hit.t).toBe(0.5);
  });
  it("clamps to segment endpoints", () => {
    expect(pointToSegment({ x: -5, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 }).t).toBe(0);
  });
  it("supports rect predicates and union", () => {
    const a = { x: 0, y: 0, width: 10, height: 10 };
    expect(rectContainsPoint(a, { x: 5, y: 5 })).toBe(true);
    expect(rectContainsRect(a, { x: 2, y: 2, width: 3, height: 3 })).toBe(true);
    expect(rectIntersects(a, { x: 9, y: 9, width: 5, height: 5 })).toBe(true);
    expect(unionBounds([a, { x: 20, y: 20, width: 10, height: 10 }])).toEqual({ x: 0, y: 0, width: 30, height: 30 });
  });
  it("maps normalized anchors around a rect", () => {
    const r = { x: 0, y: 0, width: 100, height: 50 };
    expect(anchorPoint(r, 0)).toEqual({ x: 0, y: 0 });
    expect(anchorPoint(r, 0.5)).toEqual({ x: 100, y: 50 });
  });
  it("intersects a center ray with the boundary", () => {
    const p = boundaryPoint({ x: 0, y: 0, width: 100, height: 100 }, { x: 200, y: 50 });
    expect(p).toEqual({ x: 100, y: 50 });
  });
  it("computes bounds of points", () => {
    expect(boundsOfPoints([{ x: 2, y: 3 }, { x: -1, y: 8 }])).toEqual({ x: -1, y: 3, width: 3, height: 5 });
  });
});
