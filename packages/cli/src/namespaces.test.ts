/**
 * 项目 namespace 文件校验（task-39）单元测试。
 * 全部使用内联 tmp fixture（不污染 examples/）；目录结构按 namespace-identity.md §2。
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import type { CovenantDoc, Finding } from "@covenant/core";
import { checkProjectNamespaces } from "./namespaces";

const ORDER_NS = [
  "namespace: order-team@1",
  "title: 订单团队",
  "elements:",
  "  - kind: service",
  "    shape: rounded-box",
  "relations:",
  "  - kind: calls",
  "    from: [service]",
  "    to: [service]",
  "",
].join("\n");

const GRAPH_NS = [
  "namespace: order-project@1",
  "elements:",
  "  - kind: context",
  "diagramRelations:",
  "  - kind: expand",
  "",
].join("\n");

const manifestUseElement = 'covenant: "0.1"\nproject: demo\nuse:\n  element: [order-team@1]\n';

function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "covenant-ns-"));
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text, "utf8");
  }
  return root;
}

const codes = (findings: Finding[]): string[] => findings.map((f) => f.code);
const codeOf = (findings: Finding[], code: string): Finding | undefined =>
  findings.find((f) => f.code === code);
const doc = (profile: string): CovenantDoc => ({ profile } as unknown as CovenantDoc);
const nsPath = (name: string): string => join("conventions", name);

describe("checkProjectNamespaces：不加载场景（行为=现状）", () => {
  it("无 covenant.yaml：不发现文件、无 finding", () => {
    const root = project({ [nsPath("bad.namespace.yaml")]: "elements: []\n" });
    const r = checkProjectNamespaces(root);
    expect(r.files).toEqual([]);
    expect(r.findings).toEqual([]);
  });

  it("旧 profiles（无 use）：不加载 namespace，坏声明文件也不报错", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nprofiles: [c4-container@1]\n',
      [nsPath("bad.namespace.yaml")]: "elements: []\n",
    });
    const r = checkProjectNamespaces(root);
    expect(r.files).toEqual([]);
    expect(r.findings).toEqual([]);
  });
});

describe("checkProjectNamespaces：合法声明", () => {
  it("use.element + use.graph 命中声明文件：无 finding，files 列出两文件", () => {
    const root = project({
      "covenant.yaml":
        'covenant: "0.1"\nproject: demo\nuse:\n  element: [order-team@1]\n  graph: [order-project@1]\n',
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
      [nsPath("order-project.graph.yaml")]: GRAPH_NS,
    });
    const r = checkProjectNamespaces(root);
    expect(r.findings).toEqual([]);
    expect([...r.files].sort()).toEqual([nsPath("order-project.graph.yaml"), nsPath("order-team.namespace.yaml")].sort());
  });

  it("alias 可省略 major（order-team::service）并解析成功", () => {
    const root = project({
      "covenant.yaml": `${manifestUseElement}alias:\n  订单: order-team::service\n`,
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
    });
    const r = checkProjectNamespaces(root);
    expect(r.findings).toEqual([]);
  });
});

describe("checkProjectNamespaces：ns/* 错误", () => {
  it("坏 namespace 文件（缺 elements）报 ns/elements", () => {
    const root = project({
      "covenant.yaml": manifestUseElement,
      [nsPath("order-team.namespace.yaml")]: "namespace: order-team@1\n",
    });
    const r = checkProjectNamespaces(root);
    expect(codes(r.findings)).toContain("ns/elements");
    expect(r.files).toContain(nsPath("order-team.namespace.yaml"));
  });

  it("use.element 引用缺失报 ns/use-missing", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [ghost@1]\n',
    });
    expect(codes(checkProjectNamespaces(root).findings)).toContain("ns/use-missing");
  });

  it("use.graph 引用缺失报 ns/use-missing 且消息指明 graph", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  graph: [ghost@1]\n',
    });
    const f = codeOf(checkProjectNamespaces(root).findings, "ns/use-missing");
    expect(f?.message).toContain("use.graph");
  });

  it("major 不匹配报 ns/use-version", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [order-team@2]\n',
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
    });
    expect(codes(checkProjectNamespaces(root).findings)).toContain("ns/use-version");
  });

  it("alias 目标不存在报 ns/alias-unknown", () => {
    const root = project({
      "covenant.yaml": `${manifestUseElement}alias:\n  订单: ghost@1::service\n`,
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
    });
    expect(codes(checkProjectNamespaces(root).findings)).toContain("ns/alias-unknown");
  });

  it("同名 kind 由两个 namespace 声明报 ns/kind-conflict（裸名歧义，不自动合并）", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [a@1, b@1]\n',
      [nsPath("a.namespace.yaml")]: "namespace: a@1\nelements:\n  - kind: service\n",
      [nsPath("b.namespace.yaml")]: "namespace: b@1\nelements:\n  - kind: service\n",
    });
    expect(codes(checkProjectNamespaces(root).findings)).toContain("ns/kind-conflict");
  });

  it("use.element 与旧 profiles 不一致报 ns/use-conflict", () => {
    const root = project({
      "covenant.yaml":
        'covenant: "0.1"\nproject: demo\nuse:\n  element: [order-team@1]\nprofiles: [c4-container@1]\n',
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
    });
    expect(codes(checkProjectNamespaces(root).findings)).toContain("ns/use-conflict");
  });

  it("同一 name 多个 major 生效报 ns/major-conflict", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [order-team@1, order-team@2]\n',
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
      [nsPath("order-team-v2.namespace.yaml")]: "namespace: order-team@2\nelements:\n  - kind: service\n",
    });
    expect(codes(checkProjectNamespaces(root).findings)).toContain("ns/major-conflict");
  });

  it("同一 namespace 被多个文件声明报 ns/duplicate-namespace", () => {
    const root = project({
      "covenant.yaml": manifestUseElement,
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
      [nsPath("order-team-copy.namespace.yaml")]: ORDER_NS,
    });
    expect(codes(checkProjectNamespaces(root).findings)).toContain("ns/duplicate-namespace");
  });

  it("use 非对象报 ns/use-shape", () => {
    const root = project({ "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse: 123\n' });
    expect(codes(checkProjectNamespaces(root).findings)).toContain("ns/use-shape");
  });
});

describe("checkProjectNamespaces：warning 场景", () => {
  it("文件路径与声明不一致报 ns/path-mismatch（warning）", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [bar@1]\n',
      [nsPath("foo.namespace.yaml")]: "namespace: bar@1\nelements:\n  - kind: service\n",
    });
    const f = codeOf(checkProjectNamespaces(root).findings, "ns/path-mismatch");
    expect(f?.severity).toBe("warning");
    expect(f?.path).toBe(nsPath("foo.namespace.yaml"));
  });

  it("alias 遮蔽同名裸 kind 报 ns/alias-shadow（warning）", () => {
    const root = project({
      "covenant.yaml":
        'covenant: "0.1"\nproject: demo\nuse:\n  element: [a@1, b@1]\nalias:\n  service: b@1::order\n',
      [nsPath("a.namespace.yaml")]: "namespace: a@1\nelements:\n  - kind: service\n",
      [nsPath("b.namespace.yaml")]: "namespace: b@1\nelements:\n  - kind: order\n",
    });
    const r = checkProjectNamespaces(root);
    expect(codeOf(r.findings, "ns/alias-shadow")?.severity).toBe("warning");
    expect(r.findings.filter((f) => f.severity === "error")).toEqual([]);
  });

  it("文档 profile 由 conventions/ 声明但未列入 use.element：ns/profile-migrate（warning）", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  graph: [order-project@1]\n',
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
      [nsPath("order-project.graph.yaml")]: GRAPH_NS,
    });
    const r = checkProjectNamespaces(root, [{ file: "arch/system.cvn.yaml", doc: doc("order-team@1") }]);
    const f = codeOf(r.findings, "ns/profile-migrate");
    expect(f?.severity).toBe("warning");
    expect(f?.path).toBe("arch/system.cvn.yaml");
  });

  it("文档 profile 已列入 use.element 时不提示迁移", () => {
    const root = project({
      "covenant.yaml": manifestUseElement,
      [nsPath("order-team.namespace.yaml")]: ORDER_NS,
    });
    const r = checkProjectNamespaces(root, [{ file: "arch/system.cvn.yaml", doc: doc("order-team@1") }]);
    expect(codes(r.findings)).not.toContain("ns/profile-migrate");
  });
});
