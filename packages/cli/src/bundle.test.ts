import { execSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cmdBundle } from "./bundle";
import { EXIT } from "./exit-codes";

/** 提取 bundle index.html 内嵌的 #covenant-data JSON（renderHtml 用 safeJson 转义 `<`）。 */
function dataOf(html: string): { docs: Record<string, unknown>[] } {
  const m = /<script id="covenant-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error("index.html 内缺少 #covenant-data");
  return JSON.parse(m[1]!);
}

function runBundle(args: string[], out?: string): { code: number; log: string[]; err: string[] } {
  const log: string[] = [];
  const err: string[] = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a: unknown[]) => log.push(a.map(String).join(" "));
  console.error = (...a: unknown[]) => err.push(a.map(String).join(" "));
  try {
    return { code: cmdBundle(args, out), log, err };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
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
  "  intent: [summary, tech]",
  "  impl: [impl_status, evidence]",
  "  level:",
  "    container: L2",
  "",
].join("\n");

function miniDoc(): string {
  return resolve("examples/quickstart/mini.cvn.yaml");
}

/** 建 tmp 项目：docs/ 下放 mini 示例（可选清单/命名空间声明）。 */
function project(files: Record<string, string>): string {
  const root = mkdtempSync(join(tmpdir(), "covenant-bundle-proj-"));
  for (const [rel, text] of Object.entries(files)) {
    const abs = join(root, rel);
    mkdirSync(dirname(abs), { recursive: true });
    if (rel === "docs/mini.cvn.yaml") copyFileSync(miniDoc(), abs);
    else writeFileSync(abs, text, "utf8");
  }
  return root;
}

describe("covenant bundle：文件夹打包（可复跑）", () => {
  it("从示例契约生成 site/（index.html + manifest + views/*.svg + annotations.json）", () => {
    const root = mkdtempSync(join(tmpdir(), "covenant-bundle-"));
    const docs = join(root, "docs");
    mkdirSync(docs, { recursive: true });
    copyFileSync(resolve("examples/quickstart/mini.cvn.yaml"), join(docs, "mini.cvn.yaml"));
    const out = join(root, "site");

    execSync(`pnpm exec tsx packages/cli/src/index.ts bundle "${docs}" -o "${out}"`, {
      cwd: process.cwd(),
      stdio: "pipe",
    });

    expect(existsSync(join(out, "index.html"))).toBe(true);
    expect(existsSync(join(out, "manifest.json"))).toBe(true);
    expect(existsSync(join(out, "annotations.json"))).toBe(true);

    const manifest = JSON.parse(readFileSync(join(out, "manifest.json"), "utf8"));
    expect(manifest.version).toBe(3);
    expect(manifest.entries.length).toBeGreaterThan(0);
    const first = manifest.entries[0];
    expect(first.svg.startsWith("views/")).toBe(true);
    expect(existsSync(join(out, first.svg))).toBe(true);
    expect(Array.isArray(first.annotations)).toBe(true);

    const index = readFileSync(join(out, "index.html"), "utf8");
    expect(index).toContain('id="views"'); // 主查看器同款侧栏
    expect(index).toContain('id="inspector"'); // 悬浮检查器
    expect(index).toContain('id="btn-export"');
    expect(index).toContain("data-id");
  });
});

describe("covenant bundle：namespace projection 接线（task-45）", () => {
  it("有 use.element + projection：index.html DATA 按 kind 注入", () => {
    const root = project({
      "covenant.yaml": MANIFEST,
      "conventions/order-team.namespace.yaml": NS_WITH_PROJECTION,
      "docs/mini.cvn.yaml": "",
    });
    const out = join(root, "site");
    const { code } = runBundle([join(root, "docs")], out);
    expect(code).toBe(EXIT.OK);
    const data = dataOf(readFileSync(join(out, "index.html"), "utf8"));
    const projection = data.docs[0]!.projection as Record<string, Record<string, unknown>>;
    expect(projection).toBeTruthy();
    expect(Object.keys(projection).sort()).toEqual(["calls", "container"]);
    expect(projection.container!.intent).toEqual(["summary", "tech"]);
    expect(projection.container!.impl).toEqual(["impl_status", "evidence"]);
    expect(projection.container!.level).toEqual({ container: "L2" });
  });

  it("无 covenant.yaml：DATA 无 projection 键（回退现状）", () => {
    const root = project({ "docs/mini.cvn.yaml": "" });
    const out = join(root, "site");
    expect(runBundle([join(root, "docs")], out).code).toBe(EXIT.OK);
    const data = dataOf(readFileSync(join(out, "index.html"), "utf8"));
    expect("projection" in data.docs[0]!).toBe(false);
  });

  it("有清单但无 use：index.html 与无清单时字节级一致", () => {
    const plain = project({ "docs/mini.cvn.yaml": "" });
    const legacy = project({
      "covenant.yaml": 'covenant: "0.1"\nproject: demo\nprofiles: [c4-container@1]\n',
      "conventions/order-team.namespace.yaml": NS_WITH_PROJECTION,
      "docs/mini.cvn.yaml": "",
    });
    const plainOut = join(plain, "site");
    const legacyOut = join(legacy, "site");
    expect(runBundle([join(plain, "docs")], plainOut).code).toBe(EXIT.OK);
    expect(runBundle([join(legacy, "docs")], legacyOut).code).toBe(EXIT.OK);
    expect(readFileSync(join(legacyOut, "index.html"), "utf8")).toBe(
      readFileSync(join(plainOut, "index.html"), "utf8"),
    );
  });

  it("无参数：TOOL_FAILURE + usage（移动后行为不变）", () => {
    const { code, err } = runBundle([]);
    expect(code).toBe(EXIT.TOOL_FAILURE);
    expect(err.join("\n")).toContain("covenant — 契约式架构图示语言 CLI");
  });
});
