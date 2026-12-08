/**
 * gate 的原子模型 A 批字段正反例（task-34）。
 *
 * 既有 patch.test.ts 已冻结行数（granularity 棘轮，612 行），新用例放本文件
 * （同 validate 侧 schema-fields.test.ts 的先例）。
 *
 * 依据：docs/audits/declaration/schema-change-draft.md §1/§2；
 *      validate 侧语义 packages/validate/src/atoms.ts（gate 通过 validateL2/L3 做差集复用）。
 */
import { describe, expect, it } from "vitest";
import { parseDocument } from "@covenant/core";
import { checkDocument } from "@covenant/validate";
import { gatePatch, parseActor } from "./index";
import type { Patch, PatchOp } from "./index";

const DOC = `covenant: "0.1"
id: t/atom-gate
profile: c4-container@1
meta:
  title: 原子字段门禁
  purpose: gate A 批字段正反例
  non_goals: []
  rev: 1
elements:
  - id: e.a
    kind: container
    name: A
    summary: 服务 A
    tech: ts
  - id: e.b
    kind: container
    name: B
    summary: 服务 B
    tech: ts
relations:
  - id: r.ab
    kind: calls
    from: e.a
    to: e.b
    summary: A 调用 B
  - id: r.routed
    kind: calls
    from: e.b
    to: e.a
    summary: 带路由
    routing: orthogonal
  - id: r.wp
    kind: calls
    from: e.a
    to: e.b
    summary: 带折点
    waypoints: [[0, 0], [10, 10]]
  - id: r.port
    kind: calls
    from: e.a:p1
    to: e.b
    summary: 端口端点
frames:
  - id: f.outer
    kind: system-boundary
    name: 外边界
    members: [e.a, e.b]
  - id: f.inner
    kind: deployment-zone
    name: 内区域
    members: [e.a]
  - id: f.lane
    kind: swimlane
    name: 泳道
    members: [e.a, e.b]
    axis: vertical
  - id: f.bare
    kind: swimlane
    name: 无轴泳道
    members: [e.a, e.b]
labels:
  - id: l.base
    text: 基线标签
    attach: { kind: element, id: e.a }
    anchor: inside-top
`;

const human = parseActor("human:lead")!;

function doc() {
  const parsed = parseDocument(DOC, "t.cvn.yaml");
  if (!parsed.doc) throw new Error(`fixture 不合法：${JSON.stringify(parsed.findings)}`);
  return parsed.doc;
}

const patch = (ops: PatchOp[]): Patch => ({
  covenant: "0.1",
  doc: "t/atom-gate",
  base_rev: 1,
  intent: "原子字段补丁",
  ops,
});

const findings = (ops: PatchOp[]) => gatePatch(doc(), patch(ops), { actor: human });
const codes = (ops: PatchOp[]) => findings(ops).map((f) => f.code);
const set = (path: string, value: unknown): PatchOp => ({ op: "replace", path, value });
const addLabel = (value: Record<string, unknown>): PatchOp => ({ op: "add", path: "/labels/-", value });

const label = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: "l.t1",
  text: "标签",
  attach: { kind: "element", id: "e.a" },
  anchor: "inside-top",
  ...extra,
});

describe("fixture 基线（保证正例可信）", () => {
  it("基线文档零 error；空补丁仍按原语义报 gate/empty", () => {
    expect(checkDocument(doc(), "t.cvn.yaml").filter((f) => f.severity === "error")).toEqual([]);
    expect(codes([])).toContain("gate/empty");
  });
});

