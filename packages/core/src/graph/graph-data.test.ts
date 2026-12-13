import { describe, expect, it } from "vitest";
import { parseGraph, scanComments, serializeGraph, validateGraphFast } from "./index";
import type { GraphDoc } from "./model";

const SIMPLE = `covenant: "0.2"
id: examples/order-v02
profile: c4-container@1
meta: { title: 订单简图, purpose: 演示 v0.2, non_goals: [不表达部署], rev: 1 }
graph:
  nodes:
    - { id: n.pay, kind: container, at: { x: 80, y: 80, w: 190, h: 92, z: 1 }, semantic: { name: 支付服务, summary: 处理支付, tech: TS, impl_status: implemented } }
    - { id: n.order, kind: datastore, at: { x: 380, y: 80, w: 180, h: 92, z: 2 }, semantic: { name: 订单库, summary: 订单持久化, tech: PostgreSQL } }
  edges:
    - { id: ed.pay-writes-order, kind: writes, from: { kind: node, id: n.pay, side: right }, to: { kind: node, id: n.order, side: left }, route: { shape: orthogonal }, arrow: { end: triangle_arrow }, semantic: { summary: 写入订单, representation: line } }
`;

const TABLE = `covenant: "0.2"
id: examples/anchors-table-v02
profile: mixed@1
meta: { title: 锚点与表格, purpose: 演示 seg_ref/table, non_goals: [], rev: 1 }
graph:
  nodes:
    - { id: n.a, kind: container, at: { x: 60, y: 60, w: 160, h: 80 }, semantic: { name: A, summary: a } }
    - { id: n.b, kind: container, at: { x: 420, y: 60, w: 160, h: 80 }, semantic: { name: B, summary: b } }
  edges:
    - { id: ed.ab, kind: calls, from: { kind: node, id: n.a, side: right }, to: { kind: node, id: n.b, side: left }, route: { shape: orthogonal }, semantic: { summary: 调用, representation: line } }
    - { id: ed.child, kind: calls, from: { kind: node, id: n.a, side: bottom }, to: { kind: edge, id: ed.ab, u: 0.4271 }, route: { shape: orthogonal }, semantic: { summary: 段锚定, representation: line } }
  containers:
    - id: c.tbl
      kind: table
      preset: table
      at: { x: 60, y: 220, w: 360, h: 104, z: 0 }
      table:
        title: 订单状态
        rowSizes: [32, 36, 36]
        colSizes: [120, 120, 120]
        cells: [{ row: 1, col: 1, text: { text: 状态 } }, { row: 1, col: 2, text: { text: 说明 } }, { row: 2, col: 1, text: { text: open } }]
      semantic: { name: 订单状态表 }
`;

const codes = (doc: GraphDoc, opts = {}): string[] =>
  validateGraphFast(doc, { file: "t", ...opts }).map((f) => f.code);

function base(over: Partial<GraphDoc> = {}): GraphDoc {
  return {
    covenant: "0.2",
    id: "t/mini",
    profile: "c4-container@1",
    meta: { title: "t", purpose: "p", non_goals: [] },
    graph: { nodes: [], edges: [], containers: [], labels: [] },
    ...over,
  };
}

const node = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: "n.a",
  kind: "container",
  at: { x: 0, y: 0, w: 180, h: 80 },
  semantic: { name: "A" },
  ...over,
});

describe("parse / serialize", () => {
  it("spec §7 两份示例：parse 无 error，serialize 确定性且幂等", () => {
    for (const text of [SIMPLE, TABLE]) {
      const first = parseGraph(text, "t");
      expect(first.findings.filter((f) => f.severity === "error")).toEqual([]);
      expect(first.doc).toBeDefined();
      const s1 = serializeGraph(first.doc!);
      const s2 = serializeGraph(first.doc!);
      expect(s1).toBe(s2);
      const reparsed = parseGraph(s1, "t");
      expect(reparsed.findings.filter((f) => f.severity === "error")).toEqual([]);
      expect(serializeGraph(reparsed.doc!)).toBe(s1);
    }
  });

  it("v0.2 禁注释：graph/comment-not-allowed（迁移侧归档进 comments[]）", () => {
    const text = `# 注释\n${SIMPLE}`;
    const r = parseGraph(text, "t");
    expect(r.findings.map((f) => f.code)).toContain("graph/comment-not-allowed");
    expect(scanComments(text)).toEqual([{ line: 1, text: "注释" }]);
  });

  it("版本/CORE_SCHEMA：graph/version 与 parse/anchor", () => {
    expect(parseGraph('covenant: "0.1"\nid: a\nprofile: p\nmeta: {}\n', "t").findings.map((f) => f.code)).toContain("graph/version");
    expect(parseGraph('covenant: "0.2"\nid: &a mini\n', "t").findings.map((f) => f.code)).toContain("parse/anchor");
  });
});

