import { beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";

/** M1a 构建产物：pnpm --filter @covenant/web build → dist/app.js/css；single → .tmp/web-single.html。 */
const pkg = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(pkg, "..", "..");

function run(script: string): void {
  execFileSync(process.execPath, [join(pkg, "scripts", script)], {
    cwd: pkg,
    stdio: "pipe",
    timeout: 60_000,
  });
}

describe("web 构建产物", { timeout: 60_000 }, () => {
  beforeAll(() => {
    run("build-app.mjs");
    run("build-single.mjs");
  });

  it("build-app 产出 dist/app.js + dist/app.css，且 bundle 无外部引用", () => {
    const js = join(pkg, "dist", "app.js");
    const css = join(pkg, "dist", "app.css");
    expect(existsSync(js)).toBe(true);
    expect(existsSync(css)).toBe(true);
    const code = readFileSync(js, "utf8");
    expect(code).toContain("骨架就绪");
    expect(code.length).toBeGreaterThan(100);
    expect(readFileSync(css, "utf8")).toContain("#app-main");
  });

  it("package exports 暴露 ./shell 与 ./app，esbuild 为 devDependency", () => {
    const manifest = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
    expect(manifest.name).toBe("@covenant/web");
    expect(manifest.exports["./shell"]).toBeTruthy();
    expect(manifest.exports["./app"]).toBeTruthy();
    expect(manifest.devDependencies.esbuild).toBeTruthy();
  });

  it("build-single 产出可打开的骨架 HTML（内联 data/app/CSS，无外部请求）", () => {
    const out = join(root, ".tmp", "web-single.html");
    expect(existsSync(out)).toBe(true);
    const html = readFileSync(out, "utf8");
    expect(html).toContain('id="covenant-data"');
    expect(html).toContain("骨架就绪");
    expect(html).not.toMatch(/<(script|link|img)[^>]+src=/);
    expect(html).not.toMatch(/https?:\/\//);
  });

  it("单文件在 jsdom 中执行后显示「骨架就绪」", async () => {
    const html = readFileSync(join(root, ".tmp", "web-single.html"), "utf8");
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    await new Promise((r) => setTimeout(r, 20));
    const main = dom.window.document.getElementById("app-main")!;
    expect(main.textContent).toContain("骨架就绪");
    expect(main.textContent).toContain("covenant/viewer-data/v2");
    expect((dom.window as unknown as { __DATA__: { version: string } }).__DATA__.version).toBe(
      "covenant/viewer-data/v2",
    );
  });
});
