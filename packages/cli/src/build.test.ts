/**
 * `covenant build` namespace projection 接线测试（task-44）。
 *
 * 覆盖：有 namespace+projection → HTML DATA 注入按 kind 的 projection；无 use/无 projection →
 * 不传（产物字节级不变）；多 namespace projection 冲突 → warning 且不中断构建。
 */
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, expect, it } from "vitest";
import { cmdBuild } from "./build";
import { EXIT } from "./exit-codes";

function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "covenant-build-"));
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    writeFileSync(abs, text, "utf8");
  }
  return root;
}

function runBuild(args: string[], out?: string): { code: number; log: string[]; err: string[] } {
  const log: string[] = [];
  const err: string[] = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a: unknown[]) => log.push(a.map(String).join(" "));
  console.error = (...a: unknown[]) => err.push(a.map(String).join(" "));
  try {
    return { code: cmdBuild(args, out), log, err };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

/** 提取 HTML 内嵌的 #covenant-data JSON（renderHtml 用 safeJson 转义 `<`，只需匹配闭合标签）。 */
function dataOf(html: string): { version: string; docs: Record<string, unknown>[] } {
  const m = /<script id="covenant-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error("HTML 内缺少 #covenant-data");
  return JSON.parse(m[1]!);
}

const MANIFEST = 'covenant: "0.1"\nproject: demo\nuse:\n  element: [order-team@1]\n';

const NS_WITH_PROJECTION = [
  "namespace: order-team@1",
  "elements:",
  "  - kind: container",
  "relations:",
  "  - kind: calls",
  "    from: [container]",
  "    to: [container]",
  "projection:",
  "  intent: [summary, tech, props.story_points]",
  "  impl: [impl_status, evidence]",
  "  level:",
  "    container: L2",
  "",
].join("\n");

const NS_WITHOUT_PROJECTION = [
  "namespace: order-team@1",
  "elements:",
  "  - kind: container",
  "relations:",
  "  - kind: calls",
  "",
].join("\n");

function docYaml(title = "build 测试"): string {
  return [
    'covenant: "0.1"',
    "id: t/build",
    "profile: c4-container@1",
    "meta:",
    `  title: ${title}`,
    "  purpose: projection",
    "  non_goals: []",
    "elements:",
    "  - id: e.a",
    "    kind: container",
    "    name: 订单服务",
    "    summary: 做订单",
    "    tech: TS",
    "    props: { story_points: 8 }",
    "relations:",
    "  - id: r.ab",
    "    kind: calls",
    "    from: e.a",
    "    to: e.a",
    "    summary: 自调用",
    "views:",
    "  - id: v.main",
    "    title: 主视图",
    "    include:",
    "      elements: [e.*]",
    "      relations: [r.*]",
    "",
  ].join("\n");
}

describe("covenant build：namespace projection 接线", () => {
  it("有 use.element + projection：HTML DATA 按 kind 注入 intent/impl/level", () => {
    const root = project({
      "covenant.yaml": MANIFEST,
      "conventions/order-team.namespace.yaml": NS_WITH_PROJECTION,
      "docs/mini.cvn.yaml": docYaml(),
    });
    const outFile = join(root, "out.html");
    const { code } = runBuild([join(root, "docs")], outFile);
    expect(code).toBe(EXIT.OK);
    const data = dataOf(readFileSync(outFile, "utf8"));
    const projection = data.docs[0]!.projection as Record<string, Record<string, unknown>>;
    expect(projection).toBeTruthy();
    expect(Object.keys(projection).sort()).toEqual(["calls", "container"]);
    expect(projection.container!.intent).toEqual(["summary", "tech", "props.story_points"]);
    expect(projection.container!.impl).toEqual(["impl_status", "evidence"]);
    expect(projection.container!.level).toEqual({ container: "L2" });
  });

  it("无 covenant.yaml：DATA 无 projection 键（回退现状）", () => {
    const root = project({ "docs/mini.cvn.yaml": docYaml() });
    const outFile = join(root, "out.html");
    expect(runBuild([join(root, "docs")], outFile).code).toBe(EXIT.OK);
    const data = dataOf(readFileSync(outFile, "utf8"));
    expect("projection" in data.docs[0]!).toBe(false);
  });

  it("有清单但无 use：产物与无清单时字节级一致", () => {
    const plain = project({ "docs/mini.cvn.yaml": docYaml() });
    const legacy = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nprofiles: [c4-container@1]\n',
      "conventions/order-team.namespace.yaml": NS_WITH_PROJECTION,
      "docs/mini.cvn.yaml": docYaml(),
    });
    const plainOut = join(plain, "out.html");
    const legacyOut = join(legacy, "out.html");
    expect(runBuild([join(plain, "docs")], plainOut).code).toBe(EXIT.OK);
    expect(runBuild([join(legacy, "docs")], legacyOut).code).toBe(EXIT.OK);
    // 旧 profiles（无 use）不加载 namespace → 与完全无清单的产物一致
    expect(readFileSync(legacyOut, "utf8")).toBe(readFileSync(plainOut, "utf8"));
  });

  it("有 use 但 namespace 未声明 projection：不传（DATA 无 projection 键）", () => {
    const root = project({
      "covenant.yaml": MANIFEST,
      "conventions/order-team.namespace.yaml": NS_WITHOUT_PROJECTION,
      "docs/mini.cvn.yaml": docYaml(),
    });
    const outFile = join(root, "out.html");
    expect(runBuild([join(root, "docs")], outFile).code).toBe(EXIT.OK);
    const data = dataOf(readFileSync(outFile, "utf8"));
    expect("projection" in data.docs[0]!).toBe(false);
  });

  it("多 namespace projection 冲突：打印 warning 但不中断，仍注入合并结果", () => {
    const root = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nuse:\n  element: [a@1, b@1]\n',
      "conventions/a.namespace.yaml": [
        "namespace: a@1",
        "elements:",
        "  - kind: container",
        "projection:",
        "  intent: [summary]",
        "  impl: [impl_status]",
        "",
      ].join("\n"),
      "conventions/b.namespace.yaml": [
        "namespace: b@1",
        "elements:",
        "  - kind: person",
        "relations:",
        "  - kind: calls",
        "projection:",
        "  intent: [tech]",
        "  impl: [summary]",
        "",
      ].join("\n"),
      "docs/mini.cvn.yaml": docYaml(),
    });
    const outFile = join(root, "out.html");
    const { code, err } = runBuild([join(root, "docs")], outFile);
    expect(code).toBe(EXIT.OK); // 冲突不崩溃
    expect(err.join("\n")).toContain("ns/projection-conflict");
    expect(err.join("\n")).toContain("WARNING");
    const data = dataOf(readFileSync(outFile, "utf8"));
    expect("projection" in data.docs[0]!).toBe(true);
  });

  it("无参数：TOOL_FAILURE + usage（移动后行为不变）", () => {
    const { code, err } = runBuild([]);
    expect(code).toBe(EXIT.TOOL_FAILURE);
    expect(err.join("\n")).toContain("covenant — 契约式架构图示语言 CLI");
  });
});
