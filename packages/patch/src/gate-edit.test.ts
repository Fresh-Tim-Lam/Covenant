/**
 * gate 的完整编辑器扩展 op 正反例（task-54）：
 *   props / add frames / frame members / label 字段。
 *
 * 既有 gate-atoms.test.ts（A 批）与 patch.test.ts（冻结 612 行）之外的新文件；
 * 跨对象规则经 gate-pipeline 复用 validateL2/L3 差集镜像（本文件断言镜像码）。
 *
 * 依据：docs/design/frontend-architecture-v1.md §4.2/§8.3。
 */
import { describe, expect, it } from "vitest";
import { parseDocument } from "@covenant/core";
import { checkDocument } from "@covenant/validate";
import { gatePatch, parseActor } from "./index";
import type { Patch, PatchOp } from "./index";

const DOC = `covenant: "0.1"
id: t/edit-gate
profile: c4-container@1
meta:
  title: 编辑器前置门禁
  purpose: task-54 正反例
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
  - id: e.db
    kind: datastore
    name: DB
    summary: 数据库
    tech: pg
    props: { storage_kind: rdbms }
relations:
  - id: r.ab
    kind: calls
    from: e.a
    to: e.b
    summary: A 调用 B
frames:
  - id: f.outer
    kind: system-boundary
    name: 外边界
    members: [e.a, e.b]
  - id: f.lane
    kind: swimlane
    name: 泳道
    members: [e.a, e.b]
    axis: vertical
    order: [e.a, e.b]
labels:
  - id: l.a
    text: A 标签
    attach: { kind: element, id: e.a }
    anchor: inside-top
  - id: l.p
    text: P0
    attach: null
    x: 10
    y: 20
`;

const human = parseActor("human:lead")!;

function doc() {
  const parsed = parseDocument(DOC, "t.cvn.yaml");
  if (!parsed.doc) throw new Error(`fixture 不合法：${JSON.stringify(parsed.findings)}`);
  return parsed.doc;
}

const patch = (ops: PatchOp[]): Patch => ({
  covenant: "0.1",
  doc: "t/edit-gate",
  base_rev: 1,
  intent: "编辑器扩展补丁",
  ops,
});

const findings = (ops: PatchOp[]) => gatePatch(doc(), patch(ops), { actor: human });
const codes = (ops: PatchOp[]) => findings(ops).map((f) => f.code);
const set = (path: string, value: unknown): PatchOp => ({ op: "replace", path, value });

const frame = (extra: Record<string, unknown> = {}): Record<string, unknown> => ({
  id: "f.new",
  kind: "region",
  name: "新区域",
  members: ["e.a"],
  ...extra,
});

describe("fixture 基线（保证正例可信）", () => {
  it("基线文档零 error；空补丁报 gate/empty", () => {
    expect(checkDocument(doc(), "t.cvn.yaml").filter((f) => f.severity === "error")).toEqual([]);
    expect(codes([])).toContain("gate/empty");
  });
});

describe("① element props（replace /elements/<id>/props/<key>）", () => {
  it("合法：改已有 prop / 新增 prop → 放行", () => {
    expect(codes([set("/elements/e.db/props/storage_kind", "kv")])).toEqual([]);
    expect(codes([set("/elements/e.a/props/owner", "team-a")])).toEqual([]);
  });

  it("元素不存在 → gate/element-exists", () => {
    expect(codes([set("/elements/e.none/props/k", 1)])).toContain("gate/element-exists");
  });

  it("key 为空 → gate/props-key；缺 value → gate/props-value", () => {
    expect(codes([set("/elements/e.a/props/", 1)])).toContain("gate/props-key");
    const noValue = { op: "replace", path: "/elements/e.a/props/k" } as PatchOp;
    expect(codes([noValue])).toContain("gate/props-value");
  });

  it("propEnums 由 validateL3 差集镜像：datastore.storage_kind 非法 → gate/profile-prop-enum", () => {
    expect(codes([set("/elements/e.db/props/storage_kind", "sqlite")])).toContain(
      "gate/profile-prop-enum",
    );
  });
});

describe("② add frames（add /frames/-）", () => {
  it("合法：最少字段 + 全字段（axis/order/parent/overlap）→ 放行", () => {
    expect(findings([{ op: "add", path: "/frames/-", value: frame() }])).toEqual([]);
    expect(
      findings([
        {
          op: "add",
          path: "/frames/-",
          value: frame({
            id: "f.zone",
            kind: "swimlane",
            members: ["e.a", "e.b"],
            axis: "horizontal",
            order: ["e.b", "e.a"],
            parent: "f.outer",
            overlap: ["f.lane"],
          }),
        },
      ]),
    ).toEqual([]);
  });

  it("id/kind/name 形状非法 → gate/frame-id / frame-kind / frame-name", () => {
    expect(codes([{ op: "add", path: "/frames/-", value: frame({ id: "bad" }) }])).toContain(
      "gate/frame-id",
    );
    expect(codes([{ op: "add", path: "/frames/-", value: frame({ kind: "diagonal" }) }])).toContain(
      "gate/frame-kind",
    );
    expect(codes([{ op: "add", path: "/frames/-", value: frame({ name: " " }) }])).toContain(
      "gate/frame-name",
    );
  });

  it("members 非 e.* 元素 id 数组 → gate/frame-members", () => {
    expect(codes([{ op: "add", path: "/frames/-", value: frame({ members: ["r.ab"] }) }])).toContain(
      "gate/frame-members",
    );
    expect(codes([{ op: "add", path: "/frames/-", value: frame({ members: "e.a" }) }])).toContain(
      "gate/frame-members",
    );
  });

  it("成员悬空 → gate/dangling-ref；frame id 重复 → gate/duplicate-id", () => {
    expect(codes([{ op: "add", path: "/frames/-", value: frame({ members: ["e.none"] }) }])).toContain(
      "gate/dangling-ref",
    );
    expect(codes([{ op: "add", path: "/frames/-", value: frame({ id: "f.outer" }) }])).toContain(
      "gate/duplicate-id",
    );
  });

  it("order 无 axis → gate/frame-order-axis；parent 自环 → gate/frame-parent-cycle；parent 悬空 → gate/dangling-ref", () => {
    expect(
      codes([{ op: "add", path: "/frames/-", value: frame({ members: ["e.a"], order: ["e.a"] }) }]),
    ).toContain("gate/frame-order-axis");
    expect(
      codes([{ op: "add", path: "/frames/-", value: frame({ id: "f.self", parent: "f.self" }) }]),
    ).toContain("gate/frame-parent-cycle");
    expect(
      codes([{ op: "add", path: "/frames/-", value: frame({ parent: "f.none" }) }]),
    ).toContain("gate/dangling-ref");
  });
});

