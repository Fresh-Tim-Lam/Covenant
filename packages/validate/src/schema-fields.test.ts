/**
 * A 批 schema 变更（原子模型 v0）正反例测试。
 * 依据 docs/audits/declaration/schema-change-draft.md §1/§2（task-33）。
 * 既有 validate.test.ts 已冻结行数（棘轮），新用例放本文件。
 */
import { describe, expect, it } from "vitest";
import type { CovenantDoc, FrameDef, LabelDef, RelationDef } from "@covenant/core";
import { checkDocument } from "./index";

function baseDoc(): CovenantDoc {
  return {
    covenant: "0.1",
    id: "test/atom-batch-a",
    profile: "c4-container@1",
    meta: { title: "原子 A 批", purpose: "schema 变更正反例", non_goals: [] },
    elements: [
      { id: "e.a", kind: "container", name: "A", summary: "服务 A", tech: "TS" },
      { id: "e.b", kind: "container", name: "B", summary: "服务 B", tech: "TS" },
    ],
    relations: [{ id: "r.a-b", kind: "calls", from: "e.a", to: "e.b", summary: "调用" }],
    views: [{ id: "v.main", title: "主视图" }],
  };
}

function withDoc(mutate: (d: CovenantDoc) => void): CovenantDoc {
  const d = baseDoc();
  mutate(d);
  return d;
}

const findings = (d: CovenantDoc) => checkDocument(d, "t.cvn.yaml");
const codes = (d: CovenantDoc): string[] => findings(d).map((f) => f.code);

function frame(id: string, extra: Partial<FrameDef> = {}): FrameDef {
  return { id, kind: "system-boundary", name: id, members: ["e.a"], ...extra };
}

const rel = (d: CovenantDoc): RelationDef => d.relations![0]!;

describe("A 批 1：relation.representation", () => {
  it("contact 合法（element↔element）无 error", () => {
    const d = withDoc((x) => {
      rel(x).representation = "contact";
    });
    expect(findings(d).filter((f) => f.severity === "error")).toEqual([]);
  });

  it("缺省 = line，旧文档零 finding", () => {
    expect(codes(baseDoc())).toEqual([]);
  });

  it("非法枚举 → schema/enum", () => {
    const d = withDoc((x) => {
      (rel(x) as { representation?: string }).representation = "wire";
    });
    expect(codes(d)).toContain("schema/enum");
  });

  it("contact + waypoints → relation/contact-routing（warning）", () => {
    const d = withDoc((x) => {
      rel(x).representation = "contact";
      rel(x).waypoints = [
        [0, 0],
        [1, 1],
      ];
    });
    const f = findings(d).find((x) => x.code === "relation/contact-routing");
    expect(f?.severity).toBe("warning");
  });

  it("contact + port 端点 → relation/contact-endpoint", () => {
    const d = withDoc((x) => {
      rel(x).representation = "contact";
      rel(x).from = "e.a:p1";
    });
    expect(codes(d)).toContain("relation/contact-endpoint");
  });

  it("contact + 非元素端点 → relation/contact-endpoint", () => {
    const d = withDoc((x) => {
      rel(x).representation = "contact";
      rel(x).to = "f.zone";
    });
    expect(codes(d)).toContain("relation/contact-endpoint");
  });
});

describe("A 批 2：relation.role", () => {
  it("合法开放 role（无 namespace roles 时跳过 L3 词表）", () => {
    const d = withDoc((x) => {
      rel(x).role = "attack";
    });
    expect(findings(d).filter((f) => f.severity === "error")).toEqual([]);
  });

  it("非法 pattern → schema/pattern", () => {
    const d = withDoc((x) => {
      rel(x).role = "by pass";
    });
    expect(codes(d)).toContain("schema/pattern");
  });
});

describe("A 批 3：labels[]", () => {
  const frameDoc = () =>
    withDoc((x) => {
      x.frames = [frame("f.zone")];
    });

  it("合法：元素/关系/区域附着 + 独立标签", () => {
    const d = frameDoc();
    d.labels = [
      { id: "l.e", text: "A", attach: { kind: "element", id: "e.a" }, anchor: "inside-top" },
      { id: "l.r", text: "调用", attach: { kind: "relation", id: "r.a-b" }, anchor: "mid" },
      { id: "l.f", text: "边界", attach: { kind: "frame", id: "f.zone" }, anchor: "title-bar" },
      { id: "l.p", text: "P0", attach: null, x: 320, y: 80 },
    ];
    expect(findings(d).filter((f) => f.severity === "error")).toEqual([]);
  });

  it("附着标签可带 offset", () => {
    const d = frameDoc();
    d.labels = [
      {
        id: "l.e",
        text: "A",
        attach: { kind: "element", id: "e.a" },
        anchor: "inside-top",
        offset: { dx: 4, dy: -2 },
      },
    ];
    expect(findings(d).filter((f) => f.severity === "error")).toEqual([]);
  });

  it("label id 重复 → kernel/duplicate-id（全局唯一）", () => {
    const d = frameDoc();
    d.labels = [
      { id: "l.dup", text: "1", attach: null, x: 1, y: 1 },
      { id: "l.dup", text: "2", attach: null, x: 2, y: 2 },
    ];
    expect(codes(d)).toContain("kernel/duplicate-id");
  });

  it("attach 悬空 → kernel/dangling-ref", () => {
    const d = frameDoc();
    d.labels = [
      { id: "l.x", text: "X", attach: { kind: "element", id: "e.missing" } },
      { id: "l.y", text: "Y", attach: { kind: "frame", id: "f.none" } },
    ];
    const dangling = findings(d).filter(
      (f) => f.code === "kernel/dangling-ref" && f.elementId?.startsWith("l."),
    );
    expect(dangling.length).toBe(2);
  });

  it("anchor 与 attach.kind 不匹配 → label/anchor-invalid", () => {
    const d = frameDoc();
    d.labels = [
      { id: "l.e", text: "A", attach: { kind: "element", id: "e.a" }, anchor: "mid" },
    ];
    expect(codes(d)).toContain("label/anchor-invalid");
  });

  it("attach=null 缺 x/y → label/position", () => {
    const d = frameDoc();
    d.labels = [{ id: "l.p", text: "P0", attach: null, x: 1 }];
    expect(codes(d)).toContain("label/position");
  });

  it("附着标签带 x/y → label/position", () => {
    const d = frameDoc();
    d.labels = [
      { id: "l.e", text: "A", attach: { kind: "element", id: "e.a" }, x: 1, y: 2 },
    ];
    expect(codes(d)).toContain("label/position");
  });

  it("独立标签带 offset 或 anchor → label/offset / label/anchor-invalid", () => {
    const d = frameDoc();
    d.labels = [
      { id: "l.o", text: "O", attach: null, x: 1, y: 2, offset: { dx: 1, dy: 1 } },
      { id: "l.a", text: "A", attach: null, x: 3, y: 4, anchor: "inside-top" },
    ];
    expect(codes(d)).toContain("label/offset");
    expect(codes(d)).toContain("label/anchor-invalid");
  });

  it("schema：label id/attach/text 结构非法 → schema/*", () => {
    const d = frameDoc();
    d.labels = [
      { id: "bad-id", text: "x", attach: null, x: 1, y: 1 } as LabelDef,
      { id: "l.a", text: "", attach: null, x: 1, y: 1 },
      { id: "l.b", text: "x", attach: { kind: "view", id: "v.main" } as never },
    ];
    const got = codes(d);
    expect(got).toContain("schema/pattern");
    expect(got).toContain("schema/minLength");
    expect(got).toContain("schema/oneOf");
  });
});

