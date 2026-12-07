import { describe, expect, it } from "vitest";
import type { AnnotationDef, CovenantDoc } from "@covenant/core";
import { computeAlignment } from "./alignment";

function doc(partial: Partial<CovenantDoc>): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/mini",
    profile: "c4-container@1",
    meta: { title: "t", purpose: "p", non_goals: [] },
    ...partial,
  };
}

function ann(partial: Partial<AnnotationDef>): AnnotationDef {
  return {
    id: "a.01JAY0000000000000000",
    target: { kind: "element", id: "e.a" },
    type: "risk",
    severity: "low",
    title: "t",
    status: "open",
    author: "human:me",
    created: "2026-12-07T00:00:00Z",
    ...partial,
  };
}

const EVIDENCE = [{ kind: "code" as const, path: "src/a.ts" }];

describe("alignment：基础分类", () => {
  it("implemented + evidence → aligned", () => {
    const r = computeAlignment([
      doc({ elements: [{ id: "e.a", kind: "container", name: "A", summary: "s", tech: "t", evidence: EVIDENCE }] }),
    ]);
    expect(r.items[0]!.alignment).toBe("aligned");
    expect(r.counts.aligned).toBe(1);
  });

  it("无 evidence 且无 code link → unknown（缺实现证据）", () => {
    const r = computeAlignment([
      doc({ elements: [{ id: "e.a", kind: "container", name: "A", summary: "s", tech: "t" }] }),
    ]);
    expect(r.items[0]!.alignment).toBe("unknown");
    expect(r.items[0]!.reasons).toContain("missing implementation evidence");
  });

  it("links.kind=code 也算实现证据", () => {
    const r = computeAlignment([
      doc({
        elements: [
          { id: "e.a", kind: "container", name: "A", summary: "s", tech: "t", links: [{ kind: "code", ref: "src/a.ts" }] },
        ],
      }),
    ]);
    expect(r.items[0]!.alignment).toBe("aligned");
    expect(r.items[0]!.implementation_refs).toContain("src/a.ts");
  });

  it("planned / not_connected / unknown 按 impl_status", () => {
    const r = computeAlignment([
      doc({
        elements: [
          { id: "e.p", kind: "container", name: "P", summary: "s", tech: "t", impl_status: "planned" },
          { id: "e.n", kind: "container", name: "N", summary: "s", tech: "t", impl_status: "not_connected" },
          { id: "e.u", kind: "container", name: "U", summary: "s", tech: "t", impl_status: "unknown" },
        ],
      }),
    ]);
    const byId = Object.fromEntries(r.items.map((i) => [i.id, i.alignment]));
    expect(byId["e.p"]).toBe("planned");
    expect(byId["e.n"]).toBe("not_connected");
    expect(byId["e.u"]).toBe("unknown");
  });
});

describe("alignment：drift（批注优先于实现状态）", () => {
  it("open conflict 批注 → drifted（即使有证据）", () => {
    const r = computeAlignment([
      doc({
        elements: [{ id: "e.a", kind: "container", name: "A", summary: "s", tech: "t", evidence: EVIDENCE }],
        annotations: [ann({ type: "conflict", title: "设计与实现冲突" })],
      }),
    ]);
    expect(r.items[0]!.alignment).toBe("drifted");
    expect(r.items[0]!.reasons.some((x) => x.includes("open annotation"))).toBe(true);
  });

  it("open defect / decision 也计 drift；resolved 不计", () => {
    const r = computeAlignment([
      doc({
        elements: [{ id: "e.a", kind: "container", name: "A", summary: "s", tech: "t", evidence: EVIDENCE }],
        annotations: [ann({ type: "defect" }), ann({ id: "a.01JAY0000000000000001", type: "decision" })],
      }),
    ]);
    expect(r.items[0]!.alignment).toBe("drifted");

    const resolved = computeAlignment([
      doc({
        elements: [{ id: "e.a", kind: "container", name: "A", summary: "s", tech: "t", evidence: EVIDENCE }],
        annotations: [ann({ type: "conflict", status: "resolved" })],
      }),
    ]);
    expect(resolved.items[0]!.alignment).toBe("aligned");
  });

  it("relation 缺省状态继承较弱端点", () => {
    const r = computeAlignment([
      doc({
        elements: [
          { id: "e.a", kind: "container", name: "A", summary: "s", tech: "t", impl_status: "implemented" },
          { id: "e.b", kind: "container", name: "B", summary: "s", tech: "t", impl_status: "planned" },
        ],
        relations: [{ id: "r.a-b", kind: "calls", from: "e.a", to: "e.b", summary: "s" }],
      }),
    ]);
    const rel = r.items.find((i) => i.id === "r.a-b")!;
    expect(rel.alignment).toBe("planned");
  });
});

describe("alignment：输出结构", () => {
  it("items 按 id 排序且 counts 合计等于条目数", () => {
    const r = computeAlignment([
      doc({
        elements: [
          { id: "e.z", kind: "container", name: "Z", summary: "s", tech: "t", evidence: EVIDENCE },
          { id: "e.a", kind: "container", name: "A", summary: "s", tech: "t", evidence: EVIDENCE },
        ],
        relations: [{ id: "r.m", kind: "calls", from: "e.a", to: "e.z", summary: "s", evidence: EVIDENCE }],
      }),
    ]);
    expect(r.items.map((i) => i.id)).toEqual(["e.a", "e.z", "r.m"]);
    expect(r.counts.aligned + r.counts.drifted + r.counts.planned + r.counts.not_connected + r.counts.unknown).toBe(3);
  });
});
