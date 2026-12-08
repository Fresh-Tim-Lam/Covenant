/**
 * bridge（Chorus 交接记录）namespace 身份测试（task-42 / 评审 E2）。
 *
 * 覆盖：无 namespace 保持现状（向后兼容）、带 namespace 的 x-namespace + 全限定 acceptance、
 * 跨命名空间同名 kind 可区分、无法确定时裸 kind、region/悬空目标不加类型项。
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { cmdBridge } from "./bridge";
import { EXIT } from "./exit-codes";

interface BridgeLine {
  schema: string;
  annotation_id: string;
  target: { kind: string; id?: string };
  title: string;
  acceptance: string;
  acceptance_items: string[];
  routing: string;
  writeScopes: string[];
  "x-namespace"?: string;
  [key: string]: unknown;
}

function withLog<T>(fn: () => T): { code: T; out: string[] } {
  const out: string[] = [];
  const orig = console.log;
  console.log = (...args: unknown[]) => out.push(args.map(String).join(" "));
  try {
    const code = fn();
    return { code, out };
  } finally {
    console.log = orig;
  }
}

function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "covenant-bridge-"));
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text, "utf8");
  }
  return root;
}

function runBridge(target: string): { code: number; records: BridgeLine[] } {
  const outFile = join(mkdtempSync(join(tmpdir(), "covenant-bridge-out-")), "tasks.jsonl");
  const { code } = withLog(() => cmdBridge(["chorus", target], outFile, true));
  const text = readFileSync(outFile, "utf8").trim();
  const records = text ? (text.split("\n").map((line) => JSON.parse(line)) as BridgeLine[]) : [];
  return { code, records };
}

/** 单条 open 批注的 YAML 片段（target 用 flow mapping）。 */
function ann(id: string, target: string, title: string, opts: { body?: string; status?: string } = {}): string {
  return [
    `  - id: ${id}`,
    `    target: ${target}`,
    "    type: conflict",
    "    severity: high",
    `    title: ${title}`,
    ...(opts.body ? [`    body: ${opts.body}`] : []),
    `    status: ${opts.status ?? "open"}`,
    '    author: "human:me"',
    '    created: "2026-12-07T00:00:00Z"',
    "",
  ].join("\n");
}

function doc(id: string, profile: string, annotations: string, elementKind = "service", relationKind = "calls"): string {
  return [
    'covenant: "0.1"',
    `id: ${id}`,
    `profile: ${profile}`,
    "meta:",
    `  title: ${id}`,
    "  purpose: 桥接测试",
    "  non_goals: []",
    "elements:",
    "  - id: e.svc",
    `    kind: ${elementKind}`,
    "    name: 服务",
    "    summary: 服务",
    "relations:",
    "  - id: r.calls",
    `    kind: ${relationKind}`,
    "    from: e.svc",
    "    to: e.svc",
    "    summary: 调用",
    "views:",
    "  - id: v.main",
    "    title: 主视图",
    "    include:",
    "      elements: [e.*]",
    "      relations: [r.*]",
    "annotations:",
    annotations,
  ].join("\n");
}

const ORDER_NS = [
  "namespace: order-team@1",
  "elements:",
  "  - kind: service",
  "relations:",
  "  - kind: calls",
  "    from: [service]",
  "    to: [service]",
  "",
].join("\n");

const BRAND_NS = ["namespace: brand@1", "elements:", "  - kind: service", ""].join("\n");

function manifest(useElement: string[]): string {
  return `covenant: "0.1"\nproject: demo\nuse:\n  element: [${useElement.join(", ")}]\n`;
}

const byId = (records: BridgeLine[], id: string): BridgeLine => {
  const hit = records.find((r) => r.annotation_id === id);
  if (!hit) throw new Error(`missing record ${id}`);
  return hit;
};

describe("covenant bridge chorus：无 namespace（行为=现状）", () => {
  it("无项目清单：记录不含 x-namespace，acceptance 与历史一致", () => {
    const root = project({
      "docs/legacy.cvn.yaml": doc(
        "t/legacy",
        "c4-container@1",
        ann("a.01JLEGACY0000000000001", "{ kind: element, id: e.svc }", "旧文档冲突") +
          ann("a.01JLEGACY0000000000002", "{ kind: relation, id: r.calls }", "旧关系冲突"),
      ),
    });
    const { code, records } = runBridge(join(root, "docs"));
    expect(code).toBe(EXIT.OK);
    expect(records.length).toBe(2);
    for (const rec of records) {
      expect("x-namespace" in rec).toBe(false);
      expect(rec.acceptance_items).toEqual([rec.title]); // 不追加类型项
      expect(rec.acceptance).toBe(rec.title);
      expect(rec.schema).toBe("chorus/annotation-task/v1");
      expect(rec.writeScopes).toEqual([]);
    }
  });
});

