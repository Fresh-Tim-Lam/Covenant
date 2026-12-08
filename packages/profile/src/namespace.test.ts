/**
 * namespace loader 测试（B 批起步 / task-38）。
 * 覆盖：schema 文件形状、六段正反例、未知段、merge 冲突、别名/全限定解析、L0 口径。
 */
import { describe, expect, it } from "vitest";
import { findRepoRoot, readTextFile } from "@covenant/core";
import {
  contactSemantics,
  lookupKind,
  mergeNamespaces,
  parseNamespace,
  resolveAlias,
  type NamespaceDef,
} from "./namespace";

const ORDER_TEAM = `namespace: order-team@1
version: 1.2.3
extends: kernel@1
title: 订单团队
elements:
  - { kind: service, shape: rounded-box }
  - { kind: story, shape: stadium }
relations:
  - kind: calls
    line: solid
    arrow: target
    roles: [request, command]
    from: [service]
    to: [service]
requiredProps:
  service: [tech]
  story: [story_points]
propEnums:
  story: { story_points: ["1", "2", "3"] }
contact:
  adjacent: 同层模块
  overlap: 共享职责
projection:
  intent: [summary, props.story_points]
  impl: [impl_status, evidence]
  level: { service: L2 }
diagramRelations:
  - { kind: expand, symmetric: false, description: B 是 A 的展开 }
  - { kind: complement, symmetric: true, description: 互补 }
`;

const MINIMAL = `namespace: mini@1
elements:
  - { kind: service }
`;

const codes = (findings: { code: string }[]): string[] => findings.map((f) => f.code);

function decl(ns: string, extra: Partial<NamespaceDef> = {}): NamespaceDef {
  return {
    namespace: ns,
    elements: [],
    relations: [],
    requiredProps: {},
    propEnums: {},
    ...extra,
  };
}

describe("schema/namespace.schema.json", () => {
  it("是合法 JSON Schema（draft 2020-12），六段字段齐、严格模式", () => {
    const schema = JSON.parse(
      readTextFile(`${findRepoRoot()}/schema/namespace.schema.json`),
    ) as {
      $schema: string;
      required: string[];
      additionalProperties: boolean;
      properties: Record<string, unknown>;
    };
    expect(schema.$schema).toContain("2020-12");
    expect(schema.required).toEqual(["namespace", "elements"]);
    expect(schema.additionalProperties).toBe(false);
    for (const segment of [
      "elements",
      "relations",
      "requiredProps",
      "propEnums",
      "contact",
      "projection",
      "diagramRelations",
    ]) {
      expect(schema.properties, segment).toHaveProperty(segment);
    }
  });
});

describe("parseNamespace：六段正例", () => {
  it("完整声明无 finding，六段归一化正确", () => {
    const { namespace, findings } = parseNamespace(ORDER_TEAM, "conventions/order-team.namespace.yaml");
    expect(findings).toEqual([]);
    expect(namespace).toBeDefined();
    expect(namespace!.namespace).toBe("order-team@1");
    expect(namespace!.version).toBe("1.2.3");
    expect(namespace!.extends).toBe("kernel@1");
    expect(namespace!.elements).toEqual([
      { kind: "service", shape: "rounded-box" },
      { kind: "story", shape: "stadium" },
    ]);
    expect(namespace!.relations[0]).toEqual({
      kind: "calls",
      line: "solid",
      arrow: "target",
      roles: ["request", "command"],
      from: ["service"],
      to: ["service"],
    });
    expect(namespace!.requiredProps).toEqual({ service: ["tech"], story: ["story_points"] });
    expect(namespace!.propEnums.story!.story_points).toEqual(["1", "2", "3"]);
    expect(namespace!.contact).toEqual({ adjacent: "同层模块", overlap: "共享职责" });
    expect(namespace!.projection).toEqual({
      intent: ["summary", "props.story_points"],
      impl: ["impl_status", "evidence"],
      level: { service: "L2" },
    });
    expect(namespace!.diagramRelations).toEqual([
      { kind: "expand", symmetric: false, description: "B 是 A 的展开" },
      { kind: "complement", symmetric: true, description: "互补" },
    ]);
  });

  it("最小声明（仅 namespace+elements）合法，可选段缺省", () => {
    const { namespace, findings } = parseNamespace(MINIMAL);
    expect(findings).toEqual([]);
    expect(namespace!.relations).toEqual([]);
    expect(namespace!.contact).toBeUndefined();
    expect(namespace!.projection).toBeUndefined();
  });

  it("x-* 自定义段忽略（未知段不报错）", () => {
    const { namespace, findings } = parseNamespace(`${MINIMAL}x-team: acme\n`);
    expect(findings).toEqual([]);
    expect(namespace).toBeDefined();
  });

  it("L0 口径：YAML 锚点 → parse/anchor（不返回声明）", () => {
    const { namespace, findings } = parseNamespace("namespace: &a mini@1\nelements: []\n");
    expect(namespace).toBeUndefined();
    expect(codes(findings)).toContain("parse/anchor");
  });
});