describe("validate-fast：正例与反例（G1 八类）", () => {
  it("spec 示例无 error（table 尺寸 warning 允许）", () => {
    for (const text of [SIMPLE, TABLE]) {
      const doc = parseGraph(text, "t").doc!;
      const findings = validateGraphFast(doc, { file: "t" });
      expect(findings.filter((f) => f.severity === "error")).toEqual([]);
    }
  });

  it("缺必填 / 未知字段", () => {
    const missing = base({ graph: { nodes: [node({ at: undefined }) as never], edges: [], containers: [], labels: [] } });
    expect(codes(missing)).toContain("graph/missing-field");
    const unknown = base({ graph: { nodes: [node() as never], edges: [], containers: [], labels: [] }, extra: 1 } as never);
    expect(codes(unknown)).toContain("graph/unknown-field");
  });

  it("坏引用 / 重复 id", () => {
    const doc = base({
      graph: {
        nodes: [node() as never],
        edges: [{ id: "ed.x", kind: "calls", from: { kind: "node", id: "n.ghost" }, to: { kind: "node", id: "n.a" }, semantic: { summary: "s" } } as never],
        containers: [],
        labels: [],
      },
    });
    expect(codes(doc)).toContain("graph/dangling-ref");
    const dup = base({ graph: { nodes: [node() as never, node() as never], edges: [], containers: [], labels: [] } });
    expect(codes(dup)).toContain("graph/duplicate-id");
  });

  it("table 越界 / sequence 枚举 / preset 载体错配", () => {
    const tableBad = base({
      graph: {
        nodes: [],
        edges: [],
        containers: [
          { id: "c.t", kind: "table", preset: "table", table: { rowSizes: [20], colSizes: [20], cells: [{ row: 2, col: 1 }] }, semantic: { name: "t" } },
          { id: "c.l", kind: "lifeline", preset: "lifeline", sequence: { type: "bad_type" as never, size: 10 }, semantic: { name: "l" } },
          { id: "c.x", kind: "group", preset: "group", semantic: { name: "x" } },
        ],
        labels: [],
      },
    });
    const got = codes(tableBad);
    expect(got).toContain("graph/table-cell");
    expect(got).toContain("graph/sequence-type");
    const carrier = base({ graph: { nodes: [], edges: [], containers: [{ id: "c.t2", kind: "table", preset: "table", semantic: { name: "t" } } as never], labels: [] } });
    expect(codes(carrier)).toContain("graph/preset-carrier");
  });

  it("seg_ref 环 / u 容差 / 自由端点 warning", () => {
    const doc = base({
      graph: {
        nodes: [node() as never],
        edges: [
          { id: "ed.a", kind: "calls", from: { kind: "edge", id: "ed.b", u: 0.5 }, to: { kind: "node", id: "n.a" }, semantic: { summary: "s" } },
          { id: "ed.b", kind: "calls", from: { kind: "edge", id: "ed.a", u: 0.5 }, to: { kind: "node", id: "n.a" }, semantic: { summary: "s" } },
          { id: "ed.free", kind: "calls", from: { kind: "free", x: 1, y: 2 }, to: { kind: "node", id: "n.a" }, semantic: { summary: "s" } },
        ],
        containers: [],
        labels: [],
      },
    });
    const findings = validateGraphFast(doc, { file: "t" });
    expect(findings.map((f) => f.code)).toContain("graph/segref-cycle");
    expect(findings.find((f) => f.code === "graph/free-endpoint")?.severity).toBe("warning");
    const badU = base({ graph: { nodes: [], edges: [{ id: "ed.u", kind: "calls", from: { kind: "edge", id: "ed.host", u: 0.1234567 }, to: { kind: "free", x: 0, y: 0 }, semantic: { summary: "s" } } as never], containers: [], labels: [] } });
    expect(codes(badU)).toContain("graph/segref-u");
  });

  it("embed 超限 / geometryOverrides warning", () => {
    const doc = base({
      graph: { nodes: [], edges: [], containers: [], labels: [] },
      canvas: { embeds: [{ id: "em.big", kind: "image", src: { type: "data", value: "x".repeat(2_000_001) }, natural: { w: 1, h: 1 }, fit: "contain" }] },
      views: [{ id: "v.1", title: "v", geometryOverrides: { nodes: { "n.a": { x: 1, y: 2 } } } }],
    } as never);
    const got = codes(doc);
    expect(got).toContain("graph/embed-limit");
    expect(got).toContain("graph/geometry-override");
    expect(codes(doc, { allowGeometryOverrides: true })).not.toContain("graph/geometry-override");
  });
});