describe("covenant bridge chorus：带 namespace（E2）", () => {
  it("记录带 x-namespace，acceptance 使用 name@major::kind 全限定类型名", () => {
    const root = project({
      "covenant.yaml": manifest(["order-team@1"]),
      "conventions/order-team.namespace.yaml": ORDER_NS,
      "docs/order.cvn.yaml": doc(
        "t/order",
        "order-team@1",
        ann("a.01JORDER0000000000001", "{ kind: element, id: e.svc }", "订单服务冲突", { body: "第一行 第二行" }) +
          ann("a.01JORDER0000000000002", "{ kind: relation, id: r.calls }", "调用关系冲突"),
      ),
    });
    const { code, records } = runBridge(join(root, "docs"));
    expect(code).toBe(EXIT.OK);
    expect(records.length).toBe(2);

    const element = byId(records, "a.01JORDER0000000000001");
    expect(element["x-namespace"]).toBe("order-team@1");
    expect(element.acceptance_items).toContain("目标类型：order-team@1::service");
    expect(element.acceptance.split("\n")[0]).toBe("订单服务冲突");
    expect(element.acceptance).toContain("目标类型：order-team@1::service");
    // 旧字段不变 + 仅新增可选 x-namespace（x- 扩展）
    expect(Object.keys(element).sort()).toEqual(
      [
        "acceptance",
        "acceptance_items",
        "ai_hint",
        "annotation_id",
        "body",
        "routing",
        "schema",
        "target",
        "title",
        "writeScopes",
        "x-namespace",
      ].sort(),
    );

    const relation = byId(records, "a.01JORDER0000000000002");
    expect(relation["x-namespace"]).toBe("order-team@1");
    expect(relation.acceptance_items).toContain("目标类型：order-team@1::calls");
  });

  it("跨命名空间同名 kind：两条记录用各自 namespace 全限定类型，验收不再有歧义", () => {
    const root = project({
      "covenant.yaml": manifest(["order-team@1", "brand@1"]),
      "conventions/order-team.namespace.yaml": ORDER_NS,
      "conventions/brand.namespace.yaml": BRAND_NS,
      "docs/order.cvn.yaml": doc(
        "t/order",
        "order-team@1",
        ann("a.01JORDER0000000000001", "{ kind: element, id: e.svc }", "订单服务冲突"),
      ),
      "docs/brand.cvn.yaml": doc(
        "t/brand",
        "brand@1",
        ann("a.01JBRAND0000000000001", "{ kind: element, id: e.svc }", "品牌服务冲突"),
      ),
    });
    const { code, records } = runBridge(join(root, "docs"));
    expect(code).toBe(EXIT.OK);
    const order = byId(records, "a.01JORDER0000000000001");
    const brand = byId(records, "a.01JBRAND0000000000001");
    expect(order["x-namespace"]).toBe("order-team@1");
    expect(brand["x-namespace"]).toBe("brand@1");
    expect(order.acceptance_items).toContain("目标类型：order-team@1::service");
    expect(brand.acceptance_items).toContain("目标类型：brand@1::service");
    expect(order.target).toEqual({ kind: "element", id: "e.svc" });
    expect(brand.target).toEqual({ kind: "element", id: "e.svc" });
  });

  it("项目启用 namespace 但文档 profile 未声明：不写 x-namespace，保持裸 kind", () => {
    const root = project({
      "covenant.yaml": manifest(["order-team@1"]),
      "conventions/order-team.namespace.yaml": ORDER_NS,
      "docs/other.cvn.yaml": doc(
        "t/other",
        "c4-container@1",
        ann("a.01JOTHER0000000000001", "{ kind: element, id: e.svc }", "其他命名空间"),
        "container",
      ),
    });
    const { code, records } = runBridge(join(root, "docs"));
    expect(code).toBe(EXIT.OK);
    const rec = byId(records, "a.01JOTHER0000000000001");
    expect("x-namespace" in rec).toBe(false);
    expect(rec.acceptance_items).toContain("目标类型：container"); // 无法确定 namespace → 裸 kind
  });

  it("region 与悬空目标：不加类型验收项（namespace 身份仍随文档记录）", () => {
    const root = project({
      "covenant.yaml": manifest(["order-team@1"]),
      "conventions/order-team.namespace.yaml": ORDER_NS,
      "docs/order.cvn.yaml": doc(
        "t/order",
        "order-team@1",
        ann(
          "a.01JORDER0000000000001",
          "{ kind: region, view: v.main, rect: [0, 0, 10, 10], quote: 设计区域 }",
          "区域批注",
        ) + ann("a.01JORDER0000000000002", "{ kind: element, id: e.ghost }", "悬空目标") +
          ann("a.01JORDER0000000000003", "{ kind: element, id: e.svc }", "已解决", { status: "resolved" }),
      ),
    });
    const { records } = runBridge(join(root, "docs"));
    // resolved 不桥接
    expect(records.length).toBe(2);
    const region = byId(records, "a.01JORDER0000000000001");
    expect(region.target).toEqual({ kind: "region", id: "v.main" });
    expect(region["x-namespace"]).toBe("order-team@1");
    expect(region.acceptance_items.some((i) => i.startsWith("目标类型："))).toBe(false);
    const dangling = byId(records, "a.01JORDER0000000000002");
    expect(dangling["x-namespace"]).toBe("order-team@1");
    expect(dangling.acceptance_items.some((i) => i.startsWith("目标类型："))).toBe(false);
  });

  it("非 chorus 子命令返回 TOOL_FAILURE（命令行为不变）", () => {
    const err = console.error;
    console.error = () => undefined;
    try {
      expect(cmdBridge(["other", "."], undefined, true)).toBe(EXIT.TOOL_FAILURE);
    } finally {
      console.error = err;
    }
  });
});
