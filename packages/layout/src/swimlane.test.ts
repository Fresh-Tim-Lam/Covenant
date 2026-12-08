import { describe, expect, it } from "vitest";
import type { CovenantDoc, FrameDef } from "@covenant/core";
import { layout } from "./index";

/** G7 泳道：axis 分组 → order 排列 → GAP → 非泳道成员平移；无 axis 原路径不变。 */

const OPTS = { nodeWidth: 100, nodeHeight: 30, nodeGap: 20, rankGap: 40 };

function elements(ids: string[]): CovenantDoc["elements"] {
  return ids.map((id) => ({ id, kind: "container", name: id, summary: id, tech: "TS" }));
}

function frame(id: string, axis: "horizontal" | "vertical", members: string[], order?: string[]): FrameDef {
  return { id, kind: "lane", name: id, members, axis, ...(order ? { order } : {}) };
}

function doc(frames: FrameDef[], ids: string[]): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/swimlane",
    profile: "mixed@1",
    meta: { title: "swimlane", purpose: "p", non_goals: [] },
    elements: elements(ids),
    relations: [],
    frames,
    views: [{ id: "v.main", title: "主视图" }],
  };
}

function at(d: CovenantDoc, id: string) {
  const n = layout(d, OPTS).nodes[id]!;
  expect(n, `节点 ${id}`).toBeTruthy();
  return n;
}

describe("G7 horizontal 泳道（列）", () => {
  it("3 列按 frame 数组序从左到右，列内成员按 order 纵向排列，列间 GAP", () => {
    const d = doc(
      [
        frame("h1", "horizontal", ["a", "b"]),
        frame("h2", "horizontal", ["c", "d"], ["d", "c"]),
        frame("h3", "horizontal", ["e", "f"]),
      ],
      ["a", "b", "c", "d", "e", "f"],
    );
    const a = at(d, "a"), b = at(d, "b"), c = at(d, "c"), dd = at(d, "d"), e = at(d, "e");
    expect(c.x).toBeGreaterThan(a.x);
    expect(e.x).toBeGreaterThan(c.x);
    expect(c.x - (a.x + a.w)).toBe(OPTS.rankGap);
    expect(e.x - (c.x + c.w)).toBe(OPTS.rankGap);
    // 同一列 x 相同；order ["d","c"] 生效
    expect(b.x).toBe(a.x);
    expect(dd.x).toBe(c.x);
    expect(b.y).toBe(a.y + a.h + OPTS.nodeGap);
    expect(c.y).toBe(dd.y + dd.h + OPTS.nodeGap);
    expect(a.y).toBe(dd.y);
  });
});

describe("G7 vertical 泳道（行）", () => {
  it("2 行按 frame 数组序从上到下，行内成员按 order 横向排列，行间 GAP", () => {
    const d = doc(
      [
        frame("v1", "vertical", ["a", "b"], ["b", "a"]),
        frame("v2", "vertical", ["c", "d"]),
      ],
      ["a", "b", "c", "d"],
    );
    const a = at(d, "a"), b = at(d, "b"), c = at(d, "c"), dd = at(d, "d");
    expect(c.y).toBeGreaterThan(a.y);
    expect(c.y - (a.y + a.h)).toBe(OPTS.rankGap);
    expect(b.x).toBeLessThan(a.x); // order ["b","a"]
    expect(b.x + b.w + OPTS.nodeGap).toBe(a.x);
    expect(dd.x).toBe(c.x + c.w + OPTS.nodeGap);
    expect(a.y).toBe(b.y);
    expect(c.y).toBe(dd.y);
  });
});

describe("G7 混合轴", () => {
  it("横向列在上、纵向行在下，各自按 order 排列且不重叠", () => {
    const d = doc(
      [
        frame("h1", "horizontal", ["a", "b"]),
        frame("v1", "vertical", ["c", "d"], ["d", "c"]),
      ],
      ["a", "b", "c", "d"],
    );
    const a = at(d, "a"), b = at(d, "b"), c = at(d, "c"), dd = at(d, "d");
    expect(dd.x).toBeLessThan(c.x); // vertical order
    expect(b.y).toBe(a.y + a.h + OPTS.nodeGap); // horizontal column
    expect(c.y).toBeGreaterThan(Math.max(a.y + a.h, b.y + b.h)); // 纵向行在横向列下方
    expect(c.y).toBe(dd.y);
  });
});

describe("G7 order 缺省与非泳道成员", () => {
  it("无 order 时成员按 members 数组序", () => {
    const d = doc([frame("h1", "horizontal", ["b", "a"])], ["a", "b"]);
    const a = at(d, "a"), b = at(d, "b");
    expect(b.y).toBeLessThan(a.y);
  });

  it("非泳道成员整体平移到泳道包围盒下方，不与其重叠", () => {
    const d = doc([frame("h1", "horizontal", ["a", "b"])], ["a", "b", "z"]);
    const a = at(d, "a"), b = at(d, "b"), z = at(d, "z");
    const swimMaxY = Math.max(a.y + a.h, b.y + b.h);
    expect(z.y).toBeGreaterThanOrEqual(swimMaxY + OPTS.rankGap);
  });
});

describe("G7 无 axis 原路径", () => {
  it("普通 frame（无 axis）不进入泳道分支，输出与无 frame 文档一致", () => {
    const ids = ["a", "b", "c"];
    const plain = doc([], ids);
    const withFrame = doc([{ id: "f", kind: "zone", name: "普通区域", members: ["a", "b"] }], ids);
    expect(layout(withFrame, OPTS)).toEqual(layout(plain, OPTS));
  });
});