describe("parseNamespace：反例（ns/*）", () => {
  it("文件级：namespace ref / 未知字段 / version / extends / title", () => {
    expect(codes(parseNamespace("elements: []\n").findings)).toContain("ns/namespace-ref");
    expect(
      codes(parseNamespace(`${MINIMAL}bogus: 1\n`).findings),
    ).toContain("ns/unknown-field");
    expect(
      codes(parseNamespace(`${MINIMAL}version: "1.2"\n`).findings),
    ).toContain("ns/version");
    expect(
      codes(parseNamespace(`${MINIMAL}extends: kernel\n`).findings),
    ).toContain("ns/extends-ref");
  });

  it("elements 段：缺失/空/kind 非法/重复/shape 非法", () => {
    expect(codes(parseNamespace("namespace: a@1\n").findings)).toContain("ns/elements");
    expect(codes(parseNamespace("namespace: a@1\nelements: []\n").findings)).toContain("ns/elements");
    expect(
      codes(parseNamespace("namespace: a@1\nelements:\n  - { kind: Bad_Kind }\n").findings),
    ).toContain("ns/element-kind");
    expect(
      codes(
        parseNamespace("namespace: a@1\nelements:\n  - { kind: a }\n  - { kind: a }\n").findings,
      ),
    ).toContain("ns/duplicate-kind");
    expect(
      codes(parseNamespace("namespace: a@1\nelements:\n  - { kind: a, shape: ellipse }\n").findings),
    ).toContain("ns/unknown-shape");
  });

  it("relations 段：kind 重复/line/arrow/roles/端点悬空", () => {
    const bad = `namespace: a@1
elements:
  - { kind: service }
relations:
  - { kind: calls, line: wavy, arrow: weird, roles: [Bad Role], from: [nope] }
  - { kind: calls }
`;
    const got = codes(parseNamespace(bad).findings);
    expect(got).toContain("ns/unknown-line");
    expect(got).toContain("ns/unknown-arrow");
    expect(got).toContain("ns/role");
    expect(got).toContain("ns/relation-endpoint");
    expect(got).toContain("ns/duplicate-relation-kind");
  });

  it("requiredProps/propEnums：未声明 kind / 形态非法", () => {
    const bad = `namespace: a@1
elements:
  - { kind: service }
requiredProps:
  ghost: [tech]
  service: ["Bad Prop"]
propEnums:
  ghost: { x: [a] }
  service: { empty: [] }
`;
    const got = codes(parseNamespace(bad).findings);
    expect(got).toContain("ns/required-unknown-kind");
    expect(got).toContain("ns/required-prop");
    expect(got).toContain("ns/prop-enum-kind");
    expect(got).toContain("ns/prop-enum");
  });

  it("contact：未知键 / 空语义文本", () => {
    const got = codes(
      parseNamespace(`${MINIMAL}contact:\n  nearby: 邻近\n  overlap: ""\n`).findings,
    );
    expect(got.filter((c) => c === "ns/unknown-contact").length).toBe(2);
  });

  it("projection：非法字段 / intent-impl 重叠 / 非法层级", () => {
    const bad = `namespace: a@1
elements:
  - { kind: service }
projection:
  intent: [nope]
  impl: [summary]
  level: { service: L9, ghost: L1 }
`;
    const got = codes(parseNamespace(bad).findings);
    expect(got).toContain("ns/projection-unknown-field");
    expect(got).toContain("ns/projection-level");
  });

  it("projection intent/impl 重叠 → ns/projection-conflict", () => {
    const bad = `${MINIMAL}projection:\n  intent: [summary]\n  impl: [summary]\n`;
    expect(codes(parseNamespace(bad).findings)).toContain("ns/projection-conflict");
  });

  it("diagramRelations：重复 kind / 非法 symmetric", () => {
    const bad = `${MINIMAL}diagramRelations:
  - { kind: expand, symmetric: "no" }
  - { kind: expand, symmetric: true }
`;
    const got = codes(parseNamespace(bad).findings);
    expect(got).toContain("ns/diagram-relation");
    expect(got).toContain("ns/duplicate-diagram-relation");
  });
});