describe("③ frame members（replace /frames/<id>/members）", () => {
  it("合法增删成员 → 放行", () => {
    expect(codes([set("/frames/f.outer/members", ["e.b"])])).toEqual([]);
    expect(codes([set("/frames/f.outer/members", ["e.a", "e.b"])])).toEqual([]);
  });

  it("frame 不存在 → gate/frame-exists；成员非 e.* / 非数组 → gate/frame-members", () => {
    expect(codes([set("/frames/f.none/members", ["e.a"])])).toContain("gate/frame-exists");
    expect(codes([set("/frames/f.outer/members", ["r.ab"])])).toContain("gate/frame-members");
    expect(codes([set("/frames/f.outer/members", "e.a")])).toContain("gate/frame-members");
  });

  it("成员悬空 → gate/dangling-ref；移除成员但仍留在 order → gate/frame-order-members", () => {
    expect(codes([set("/frames/f.outer/members", ["e.none"])])).toContain("gate/dangling-ref");
    expect(codes([set("/frames/f.lane/members", ["e.b"])])).toContain("gate/frame-order-members");
  });
});

describe("④ label 字段（replace /labels/<id>/{text,attach,anchor,offset,x,y}）", () => {
  it("合法：text / 独立标签 x / 附着标签 offset / 多 op 改 attach+anchor → 放行", () => {
    expect(codes([set("/labels/l.a/text", "改后的标签")])).toEqual([]);
    expect(codes([set("/labels/l.p/x", 320)])).toEqual([]);
    expect(codes([set("/labels/l.a/offset", { dx: 4, dy: -2 })])).toEqual([]);
    expect(
      findings([
        set("/labels/l.a/attach", { kind: "relation", id: "r.ab" }),
        set("/labels/l.a/anchor", "mid"),
      ]),
    ).toEqual([]);
  });

  it("label 不存在 → gate/label-exists；缺 value → gate/label-value", () => {
    expect(codes([set("/labels/l.none/text", "x")])).toContain("gate/label-exists");
    const noValue = { op: "replace", path: "/labels/l.a/text" } as PatchOp;
    expect(codes([noValue])).toContain("gate/label-value");
  });

  it("text 空 / attach 非法 → gate/label-text / gate/label-attach", () => {
    expect(codes([set("/labels/l.a/text", " ")])).toContain("gate/label-text");
    expect(codes([set("/labels/l.a/attach", { kind: "view", id: "v.main" })])).toContain(
      "gate/label-attach",
    );
  });

  it("attach 悬空 → gate/dangling-ref；anchor 与 attach.kind 不匹配 → gate/label-anchor-invalid", () => {
    expect(codes([set("/labels/l.a/attach", { kind: "frame", id: "f.none" })])).toContain(
      "gate/dangling-ref",
    );
    expect(codes([set("/labels/l.a/anchor", "mid")])).toContain("gate/label-anchor-invalid");
  });

  it("交叉规则（复用 validate）：附着标签设 x → gate/label-position；独立标签设 offset → gate/label-offset", () => {
    expect(codes([set("/labels/l.a/x", 5)])).toContain("gate/label-position");
    expect(codes([set("/labels/l.p/offset", { dx: 1, dy: 1 })])).toContain("gate/label-offset");
    // attach 改 null 但缺 x/y、且残留 anchor → 两条交叉规则同时命中
    const fs = codes([set("/labels/l.a/attach", null)]);
    expect(fs).toContain("gate/label-position");
    expect(fs).toContain("gate/label-anchor-invalid");
  });
});

describe("跨 op / 兼容", () => {
  it("同补丁内先建元素、再建 frame 引用它 → 放行（上下文 op 进 working doc）", () => {
    expect(
      findings([
        { op: "add", path: "/elements/-", value: { id: "e.new", kind: "container", name: "N", summary: "n", tech: "ts" } },
        { op: "add", path: "/frames/-", value: frame({ id: "f.new2", members: ["e.new"] }) },
      ]),
    ).toEqual([]);
  });

  it("同补丁内先建 frame、再加 label 附着它 → 放行", () => {
    expect(
      findings([
        { op: "add", path: "/frames/-", value: frame({ id: "f.target" }) },
        {
          op: "add",
          path: "/labels/-",
          value: { id: "l.f", text: "区域", attach: { kind: "frame", id: "f.target" }, anchor: "title-bar" },
        },
      ]),
    ).toEqual([]);
  });

  it("未支持路径仍 gate/op（views add）；元素 kind set 已支持", () => {
    expect(codes([{ op: "add", path: "/views/-", value: { id: "v.x", views: [] } }])).toContain("gate/op");
    expect(codes([set("/elements/e.a/kind", "datastore")])).not.toContain("gate/op");
  });
});
