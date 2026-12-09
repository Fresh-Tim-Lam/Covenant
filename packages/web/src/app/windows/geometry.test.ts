import { describe, expect, it } from "vitest";
import type { ViewerDoc } from "../../contract/viewer-data";
import {
  CASCADE,
  WINDOW_PALETTE,
  anchorUser,
  clampOrigin,
  followPosition,
  nearestEdgePoint,
  overlaps,
  placeAvoiding,
  polylineMidpoint,
  type Rect,
} from "./geometry";

function doc(): ViewerDoc {
  return {
    key: "d",
    docId: "d",
    viewId: null,
    title: "d",
    view: {
      size: { width: 800, height: 600 },
      layout: { nodes: { n1: { x: 50, y: 60, w: 100, h: 40 } } },
      anchors: { elements: {}, relations: {} },
      centers: { elements: { n1: { x: 100, y: 80 } }, relations: {} },
      segments: { r1: { points: [[0, 0], [100, 0], [100, 100]], segmentCount: 2 } },
      frames: {},
      crossings: [],
      legend: [],
      labels: {},
    },
    elements: [],
    relations: [],
  } as unknown as ViewerDoc;
}

describe("M2 悬浮窗几何", () => {
  it("W6 约束常量：8 色板 + 18px 级联", () => {
    expect(WINDOW_PALETTE).toHaveLength(8);
    expect(new Set(WINDOW_PALETTE).size).toBe(8);
    expect(CASCADE).toBe(18);
  });
  it("W7 锚点：元素中心 / 整边弧长中点 / 段中点", () => {
    expect(anchorUser(doc(), "element", "n1", null)).toEqual({ x: 100, y: 80 });
    expect(anchorUser(doc(), "relation", "r1", null)).toEqual({ x: 100, y: 0 });
    expect(anchorUser(doc(), "segment", "r1", 0)).toEqual({ x: 50, y: 0 });
    expect(anchorUser(doc(), "segment", "r1", 1)).toEqual({ x: 100, y: 50 });
    expect(polylineMidpoint([[0, 0], [10, 0]])).toEqual({ x: 5, y: 0 });
  });

  it("W7 引导线窗口端取最近边中点", () => {
    const rect = { x: 0, y: 0, w: 100, h: 50 };
    expect(nearestEdgePoint(rect, { x: 120, y: 25 })).toEqual({ x: 100, y: 25 });
    expect(nearestEdgePoint(rect, { x: 50, y: -20 })).toEqual({ x: 50, y: 0 });
  });

  it("增强① 跟随：窗口保持相对锚点的屏幕偏移", () => {
    expect(followPosition({ x: 200, y: 100 }, { x: 50, y: 50 }, { x: 90, y: 70 })).toEqual({
      x: 240,
      y: 120,
    });
  });

  it("W9 夹取：开窗不越出视口", () => {
    const vp: Rect = { x: 0, y: 0, w: 800, h: 600 };
    expect(clampOrigin(-50, -20, 360, 200, vp)).toEqual({ x: 8, y: 8 });
    expect(clampOrigin(700, 580, 360, 200, vp)).toEqual({ x: 432, y: 392 });
  });

  it("增强② 避让：优先不遮锚点/障碍矩形", () => {
    const vp: Rect = { x: 0, y: 0, w: 800, h: 600 };
    const obstacle = { x: 100, y: 100, w: 80, h: 40 };
    const p = placeAvoiding({ x: 110, y: 110 }, 360, 200, vp, [obstacle]);
    expect(overlaps({ x: p.x, y: p.y, w: 360, h: 200 }, obstacle)).toBe(false);
    expect(p.x).toBeGreaterThanOrEqual(8);
    expect(p.y).toBeGreaterThanOrEqual(8);
  });
});