describe("mergeNamespaces / lookupKind / resolveAlias", () => {
  const a = decl("order-team@1", {
    elements: [{ kind: "service", shape: "rounded-box" }],
    relations: [{ kind: "calls" }],
    requiredProps: { service: ["tech"] },
  });
  const b = decl("c4-context@1", {
    elements: [{ kind: "person", shape: "person" }],
    relations: [{ kind: "uses" }],
    contact: { adjacent: "同层" },
  });

  it("合并两个不冲突 namespace：refs 顺序、全限定键、裸名唯一", () => {
    const { namespace, findings } = mergeNamespaces([a, b]);
    expect(findings).toEqual([]);
    expect(namespace!.refs).toEqual(["order-team@1", "c4-context@1"]);
    expect(Object.keys(namespace!.elements).sort()).toEqual([
      "c4-context@1::person",
      "order-team@1::service",
    ]);
    expect(lookupKind(namespace!, "service")?.namespace).toBe("order-team@1");
    expect(lookupKind(namespace!, "c4-context@1::person")?.namespace).toBe("c4-context@1");
    expect(lookupKind(namespace!, "calls")?.relation?.kind).toBe("calls");
    expect(lookupKind(namespace!, "ghost")).toBeNull();
  });

  it("同名 kind 跨 namespace → 裸名歧义 candidates（不自动合并）", () => {
    const c = decl("other@1", { elements: [{ kind: "service" }] });
    const { namespace, findings } = mergeNamespaces([a, c]);
    expect(codes(findings)).toContain("ns/kind-conflict");
    const hit = lookupKind(namespace!, "service");
    expect(hit?.candidates).toEqual(["order-team@1::service", "other@1::service"]);
    const resolved = lookupKind(namespace!, "service", { service: "other@1::service" });
    expect(resolved?.namespace).toBe("other@1");
  });

  it("别名解析：命中返回全限定名，未命中透传", () => {
    const aliases = { 订单: "order-team@1::service" };
    expect(resolveAlias(aliases, "订单")).toBe("order-team@1::service");
    expect(resolveAlias(aliases, "service")).toBe("service");
    const { namespace } = mergeNamespaces([a, b]);
    expect(lookupKind(namespace!, "订单", aliases)?.namespace).toBe("order-team@1");
  });

  it("propEnums / contact / diagramRelations 冲突 → ns/*-conflict", () => {
    const p1 = decl("x@1", { propEnums: { story: { points: ["1"] } } });
    const p2 = decl("y@1", { propEnums: { story: { points: ["2"] } } });
    expect(codes(mergeNamespaces([p1, p2]).findings)).toContain("ns/prop-conflict");
    const c1 = decl("x@1", { contact: { overlap: "共享" } });
    const c2 = decl("y@1", { contact: { overlap: "重叠" } });
    expect(codes(mergeNamespaces([c1, c2]).findings)).toContain("ns/contact-conflict");
    const d1 = decl("x@1", { diagramRelations: [{ kind: "expand" }] });
    const d2 = decl("y@1", { diagramRelations: [{ kind: "expand" }] });
    expect(codes(mergeNamespaces([d1, d2]).findings)).toContain("ns/diagram-relation-conflict");
  });

  it("projection 合并：intent/impl 并集，重叠报 conflict", () => {
    const p1 = decl("x@1", { projection: { intent: ["summary"], impl: ["impl_status"] } });
    const p2 = decl("y@1", { projection: { intent: ["props.points"], impl: ["evidence"] } });
    const merged = mergeNamespaces([p1, p2]);
    expect(merged.namespace!.projection!.intent).toEqual(["summary", "props.points"]);
    expect(merged.namespace!.projection!.impl).toEqual(["impl_status", "evidence"]);
    const p3 = decl("z@1", { projection: { intent: ["summary"], impl: ["summary"] } });
    expect(codes(mergeNamespaces([p1, p3]).findings)).toContain("ns/projection-conflict");
  });

  it("空输入 → ns/no-namespaces（不抛异常）", () => {
    const { namespace, findings } = mergeNamespaces([]);
    expect(namespace).toBeUndefined();
    expect(codes(findings)).toContain("ns/no-namespaces");
  });
});

describe("contactSemantics（contact 段只读辅助）", () => {
  it("单 namespace 声明 → contact 段副本", () => {
    const { namespace } = parseNamespace(ORDER_TEAM);
    expect(contactSemantics(namespace)).toEqual({
      adjacent: "同层模块",
      overlap: "共享职责",
    });
  });

  it("merged namespace → 合并后的 contact", () => {
    const { namespace } = mergeNamespaces([
      decl("a@1", { contact: { adjacent: "同层" } }),
      decl("b@1", { contact: { overlap: "共享" } }),
    ]);
    expect(contactSemantics(namespace)).toEqual({ adjacent: "同层", overlap: "共享" });
  });

  it("缺失输入 → 空对象（调用方无需判空分支）", () => {
    expect(contactSemantics(null)).toEqual({});
    expect(contactSemantics(undefined)).toEqual({});
    expect(contactSemantics(parseNamespace(MINIMAL).namespace)).toEqual({});
  });
});
