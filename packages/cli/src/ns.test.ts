/**
 * `covenant ns list/describe` 测试（task-46 / 评审 E3）。
 * 全部使用内联 tmp fixture；根路径显式注入（cmdNs 第三参数），不污染工作区、不切 cwd。
 */
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { EXIT } from "./exit-codes";
import { cmdNs, describeNamespace, listNamespaces } from "./ns";

function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "covenant-ns-cmd-"));
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text, "utf8");
  }
  return root;
}

function runNs(args: string[], json: boolean, root?: string): { code: number; log: string[]; err: string[] } {
  const log: string[] = [];
  const err: string[] = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a: unknown[]) => log.push(a.map(String).join(" "));
  console.error = (...a: unknown[]) => err.push(a.map(String).join(" "));
  try {
    return { code: cmdNs(args, json, root), log, err };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

const MANIFEST = [
  'covenant: "0.1"',
  "project: demo",
  "use:",
  "  element: [order-team@1]",
  "  graph: [order-project@1]",
  "",
].join("\n");

const ORDER_NS = [
  "namespace: order-team@1",
  "version: 1.2.0",
  "title: 订单团队",
  "elements:",
  "  - kind: service",
  "    shape: rounded-box",
  "  - kind: order",
  "relations:",
  "  - kind: calls",
  "    line: solid",
  "    arrow: target",
  "    roles: [client, provider]",
  "    from: [service]",
  "    to: [order]",
  "requiredProps:",
  "  service: [tech, owner]",
  "propEnums:",
  "  service:",
  "    status: [active, inactive]",
  "contact:",
  "  adjacent: 紧邻调用",
  "projection:",
  "  intent: [summary, tech]",
  "  impl: [impl_status, evidence]",
  "  level:",
  "    service: L2",
  "diagramRelations:",
  "  - kind: expand",
  "    symmetric: false",
  "    description: 上下文展开",
  "",
].join("\n");

const GRAPH_NS = [
  "namespace: order-project@1",
  "elements:",
  "  - kind: context",
  "diagramRelations:",
  "  - kind: complement",
  "    symmetric: true",
  "    description: 互补视图",
  "",
].join("\n");

const FULL_PROJECT = {
  "covenant.yaml": MANIFEST,
  "conventions/order-team.namespace.yaml": ORDER_NS,
  "conventions/order-project.graph.yaml": GRAPH_NS,
};

describe("covenant ns list", () => {
  it("无 use：启用标记 false、ok=true，CLI 友好提示且 exit 0", () => {
    const root = project({ "covenant.yaml": 'covenant: "0.1"\nproject: demo\nprofiles: [c4-container@1]\n' });
    const report = listNamespaces(root);
    expect(report).toMatchObject({ ok: true, enabled: false });
    expect(report.use).toEqual({ element: [], graph: [] });
    const { code, log } = runNs(["list"], false, root);
    expect(code).toBe(EXIT.OK);
    expect(log.join("\n")).toContain("项目未启用 namespace");
  });

  it("无 covenant.yaml：同样视为未启用（exit 0，--json 可解析）", () => {
    const root = project({});
    const { code, log } = runNs(["list"], true, root);
    expect(code).toBe(EXIT.OK);
    const json = JSON.parse(log.join("\n"));
    expect(json).toMatchObject({ ok: true, enabled: false });
  });

  it("有 use.element/graph：列出 name@major + 文件 + OK", () => {
    const root = project(FULL_PROJECT);
    const report = listNamespaces(root);
    expect(report.ok).toBe(true);
    expect(report.enabled).toBe(true);
    expect(report.use.element).toEqual([
      { ref: "order-team@1", domain: "element", file: join("conventions", "order-team.namespace.yaml"), status: "OK" },
    ]);
    expect(report.use.graph).toEqual([
      { ref: "order-project@1", domain: "graph", file: join("conventions", "order-project.graph.yaml"), status: "OK" },
    ]);
    const { code, log } = runNs(["list"], false, root);
    expect(code).toBe(EXIT.OK);
    expect(log.join("\n")).toContain("order-team@1");
    expect(log.join("\n")).toContain("OK");
  });

  it("引用缺失：status=ns/use-missing，exit 1", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [ghost@1]\n',
    });
    const report = listNamespaces(root);
    expect(report.ok).toBe(false);
    expect(report.use.element[0]).toMatchObject({ ref: "ghost@1", file: null, status: "ns/use-missing" });
    expect(runNs(["list"], false, root).code).toBe(EXIT.ERROR);
  });

  it("major 不匹配：status=ns/use-version 并给出已有文件", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [order-team@2]\n',
      "conventions/order-team.namespace.yaml": ORDER_NS,
    });
    const report = listNamespaces(root);
    expect(report.use.element[0]).toMatchObject({
      ref: "order-team@2",
      file: join("conventions", "order-team.namespace.yaml"),
      status: "ns/use-version",
    });
    expect(runNs(["list"], false, root).code).toBe(EXIT.ERROR);
  });

  it("声明文件不合法：status=ns/invalid，文本含 ns/* finding", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [order-team@1]\n',
      "conventions/order-team.namespace.yaml": "namespace: order-team@1\n", // 缺 elements
    });
    const report = listNamespaces(root);
    expect(report.use.element[0]).toMatchObject({ status: "ns/invalid", file: join("conventions", "order-team.namespace.yaml") });
    expect(report.findings.some((f) => f.code === "ns/elements")).toBe(true);
    const { code, log } = runNs(["list"], false, root);
    expect(code).toBe(EXIT.ERROR);
    expect(log.join("\n")).toContain("ns/elements");
  });

  it("列表 JSON 结构稳定（enabled/use/findings/ok）", () => {
    const root = project(FULL_PROJECT);
    const first = runNs(["list"], true, root).log.join("\n");
    const second = runNs(["list"], true, root).log.join("\n");
    expect(first).toBe(second);
    const json = JSON.parse(first);
    expect(Object.keys(json).sort()).toEqual(["enabled", "findings", "ok", "use"]);
    expect(Object.keys(json.use).sort()).toEqual(["element", "graph"]);
  });
});