describe("A 批 3：labels add", () => {
  it("合法：element/relation/frame 附着 + 独立标签（一个补丁 4 条）", () => {
    expect(
      findings([
        addLabel(label({ id: "l.e" })),
        addLabel(label({ id: "l.r", attach: { kind: "relation", id: "r.ab" }, anchor: "mid" })),
        addLabel(label({ id: "l.f", attach: { kind: "frame", id: "f.outer" }, anchor: "title-bar" })),
        addLabel({ id: "l.p", text: "P0", attach: null, x: 320, y: 80 }),
      ]),
    ).toEqual([]);
  });

  it("附着标签可带 offset", () => {
    expect(codes([addLabel(label({ offset: { dx: 4, dy: -2 } }))])).toEqual([]);
  });

  it("label id 前缀非法 → gate/label-id", () => {
    expect(codes([addLabel({ id: "bad-id", text: "x", attach: null, x: 1, y: 1 })])).toContain(
      "gate/label-id",
    );
  });

  it("text 为空 → gate/label-text", () => {
    expect(codes([addLabel({ id: "l.blank", text: " ", attach: null, x: 1, y: 1 })])).toContain(
      "gate/label-text",
    );
  });

  it("attach 缺失或 kind 非法 → gate/label-attach", () => {
    expect(codes([addLabel({ id: "l.a1", text: "x" })])).toContain("gate/label-attach");
    expect(
      codes([addLabel({ id: "l.a2", text: "x", attach: { kind: "view", id: "v.main" } })]),
    ).toContain("gate/label-attach");
  });

  it("attach 悬空 → gate/dangling-ref（镜像 kernel/dangling-ref）", () => {
    expect(
      codes([addLabel(label({ id: "l.d1", attach: { kind: "frame", id: "f.none" } }))]),
    ).toContain("gate/dangling-ref");
    expect(
      codes([addLabel(label({ id: "l.d2", attach: { kind: "relation", id: "r.none" } }))]),
    ).toContain("gate/dangling-ref");
  });

  it("anchor 与 attach.kind 不匹配 → gate/label-anchor-invalid", () => {
    expect(codes([addLabel(label({ id: "l.an", anchor: "mid" }))])).toContain(
      "gate/label-anchor-invalid",
    );
  });

  it("attach=null 缺 x/y → gate/label-position；附着标签带 x/y 同样拒绝", () => {
    expect(codes([addLabel({ id: "l.p1", text: "x", attach: null, x: 1 })])).toContain(
      "gate/label-position",
    );
    expect(codes([addLabel(label({ id: "l.p2", x: 1, y: 2 }))])).toContain("gate/label-position");
  });

  it("attach=null 带 offset → gate/label-offset；offset 结构非法 → gate/label-offset", () => {
    expect(
      codes([addLabel({ id: "l.o1", text: "x", attach: null, x: 1, y: 2, offset: { dx: 1, dy: 1 } })]),
    ).toContain("gate/label-offset");
    expect(codes([addLabel(label({ id: "l.o2", offset: { dx: "1", dy: 1 } }))])).toContain(
      "gate/label-offset",
    );
  });

  it("x/y 非数字 → gate/label-position", () => {
    expect(codes([addLabel({ id: "l.xy", text: "x", attach: null, x: "1", y: 2 })])).toContain(
      "gate/label-position",
    );
  });

  it("同一补丁内 label id 重复 → gate/duplicate-id", () => {
    expect(
      codes([
        addLabel({ id: "l.dup", text: "1", attach: null, x: 1, y: 1 }),
        addLabel({ id: "l.dup", text: "2", attach: null, x: 2, y: 2 }),
      ]),
    ).toContain("gate/duplicate-id");
  });
});

describe("A 批 3：labels remove / set（replace 整块）", () => {
  it("删除已存在标签 → 放行", () => {
    expect(codes([{ op: "remove", path: "/labels/l.base", value: null }])).toEqual([]);
  });

  it("删除不存在标签 → gate/label-exists", () => {
    expect(codes([{ op: "remove", path: "/labels/l.none", value: null }])).toContain(
      "gate/label-exists",
    );
  });

  it("整块 set 合法 → 放行；路径 id 与 value.id 不一致 → gate/label-id", () => {
    expect(
      codes([
        set("/labels/l.base", {
          id: "l.base",
          text: "改后的标签",
          attach: { kind: "element", id: "e.b" },
          anchor: "inside-top",
        }),
      ]),
    ).toEqual([]);
    expect(
      codes([set("/labels/l.base", { id: "l.other", text: "x", attach: null, x: 1, y: 2 })]),
    ).toContain("gate/label-id");
  });

  it("set 不存在的标签 → gate/label-exists", () => {
    expect(
      codes([set("/labels/l.none", { id: "l.none", text: "x", attach: null, x: 1, y: 2 })]),
    ).toContain("gate/label-exists");
  });

  it("先 add 再 remove 同一条 → 最终态合法，放行", () => {
    expect(
      codes([
        addLabel({ id: "l.tmp", text: "临时", attach: null, x: 1, y: 2 }),
        { op: "remove", path: "/labels/l.tmp", value: null },
      ]),
    ).toEqual([]);
  });
});

describe("A 批 1/2：relation.set representation / role", () => {
  it("representation=contact（element↔element、无 routing/waypoints）→ 放行", () => {
    expect(codes([set("/relations/r.ab/representation", "contact")])).toEqual([]);
  });

  it("representation 非法枚举 → gate/relation-representation", () => {
    expect(codes([set("/relations/r.ab/representation", "wire")])).toContain(
      "gate/relation-representation",
    );
  });

  it("contact 关系已带 routing 或 waypoints → gate/relation-contact-routing（拒绝，不只是 warning）", () => {
    for (const rel of ["r.routed", "r.wp"]) {
      const fs = findings([set(`/relations/${rel}/representation`, "contact")]);
      expect(fs.map((f) => f.code)).toContain("gate/relation-contact-routing");
      expect(fs.find((f) => f.code === "gate/relation-contact-routing")?.severity).toBe("error");
    }
  });

  it("contact 关系端点为 port → gate/relation-contact-endpoint", () => {
    expect(codes([set("/relations/r.port/representation", "contact")])).toContain(
      "gate/relation-contact-endpoint",
    );
  });

  it("关系不存在 → gate/relation-exists", () => {
    expect(codes([set("/relations/r.none/representation", "contact")])).toContain(
      "gate/relation-exists",
    );
  });

  it("role：合法开放 slug 放行；pattern 非法 → gate/relation-role", () => {
    expect(codes([set("/relations/r.ab/role", "attack")])).toEqual([]);
    expect(codes([set("/relations/r.ab/role", "by pass")])).toContain("gate/relation-role");
  });

  it("relation 非 A 批字段的 set 仍走 gate/op（不放开任意字段）", () => {
    expect(codes([set("/relations/r.ab/kind", "reads")])).toContain("gate/op");
  });
});