describe("A 批 6：frame.parent", () => {
  it("合法嵌套：子 frame 指向父 frame", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.outer"), frame("f.inner", { kind: "deployment-zone", parent: "f.outer" })];
    });
    expect(findings(d).filter((f) => f.severity === "error")).toEqual([]);
  });

  it("parent 悬空 → kernel/dangling-ref", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.a", { parent: "f.none" })];
    });
    expect(codes(d)).toContain("kernel/dangling-ref");
  });

  it("自环 → frame/parent-cycle", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.a", { parent: "f.a" })];
    });
    expect(codes(d)).toContain("frame/parent-cycle");
  });

  it("二元环 → frame/parent-cycle", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.a", { parent: "f.b" }), frame("f.b", { parent: "f.a" })];
    });
    expect(codes(d)).toContain("frame/parent-cycle");
  });
});

describe("A 批 7：frame.overlap", () => {
  it("合法 overlap 引用", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.a", { overlap: ["f.b"] }), frame("f.b")];
    });
    expect(findings(d).filter((f) => f.severity === "error")).toEqual([]);
  });

  it("自引用 → frame/overlap-self", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.a", { overlap: ["f.a"] })];
    });
    expect(codes(d)).toContain("frame/overlap-self");
  });

  it("悬空引用 → kernel/dangling-ref", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.a", { overlap: ["f.none"] })];
    });
    expect(codes(d)).toContain("kernel/dangling-ref");
  });

  it("重复引用 → schema/uniqueItems", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.a", { overlap: ["f.b", "f.b"] }), frame("f.b")];
    });
    expect(codes(d)).toContain("schema/uniqueItems");
  });
});

describe("A 批 8/9：frame.axis / frame.order", () => {
  const lane = (extra: Partial<FrameDef> = {}) =>
    frame("f.lane", { kind: "swimlane", members: ["e.a", "e.b"], ...extra });

  it("合法泳道 axis + order", () => {
    const d = withDoc((x) => {
      x.frames = [lane({ axis: "vertical", order: ["e.a", "e.b"] })];
    });
    expect(findings(d).filter((f) => f.severity === "error")).toEqual([]);
  });

  it("axis 非法枚举 → schema/enum", () => {
    const d = withDoc((x) => {
      x.frames = [lane({ axis: "diagonal" as never })];
    });
    expect(codes(d)).toContain("schema/enum");
  });

  it("非 swimlane 使用 axis → frame/axis-kind（warning）", () => {
    const d = withDoc((x) => {
      x.frames = [frame("f.zone", { axis: "vertical" })];
    });
    const f = findings(d).find((x) => x.code === "frame/axis-kind");
    expect(f?.severity).toBe("warning");
  });

  it("order 含非成员 → frame/order-members", () => {
    const d = withDoc((x) => {
      x.frames = [lane({ axis: "vertical", order: ["e.a", "e.missing"] })];
    });
    expect(codes(d)).toContain("frame/order-members");
  });

  it("order 重复成员 → frame/order-duplicate", () => {
    const d = withDoc((x) => {
      x.frames = [lane({ axis: "vertical", order: ["e.a", "e.a"] })];
    });
    expect(codes(d)).toContain("frame/order-duplicate");
  });

  it("order 未声明 axis → frame/order-axis", () => {
    const d = withDoc((x) => {
      x.frames = [lane({ order: ["e.a"] })];
    });
    expect(codes(d)).toContain("frame/order-axis");
  });
});

describe("A 批兼容性", () => {
  it("无新字段的旧文档：零 finding（不与既有规则冲突）", () => {
    expect(findings(baseDoc())).toEqual([]);
  });

  it("labels: [] 与省略等价", () => {
    const d = withDoc((x) => {
      x.labels = [];
      x.frames = [frame("f.a")];
    });
    expect(findings(d).filter((f) => f.severity === "error")).toEqual([]);
  });
});