describe("covenant ns describe", () => {
  it("打印六段摘要（elements/relations/props/contact/projection/diagramRelations）", () => {
    const root = project(FULL_PROJECT);
    const { code, log } = runNs(["describe", "order-team@1"], false, root);
    expect(code).toBe(EXIT.OK);
    const out = log.join("\n");
    for (const header of ["[1] elements", "[2] relations", "[3] requiredProps / propEnums", "[4] contact", "[5] projection", "[6] diagramRelations"]) {
      expect(out).toContain(header);
    }
    expect(out).toContain("service  shape=rounded-box");
    expect(out).toContain("roles=[client, provider]");
    expect(out).toContain("requiredProps.service: [tech, owner]");
    expect(out).toContain("propEnums.service.status: [active, inactive]");
    expect(out).toContain("adjacent: 紧邻调用");
    expect(out).toContain("level: service=L2");
    expect(out).toContain("expand");
    expect(out).toContain("version: 1.2.0");
  });

  it("--json：declaration 六段机器可读且稳定", () => {
    const root = project(FULL_PROJECT);
    const first = runNs(["describe", "order-team@1"], true, root);
    expect(first.code).toBe(EXIT.OK);
    const json = JSON.parse(first.log.join("\n"));
    expect(json).toMatchObject({ ok: true, namespace: "order-team@1", domain: "element" });
    expect(json.file).toBe(join("conventions", "order-team.namespace.yaml"));
    expect(json.declaration.elements).toEqual([
      { kind: "service", shape: "rounded-box" },
      { kind: "order" },
    ]);
    expect(json.declaration.relations[0]).toMatchObject({ kind: "calls", roles: ["client", "provider"], from: ["service"], to: ["order"] });
    expect(json.declaration.requiredProps).toEqual({ service: ["tech", "owner"] });
    expect(json.declaration.propEnums).toEqual({ service: { status: ["active", "inactive"] } });
    expect(json.declaration.contact).toEqual({ adjacent: "紧邻调用" });
    expect(json.declaration.projection).toEqual({
      intent: ["summary", "tech"],
      impl: ["impl_status", "evidence"],
      level: { service: "L2" },
    });
    expect(json.declaration.diagramRelations).toEqual([{ kind: "expand", symmetric: false, description: "上下文展开" }]);
    // 稳定性：两次输出完全一致
    expect(runNs(["describe", "order-team@1"], true, root).log.join("\n")).toBe(first.log.join("\n"));
  });

  it("graph namespace 也可 describe（domain=graph）", () => {
    const root = project(FULL_PROJECT);
    const report = describeNamespace(root, "order-project@1");
    expect(report.ok).toBe(true);
    expect(report.domain).toBe("graph");
    expect(report.declaration!.diagramRelations).toEqual([{ kind: "complement", symmetric: true, description: "互补视图" }]);
    expect(runNs(["describe", "order-project@1"], false, root).code).toBe(EXIT.OK);
  });

  it("未知 name：ns/not-found，exit 3", () => {
    const root = project(FULL_PROJECT);
    const report = describeNamespace(root, "ghost@1");
    expect(report.ok).toBe(false);
    expect(report.error!.code).toBe("ns/not-found");
    const { code, err } = runNs(["describe", "ghost@1"], false, root);
    expect(code).toBe(EXIT.TOOL_FAILURE);
    expect(err.join("\n")).toContain("ns/not-found");
  });

  it("major 不匹配：ns/use-version，exit 3，提示可用版本", () => {
    const root = project(FULL_PROJECT);
    const report = describeNamespace(root, "order-team@2");
    expect(report.error).toMatchObject({ code: "ns/use-version" });
    const { code, err } = runNs(["describe", "order-team@2"], false, root);
    expect(code).toBe(EXIT.TOOL_FAILURE);
    expect(err.join("\n")).toContain("order-team@1");
  });

  it("声明文件不合法：ns/invalid，exit 1 并打印 ns/* findings", () => {
    const root = project({
      "covenant.yaml": MANIFEST,
      "conventions/order-team.namespace.yaml": "namespace: order-team@1\n",
    });
    const report = describeNamespace(root, "order-team@1");
    expect(report.ok).toBe(false);
    expect(report.error!.code).toBe("ns/invalid");
    const { code, err } = runNs(["describe", "order-team@1"], false, root);
    expect(code).toBe(EXIT.ERROR);
    expect(err.join("\n")).toContain("ns/elements");
  });

  it("非法 ref / 缺参数 / 未知子命令：exit 3", () => {
    const root = project(FULL_PROJECT);
    expect(runNs(["describe", "not-a-ref"], false, root).code).toBe(EXIT.TOOL_FAILURE);
    expect(runNs(["describe"], false, root).code).toBe(EXIT.TOOL_FAILURE);
    expect(runNs([], false, root).code).toBe(EXIT.TOOL_FAILURE);
    expect(runNs(["bogus"], false, root).code).toBe(EXIT.TOOL_FAILURE);
  });

  it("无项目根：ns/no-project（exit 3）；list 侧视为未启用", () => {
    const isolated = project({ "docs/mini.cvn.yaml": "x: 1\n" });
    expect(listNamespaces(undefined)).toMatchObject({ ok: true, enabled: false });
    const report = describeNamespace(undefined, "order-team@1");
    expect(report.error!.code).toBe("ns/no-project");
    expect(runNs(["describe", "order-team@1"], false, isolated).code).toBe(EXIT.TOOL_FAILURE);
  });
});
