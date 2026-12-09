/**
 * `covenant build --web`（M1b-3）测试。
 *
 * 覆盖：--web 产物为 viewer-data/v2 单文件（图数一致、无外部请求、--out 生效）；
 * 默认 build 仍走旧 renderHtml（旧查看器标记、DATA 版本非 v2、两次字节一致）；
 * CLI 冒烟：build --web examples arch → .tmp/ 产物图数与当前基线一致。
 */
import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { cmdBuild } from "./build";
import { EXIT } from "./exit-codes";

const ROOT = process.cwd();
const TMP = join(ROOT, ".tmp", "m1b3");

function runBuild(args: string[], out: string, web: boolean): { code: number; log: string[]; err: string[] } {
  const log: string[] = [];
  const err: string[] = [];
  const origLog = console.log;
  const origErr = console.error;
  console.log = (...a: unknown[]) => log.push(a.map(String).join(" "));
  console.error = (...a: unknown[]) => err.push(a.map(String).join(" "));
  try {
    return { code: cmdBuild(args, out, web), log, err };
  } finally {
    console.log = origLog;
    console.error = origErr;
  }
}

function dataOf(html: string): { version?: string; meta?: { docs?: number }; docs: Record<string, unknown>[] } {
  const m = /<script id="covenant-data" type="application\/json">([\s\S]*?)<\/script>/.exec(html);
  if (!m) throw new Error("HTML 内缺少 #covenant-data");
  return JSON.parse(m[1]!);
}

const sections = (html: string): number => (html.match(/<section class="doc"/g) ?? []).length;

/** 无外部请求：无 src= 资源标签、无非 w3.org 的 http(s) URL（SVG xmlns 除外）。 */
function assertSelfContained(html: string): void {
  expect(html).not.toMatch(/<(script|link|img)[^>]+src=/);
  expect(html.match(/https?:\/\/(?!www\.w3\.org)[^"'\s)]+/g) ?? []).toEqual([]);
}

function fixture(): { root: string; docs: string } {
  const root = mkdtempSync(join(tmpdir(), "covenant-build-web-"));
  const docs = join(root, "docs");
  mkdirSync(docs, { recursive: true });
  copyFileSync(resolve("examples/quickstart/mini.cvn.yaml"), join(docs, "mini.cvn.yaml"));
  copyFileSync(resolve("examples/topology-junction.cvn.yaml"), join(docs, "topology.cvn.yaml"));
  return { root, docs };
}

describe("covenant build --web（M1b-3）", () => {
  it("--web 产物：viewer-data/v2 单文件、图数=视图数、无外部请求、--out 生效", () => {
    const { root, docs } = fixture();
    const out = join(root, "custom-web.html");
    const { code } = runBuild([docs], out, true);
    expect(code).toBe(EXIT.OK);
    expect(existsSync(out)).toBe(true);
    const html = readFileSync(out, "utf8");
    expect(html).toContain('id="covenant-data"');
    expect(html).toContain('class="views-doc"');
    expect(sections(html)).toBe(2);
    const data = dataOf(html);
    expect(data.version).toBe("covenant/viewer-data/v2");
    expect(data.meta?.docs).toBe(2);
    expect(data.docs).toHaveLength(2);
    assertSelfContained(html);
  });

  it("默认 build（无 --web）：旧查看器标记、非 v2 DATA、两次字节一致", () => {
    const { root, docs } = fixture();
    const outA = join(root, "default-a.html");
    const outB = join(root, "default-b.html");
    expect(runBuild([docs], outA, false).code).toBe(EXIT.OK);
    expect(runBuild([docs], outB, false).code).toBe(EXIT.OK);
    const html = readFileSync(outA, "utf8");
    expect(html).toBe(readFileSync(outB, "utf8")); // 确定性
    expect(html).toContain('id="views"');
    expect(html).toContain('id="inspector"');
    expect(html).toContain('id="btn-export"');
    expect(dataOf(html).version).not.toBe("covenant/viewer-data/v2"); // 旧 DATA 版本
    // --web 与默认产物不同（双跑对比入口）
    const webOut = join(root, "web.html");
    expect(runBuild([docs], webOut, true).code).toBe(EXIT.OK);
    expect(readFileSync(webOut, "utf8")).not.toBe(html);
  });

  it("--web 的 app bundle：存在 dist/app.js 时内联（否则静态 shell 回退并提示，二者自洽）", () => {
    const { root, docs } = fixture();
    const out = join(root, "web.html");
    const { code, err } = runBuild([docs], out, true);
    expect(code).toBe(EXIT.OK);
    const html = readFileSync(out, "utf8");
    // dist/app.js 是 @covenant/web 的 gitignore 构建产物（并行测试可能正在重建）：
    // 以 stderr 的提示为准断言两态自洽，不依赖外部构建时序。
    const appInlined = !err.join("\n").includes("dist/app.js");
    expect(html.includes("骨架就绪")).toBe(appInlined);
    assertSelfContained(html);
  });

  it("CLI 冒烟：build --web examples arch → .tmp/ 产物图数与基线一致且无外部请求", () => {
    mkdirSync(TMP, { recursive: true });
    const out = join(TMP, "covenant-web.html");
    execFileSync(
      process.execPath,
      ["--import", "tsx", "packages/cli/src/index.ts", "build", "--web", "examples", "arch", "-o", out],
      { cwd: ROOT, stdio: "pipe", timeout: 120_000 },
    );
    expect(existsSync(out)).toBe(true);
    const html = readFileSync(out, "utf8");
    const data = dataOf(html);
    // 当前基线 26/27 图（arch/examples 演进时同步基线）；sections 必须与 DATA 一致
    expect(data.meta?.docs).toBeGreaterThanOrEqual(26);
    expect(sections(html)).toBe(data.meta?.docs);
    expect(html).toContain("covenant/viewer-data/v2");
    assertSelfContained(html);
  }, 120_000);
});
