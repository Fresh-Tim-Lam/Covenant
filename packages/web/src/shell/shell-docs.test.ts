import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { loadShellData, loadShellInputs } from "./load-docs";
import { renderShell } from "./renderShell";

const pkg = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const root = resolve(pkg, "..", "..");

describe("M1b-1 shell：26 图接入", () => {
  it("examples/arch 投影出 26 个 DocView（基线排除 atom/swimlane）", () => {
    const inputs = loadShellInputs(root);
    expect(inputs).toHaveLength(26);
    expect(inputs.some((x) => x.doc.id === "atom/swimlane")).toBe(false);
    const data = loadShellData(root);
    expect(data.version).toBe("covenant/viewer-data/v2");
    expect(data.meta.docs).toBe(26);
    expect(data.docs.every((d) => typeof d.svg === "string" && d.svg.includes("<svg"))).toBe(true);
  });

  it("renderShell 输出 26 section + 26 侧栏按钮 + 内嵌 svg，无外部请求", () => {
    const html = renderShell(loadShellData(root), { appScript: "void 0;" });
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    const d = dom.window.document;
    expect(d.querySelectorAll('#app-main section.doc')).toHaveLength(26);
    expect(d.querySelectorAll('#views .views-doc')).toHaveLength(26);
    expect(d.querySelectorAll('#app-main section.doc svg')).toHaveLength(26);
    expect(html).not.toMatch(/<(script|link|img)[^>]+src=/);
    expect(html.match(/https?:\/\/(?!www\.w3\.org)[^"'\s)]+/g) ?? []).toEqual([]);
    expect(d.querySelectorAll('#app-main section.doc')[0]!.hasAttribute("hidden")).toBe(false);
    expect(d.querySelectorAll('#app-main section.doc')[1]!.hasAttribute("hidden")).toBe(true);
  });

  it("点侧栏按钮切换 section", () => {
    const html = renderShell(loadShellData(root), { appScript: "void 0;" });
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    const d = dom.window.document;
    const buttons = d.querySelectorAll<HTMLButtonElement>("#views .views-doc");
    const sections = d.querySelectorAll<HTMLElement>("#app-main section.doc");
    buttons[1]!.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    expect(buttons[1]!.classList.contains("on")).toBe(true);
    expect(sections[0]!.hidden).toBe(true);
    expect(sections[1]!.hidden).toBe(false);
  });

  it("静态 SVG 与现有 dist 逐字节一致（dist 存在时）", () => {
    const dist = join(root, "dist", "covenant.html");
    if (!existsSync(dist)) return;
    const oldHtml = readFileSync(dist, "utf8");
    const data = loadShellData(root);
    for (const doc of data.docs) {
      expect(oldHtml, `${doc.key} 的 SVG 应与旧 dist 一致`).toContain(doc.svg!);
    }
  });
});
