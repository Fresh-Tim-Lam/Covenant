import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { CovenantDoc } from "@covenant/core";
import { parseDocument } from "../parse";
import { migrateV01 } from "./index";
import { parseGraph, serializeGraph, validateGraphFast } from "./index";
import type { GraphDoc } from "./model";

const read = (name: string): string =>
  readFileSync(new URL(`./__fixtures__/${name}`, import.meta.url), "utf8");

const FIXTURES = [
  "multi-view.v01.cvn.yaml",
  "order-dfd.v01.cvn.yaml",
  "topology-junction.v01.cvn.yaml",
  "atom-swimlane.v01.cvn.yaml",
] as const;

const oldV01 = (text: string): CovenantDoc => parseDocument(text, "f").doc as CovenantDoc;
const codes = (doc: GraphDoc): string[] => validateGraphFast(doc, { file: "f", allowGeometryOverrides: true }).map((x) => x.code);
const errors = (doc: GraphDoc): unknown[] => validateGraphFast(doc, { file: "f", allowGeometryOverrides: true }).filter((x) => x.severity === "error");

describe("migrateV01：真实 v0.1 fixtures", () => {
  for (const name of FIXTURES) {
    it(`${name}：计数守恒 + 可回写 + 报告结构`, () => {
      const text = read(name);
      const src = oldV01(text);
      const { doc, report, findings } = migrateV01(text, { file: name });
      expect(findings).toEqual([]);
      expect(doc).toBeDefined();
      expect(report.from).toBe("0.1");
      expect(report.to).toBe("0.2");
      // 四原子计数守恒
      expect(doc!.graph.nodes).toHaveLength((src.elements ?? []).length);
      expect(doc!.graph.edges).toHaveLength((src.relations ?? []).length);
      expect(doc!.graph.containers).toHaveLength((src.frames ?? []).length);
      expect(doc!.graph.labels).toHaveLength((src.labels ?? []).length);
      expect(doc!.views ?? []).toHaveLength(Math.max(1, (src.views ?? []).length));
      // 旧 id 只进报告
      expect(Object.keys(report.remaps)).toHaveLength((src.elements ?? []).length + (src.relations ?? []).length + (src.frames ?? []).length);
      expect(JSON.stringify(doc)).not.toMatch(/"[erf]\.[a-z0-9-]+"/);
      expect(report.applied.length).toBeGreaterThanOrEqual(6);
      expect(report.lossless).toBe(report.skipped.length === 0 && report.comments.length === 0 && report.conflicts.length === 0);
      // 可回写：序列化 → 再解析 → 无 error
      const out = serializeGraph(doc!);
      const reparsed = parseGraph(out, name);
      expect(reparsed.doc).toBeDefined();
      expect(reparsed.findings.filter((f) => f.severity === "error")).toEqual([]);
      expect(errors(doc!)).toEqual([]);
      // 序列化幂等
      expect(serializeGraph(reparsed.doc!)).toBe(out);
      // 注释归档（有注释的 fixture）
      if (text.split(/\r?\n/).some((line) => /^\s*#/.test(line))) {
        expect(report.comments.length).toBeGreaterThan(0);
        for (const c of report.comments) {
          expect(c.file).toBe(name);
          expect(c.line).toBeGreaterThan(0);
          expect(typeof c.text).toBe("string");
        }
      }
    });
  }

  it("multi-view：两视图保留、无 pins → 网格回退 warning 且无 conflicts/overrides", () => {
    const { doc, report } = migrateV01(read("multi-view.v01.cvn.yaml"), { file: "multi-view" });
    expect(doc!.views).toHaveLength(2);
    expect(report.conflicts).toEqual([]);
    expect(doc!.views!.every((v) => v.geometryOverrides === undefined)).toBe(true);
    expect(report.warnings.map((w) => w.code)).toContain("migrate/layout-fallback");
  });

  it("topology：layout.pins 原样迁移为 node.at", () => {
    const { doc } = migrateV01(read("topology-junction.v01.cvn.yaml"), { file: "topology" });
    const a = doc!.graph.nodes.find((n) => n.id === "n.a")!;
    expect(a.at).toMatchObject({ x: 40, y: 40, w: 180, h: 80 });
  });

  it("order-dfd：frame→container、annotation 目标 kind 映射、选择器键映射", () => {
    const { doc, report } = migrateV01(read("order-dfd.v01.cvn.yaml"), { file: "order-dfd" });
    const c = doc!.graph.containers.find((x) => x.id === "c.trusted")!;
    expect(c.preset).toBe("region");
    expect(c.members).toContain("n.gateway");
    const ann = doc!.annotations![0]!;
    expect(ann.target.kind).toBe("container");
    expect((ann.target as { id: string }).id).toBe("c.trusted");
    expect(doc!.views![0]!.include?.nodeIds).toEqual(["n.*"]);
    expect(doc!.views![0]!.present?.notation).toBe("demarco");
    expect(report.comments.some((cm) => cm.text.includes("订单"))).toBe(true);
  });

  it("atom-swimlane：泳道 axis/order 迁移（order 内 id remap）", () => {
    const { doc } = migrateV01(read("atom-swimlane.v01.cvn.yaml"), { file: "swimlane" });
    const lane = doc!.graph.containers.find((x) => x.kind === "swimlane")!;
    expect(lane.layout?.axis).toBe("horizontal");
    expect(lane.layout?.order?.every((id) => id.startsWith("n."))).toBe(true);
  });
});

describe("migrateV01：多视图几何差异与报告", () => {
  const MULTI_PINS = `covenant: "0.1"
id: t/multi-pins
profile: mixed@1
meta: { title: t, purpose: p, non_goals: [] }
elements:
  - { id: e.a, kind: container, name: A, summary: a }
  - { id: e.b, kind: container, name: B, summary: b }
views:
  - id: v.one
    title: One
    layout:
      pins: { e.a: [0, 0], e.b: [0, 100] }
  - id: v.two
    title: Two
    layout:
      pins: { e.a: [10, 20], e.b: [0, 100] }
`;

  it("逐视图 pins 差异 → geometryOverrides + conflicts + pin-missing warning", () => {
    const { doc, report } = migrateV01(MULTI_PINS, { file: "multi-pins" });
    expect(report.conflicts.length).toBe(1);
    expect(report.conflicts[0]).toMatchObject({ view: "v.two", id: "n.a", kind: "node" });
    expect(doc!.views![1]!.geometryOverrides?.nodes?.["n.a"]).toEqual({ x: 10, y: 20 });
    expect(doc!.views![0]!.geometryOverrides).toBeUndefined();
    expect(report.warnings.map((w) => w.code)).toContain("migrate/pin-missing");
    expect(report.lossless).toBe(false);
  });

  it("bezier 路由降级为 straight 并记 warning", () => {
    const text = `covenant: "0.1"
id: t/bezier
profile: mixed@1
meta: { title: t, purpose: p, non_goals: [] }
elements:
  - { id: e.a, kind: container, name: A, summary: a }
  - { id: e.b, kind: container, name: B, summary: b }
relations:
  - { id: r.ab, kind: calls, from: e.a, to: e.b, summary: s, routing: bezier }
`;
    const { doc, report } = migrateV01(text, { file: "bezier" });
    expect(report.warnings.map((w) => w.code)).toContain("migrate/routing");
    expect(doc!.graph.edges[0]!.route).toBeUndefined();
  });

  it("id remap 记录在 report.remaps（文档内无旧 id）", () => {
    const { doc, report } = migrateV01(read("order-dfd.v01.cvn.yaml"), { file: "order-dfd" });
    expect(report.remaps["e.merchant"]).toBe("n.merchant");
    expect(report.remaps["r.merchant-gw"]).toBe("ed.merchant-gw");
    expect(report.remaps["f.trusted"]).toBe("c.trusted");
    expect(doc!.graph.nodes[0]!.id.startsWith("n.")).toBe(true);
  });
});