describe("A 批 6/7：frame.set parent / overlap", () => {
  it("parent 合法嵌套 → 放行", () => {
    expect(codes([set("/frames/f.inner/parent", "f.outer")])).toEqual([]);
  });

  it("parent 悬空 → gate/dangling-ref；自环与二元环 → gate/frame-parent-cycle", () => {
    expect(codes([set("/frames/f.inner/parent", "f.none")])).toContain("gate/dangling-ref");
    expect(codes([set("/frames/f.outer/parent", "f.outer")])).toContain("gate/frame-parent-cycle");
    expect(
      codes([
        set("/frames/f.outer/parent", "f.inner"),
        set("/frames/f.inner/parent", "f.outer"),
      ]),
    ).toContain("gate/frame-parent-cycle");
  });

  it("overlap 合法 → 放行；自引用 → gate/frame-overlap-self；悬空 → gate/dangling-ref", () => {
    expect(codes([set("/frames/f.outer/overlap", ["f.inner"])])).toEqual([]);
    expect(codes([set("/frames/f.outer/overlap", ["f.outer"])])).toContain("gate/frame-overlap-self");
    expect(codes([set("/frames/f.outer/overlap", ["f.none"])])).toContain("gate/dangling-ref");
  });

  it("overlap 重复引用 → gate/frame-overlap；非数组 → gate/frame-overlap", () => {
    expect(codes([set("/frames/f.outer/overlap", ["f.inner", "f.inner"])])).toContain(
      "gate/frame-overlap",
    );
    expect(codes([set("/frames/f.outer/overlap", "f.inner")])).toContain("gate/frame-overlap");
  });

  it("frame 不存在 → gate/frame-exists；parent 非字符串 → gate/frame-parent", () => {
    expect(codes([set("/frames/f.none/parent", "f.outer")])).toContain("gate/frame-exists");
    expect(codes([set("/frames/f.outer/parent", 3)])).toContain("gate/frame-parent");
  });
});

describe("A 批 8/9：frame.set axis / order", () => {
  it("order（已有 axis）合法 → 放行", () => {
    expect(codes([set("/frames/f.lane/order", ["e.b", "e.a"])])).toEqual([]);
  });

  it("order 含非成员 → gate/frame-order-members；重复 → gate/frame-order-duplicate", () => {
    expect(codes([set("/frames/f.lane/order", ["e.missing"])])).toContain("gate/frame-order-members");
    expect(codes([set("/frames/f.lane/order", ["e.a", "e.a"])])).toContain(
      "gate/frame-order-duplicate",
    );
  });

  it("order 无 axis → gate/frame-order-axis；同一补丁先 axis 后 order → 放行", () => {
    expect(codes([set("/frames/f.bare/order", ["e.a"])])).toContain("gate/frame-order-axis");
    expect(
      codes([
        set("/frames/f.bare/axis", "horizontal"),
        set("/frames/f.bare/order", ["e.b", "e.a"]),
      ]),
    ).toEqual([]);
  });

  it("axis 非法枚举 → gate/frame-axis；非 swimlane 用 axis → gate/frame-axis-kind（warning）", () => {
    expect(codes([set("/frames/f.lane/axis", "diagonal")])).toContain("gate/frame-axis");
    const fs = findings([set("/frames/f.outer/axis", "vertical")]);
    const kind = fs.find((f) => f.code === "gate/frame-axis-kind");
    expect(kind?.severity).toBe("warning");
  });

  it("order 非字符串数组 → gate/frame-order", () => {
    expect(codes([set("/frames/f.lane/order", [1])])).toContain("gate/frame-order");
  });
});

describe("兼容：未支持的结构 op 仍被 gate/op 拒绝", () => {
  it("frame add / elements 字段 set 不在本批范围", () => {
    expect(
      codes([{ op: "add", path: "/frames/-", value: { id: "f.x", kind: "region", name: "X", members: [] } }]),
    ).toContain("gate/op");
    expect(codes([set("/elements/e.a/name", "X")])).toContain("gate/op");
  });

  it("无 A 批 op 的补丁不触发新校验（批注补丁沿用原语义）", () => {
    expect(
      codes([
        {
          op: "add",
          path: "/annotations/-",
          value: {
            id: "a.01JAX9K3Q7P2AAAABBBBCCCCDD",
            target: { kind: "element", id: "e.a" },
            type: "risk",
            severity: "medium",
            title: "新批注",
            status: "open",
            author: "human:lead",
            created: "2026-12-08T00:00:00+08:00",
          },
        },
      ]),
    ).toEqual([]);
  });
});
