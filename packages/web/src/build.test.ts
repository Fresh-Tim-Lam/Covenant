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
    const builtCss = readFileSync(css, "utf8");
    expect(builtCss).toContain("#app-main");
    expect(builtCss).toContain("max-width: none");
  });

  it("package exports 暴露 ./shell ./app ./project，esbuild 为 devDependency", () => {
    const manifest = JSON.parse(readFileSync(join(pkg, "package.json"), "utf8"));
    expect(manifest.name).toBe("@covenant/web");
    expect(manifest.exports["./shell"]).toBeTruthy();
    expect(manifest.exports["./app"]).toBeTruthy();
    expect(manifest.exports["./project"]).toBeTruthy();
    expect(manifest.devDependencies.esbuild).toBeTruthy();
  });

  it("build-single 产出 27 图单文件 HTML（内联 data/app/CSS，无外部请求）", () => {
    const out = join(root, ".tmp", "web-single.html");
    expect(existsSync(out)).toBe(true);
    const html = readFileSync(out, "utf8");
    expect(html).toContain('id="covenant-data"');
    expect(html).toContain('class="views-doc"');
    expect((html.match(/<section class="doc"/g) ?? []).length).toBe(27);
    expect((html.match(/<svg/g) ?? []).length).toBeGreaterThanOrEqual(27);
    expect(html).toContain("max-width: none");
    expect(html).not.toMatch(/<(script|link|img)[^>]+src=/);
    expect(html.match(/https?:\/\/(?!www\.w3\.org)[^"'\s)]+/g) ?? []).toEqual([]);
  });

  it("单文件在 jsdom 中执行后：27 section/按钮/分组、app 状态、切换可见", async () => {
    const html = readFileSync(join(root, ".tmp", "web-single.html"), "utf8");
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    await new Promise((r) => setTimeout(r, 20));
    const d = dom.window.document;
    expect(d.querySelectorAll('#app-main section.doc')).toHaveLength(27);
    expect(d.querySelectorAll('#views .views-doc')).toHaveLength(27);
    expect(d.querySelectorAll('#views .views-group-title').length).toBe(3);
    expect(d.getElementById("app-status")!.textContent).toContain("骨架就绪");
    expect(d.getElementById("app-status")!.textContent).toContain("27 张图");
    expect(d.querySelector("#cvn-workbar")).not.toBeNull();
    expect(d.querySelectorAll("#views .cnv-tab")).toHaveLength(2);
    expect(d.querySelector("#cnv-elements")).not.toBeNull();
    expect(d.querySelector(".cvn-new-btn")).toBeNull();
    expect(d.getElementById("cvn-ann-add")).toBeNull();
    expect(d.querySelector("#cvn-legend")).not.toBeNull();
    expect(d.querySelectorAll("#cvn-legend .cvn-legend-item").length).toBeGreaterThan(0);
    expect(d.querySelector("#cvn-canvas-bar")).not.toBeNull();
    expect(d.querySelector("#cvn-canvas-bar .canvas-pct")!.textContent).toMatch(/^\d+%$/);
    expect(parseInt(d.querySelector("#cvn-canvas-bar .canvas-pct")!.textContent!, 10)).toBeLessThan(100);
    (d.querySelector('#views .cnv-tab[data-tab="elements"]') as HTMLButtonElement).click();
    const row = d.querySelector<HTMLButtonElement>("#cnv-elements .cnv-el-row")!;
    expect(row).not.toBeNull();
    row.click();
    expect(d.querySelector("#cvn-ghost.on")).not.toBeNull();
    const activeSvg = d.querySelector("#app-main section.doc:not([hidden]) svg")!;
    activeSvg.dispatchEvent(new dom.window.MouseEvent("pointerdown", { bubbles: true, clientX: 140, clientY: 140, button: 0 }));
    expect(d.querySelector(".cvn-pending")!.textContent).toContain("pending 1");
    d.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(d.querySelector("#cvn-ghost.on")).toBeNull();
    const buttons = d.querySelectorAll<HTMLButtonElement>("#views .views-doc");
    const sections = d.querySelectorAll<HTMLElement>("#app-main section.doc");
    const target = buttons[2]!;
    const targetKey = target.getAttribute("data-doc")!;
    target.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    const targetSection = Array.from(sections).find((s) => s.getAttribute("data-doc") === targetKey)!;
    expect(targetSection.hidden).toBe(false);
    expect(Array.from(sections).filter((s) => !s.hidden)).toHaveLength(1);
    const node = targetSection.querySelector(".node[data-id]");
    expect(node).not.toBeNull();
    const tb0 = d.querySelector<HTMLElement>("#cvn-node-toolbar")!;
    expect(tb0.hidden).toBe(true);
    expect(dom.window.getComputedStyle(tb0).display).toBe("none");
    node!.dispatchEvent(new dom.window.MouseEvent("pointerover", { bubbles: true, clientX: 40, clientY: 40 }));
    expect(d.querySelectorAll(".cvn-win")).toHaveLength(0);
    expect(d.querySelectorAll("#cvn-guides line")).toHaveLength(0);
    await new Promise((r) => setTimeout(r, 100));
    const tb = d.querySelector<HTMLElement>("#cvn-node-toolbar")!;
    expect(tb.hidden).toBe(false);
    expect(dom.window.getComputedStyle(tb).display).toBe("flex");
    expect(tb.hidden).toBe(false);
    expect(tb.querySelectorAll("button").length).toBe(6);
    (tb.querySelector('[data-action="info"]') as HTMLButtonElement).click();
    expect(d.querySelector("#cvn-popover")).not.toBeNull();
    expect(d.querySelector("#cvn-popover .cdv-intent")).not.toBeNull();
    expect(d.querySelector("#cvn-popover .cdv-impl")).not.toBeNull();
    d.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    // P0-1 纯点击不启动 260ms 指针封印：点空白关闭未钉住窗
    const blank = targetSection.querySelector("svg")!;
    blank.dispatchEvent(new dom.window.MouseEvent("pointerdown", { bubbles: true, clientX: 5, clientY: 5 }));
    blank.dispatchEvent(new dom.window.MouseEvent("pointerup", { bubbles: true, clientX: 5, clientY: 5 }));
    blank.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, clientX: 5, clientY: 5 }));
    expect(d.querySelectorAll(".cvn-win")).toHaveLength(0);
    // P1-1 frame-hit 可点击进 clicked（不被 panning 封印吞掉）
    const data = (dom.window as unknown as { __DATA__: { docs: { key: string; frames?: unknown[]; view: { segments: object } }[] } }).__DATA__;
    const p1Doc = data.docs.find((x) => (x.frames?.length ?? 0) > 0 && Object.keys(x.view.segments).length > 0)!;
    const p1Btn = Array.from(buttons).find((b) => b.getAttribute("data-doc") === p1Doc.key)!;
    p1Btn.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    const p1Sec = Array.from(sections).find((s) => s.getAttribute("data-doc") === p1Doc.key)!;
    const frameHit = p1Sec.querySelector(".frame-hit[data-id]")!;
    expect(frameHit).not.toBeNull();
    frameHit.dispatchEvent(new dom.window.MouseEvent("pointerdown", { bubbles: true }));
    frameHit.dispatchEvent(new dom.window.MouseEvent("pointerup", { bubbles: true }));
    frameHit.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    expect(d.querySelector('.cvn-win[data-kind="frame"][data-state="clicked"]')).not.toBeNull();
    blank.dispatchEvent(new dom.window.MouseEvent("pointerdown", { bubbles: true, clientX: 5, clientY: 5 }));
    blank.dispatchEvent(new dom.window.MouseEvent("pointerup", { bubbles: true, clientX: 5, clientY: 5 }));
    blank.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, clientX: 5, clientY: 5 }));
    expect(d.querySelectorAll(".cvn-win")).toHaveLength(0);
    expect(d.querySelectorAll("#cvn-guides line")).toHaveLength(0);
    // P1-3 Alt+点段热区 → 整边窗
    const seg = p1Sec.querySelector(".seg-hit[data-id]")!;
    expect(seg).not.toBeNull();
    seg.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, altKey: true }));
    expect(d.querySelector('.cvn-win[data-kind="relation"]')).not.toBeNull();
    expect((dom.window as unknown as { __DATA__: { version: string } }).__DATA__.version).toBe(
      "covenant/viewer-data/v2",
    );
  });
});
