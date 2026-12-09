import { describe, expect, it } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import { loadShellData, loadShellInputs } from "./load-docs";
import { renderShell } from "./renderShell";

const pkg = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const root = resolve(pkg, "..", "..");

describe("M1b-2 shell：27 图分组/切换", () => {
  it("examples/arch 投影出 27 个 DocView（含 atom/swimlane）", () => {
    const inputs = loadShellInputs(root);
    expect(inputs).toHaveLength(27);
    expect(inputs.some((x) => x.doc.id === "atom/swimlane")).toBe(true);
    const data = loadShellData(root);
    expect(data.version).toBe("covenant/viewer-data/v2");
    expect(data.meta.docs).toBe(27);
    expect(data.docs.every((d) => typeof d.svg === "string" && d.svg.includes("<svg"))).toBe(true);
  });

  it("侧栏按 group 分组（组标题+固定顺序），标签沿用 doc title · view title", () => {
    const html = renderShell(loadShellData(root), { appScript: "void 0;" });
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    const d = dom.window.document;
    const groups = Array.from(d.querySelectorAll("#views .views-group-title")).map((x) => x.textContent);
    expect(groups).toEqual(["自身架构", "系统契约", "示例演示"]);
    expect(d.querySelectorAll("#views .views-doc")).toHaveLength(27);
    const self = d.querySelector('.views-doc[data-doc="covenant/self#v.main"]')!;
    expect(self.closest(".views-group")!.querySelector(".views-group-title")!.textContent).toBe("系统契约");
    expect(self.textContent).toContain("系统结构");
    const arch = d.querySelector('.views-doc[data-doc="covenant/self-architecture#v.main"]')!;
    expect(arch.closest(".views-group")!.querySelector(".views-group-title")!.textContent).toBe("自身架构");
  });

  it("annotations 投影含 at/target 与 open/ack 角标计数（M4b）", () => {
    const data = loadShellData(root);
    const anns = data.docs.flatMap((d) => d.annotations ?? []);
    expect(anns.length).toBeGreaterThan(0);
    expect(anns.every((a) => a.target && typeof a.id === "string")).toBe(true);
    expect(anns.some((a) => typeof a.at === "string")).toBe(true);
    const withCounts = data.docs.find((d) => Object.keys(d.annotationCounts ?? {}).length > 0);
    expect(withCounts).toBeDefined();
    expect(Object.values(withCounts!.annotationCounts!).every((n) => n > 0)).toBe(true);
  });

  it("IC-1 投影 positions/contentBounds/canvasMode（默认自由画布）", () => {
    const data = loadShellData(root);
    const d = data.docs.find((x) => Object.keys(x.view.positions ?? {}).length > 0)!;
    expect(d).toBeDefined();
    expect(d.view.canvasMode).toBe("free");
    expect(d.view.contentBounds).toBeTruthy();
    expect(d.view.positions![Object.keys(d.view.positions!)[0]!]).toHaveLength(2);
  });

  it("cdv/crossings 投影最小字段（M4c+d）", () => {
    const data = loadShellData(root);
    const withCdv = data.docs.find((d) => Object.keys(d.cdv?.elements ?? {}).length > 0);
    expect(withCdv).toBeDefined();
    const withCross = data.docs.find((d) => (d.crossings ?? []).length > 0);
    expect(withCross).toBeDefined();
  });

  it("legend 投影含 element shape/dash 与 relation 线型（M4a）", () => {
    const data = loadShellData(root);
    const entries = data.docs.flatMap((d) => d.legend ?? []);
    expect(entries.length).toBeGreaterThan(0);
    expect(entries.some((e) => e.type === "element" && typeof e.shape === "string")).toBe(true);
    expect(entries.some((e) => e.type === "relation")).toBe(true);
  });

  it("catalog 投影包含 shape/requiredProps/propEnums（M3a 表单来源）", () => {
    const data = loadShellData(root);
    const specs = data.docs.flatMap((d) => Object.values(d.catalog?.byKind ?? {}));
    expect(specs.length).toBeGreaterThan(0);
    expect(specs.every((s) => typeof s.shape === "string")).toBe(true);
    const withRequired = specs.find((s) => (s.requiredProps ?? []).length > 0)!;
    expect(withRequired.requiredProps!.length).toBeGreaterThan(0);
    const withEnums = specs.find((s) => Object.keys(s.propEnums ?? {}).length > 0)!;
    expect(Object.keys(withEnums.propEnums!).length).toBeGreaterThan(0);
  });

  it("renderShell 输出 27 section + 27 svg，无外部请求", () => {
    const html = renderShell(loadShellData(root), { appScript: "void 0;" });
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    const d = dom.window.document;
    expect(d.querySelectorAll("#app-main section.doc")).toHaveLength(27);
    expect(d.querySelectorAll("#app-main section.doc svg")).toHaveLength(27);
    expect(d.querySelectorAll("#views .views-doc").length).toBe(27);
    expect(html).not.toMatch(/<(script|link|img)[^>]+src=/);
    expect(html.match(/https?:\/\/(?!www\.w3\.org)[^"'\s)]+/g) ?? []).toEqual([]);
  });

  it("当前高亮 + 点击侧栏切换 section（含同 doc 多视图按钮）", () => {
    const html = renderShell(loadShellData(root), { appScript: "void 0;" });
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    const d = dom.window.document;
    const buttons = d.querySelectorAll<HTMLButtonElement>("#views .views-doc");
    const sections = d.querySelectorAll<HTMLElement>("#app-main section.doc");
    expect(buttons[0]!.classList.contains("on")).toBe(true);
    expect(buttons[0]!.getAttribute("aria-current")).toBe("true");
    const firstKey = buttons[0]!.getAttribute("data-doc")!;
    const firstSection = Array.from(sections).find((s) => s.getAttribute("data-doc") === firstKey)!;
    expect(firstSection.hidden).toBe(false);
    const selfBtns = Array.from(buttons).filter((b) => b.getAttribute("data-doc")!.startsWith("covenant/self#"));
    expect(selfBtns.length).toBe(5);
    const target = buttons[1]!;
    const targetKey = target.getAttribute("data-doc")!;
    target.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    expect(target.classList.contains("on")).toBe(true);
    expect(buttons[0]!.hasAttribute("aria-current")).toBe(false);
    expect(firstSection.hidden).toBe(true);
    const targetSection = Array.from(sections).find((s) => s.getAttribute("data-doc") === targetKey)!;
    expect(targetSection.hidden).toBe(false);
  });

  it("静态 SVG 与旧 dist（26 图）逐字节一致；新增 atom/swimlane 不在旧 dist", () => {
    const dist = join(root, "dist", "covenant.html");
    if (!existsSync(dist)) return;
    const oldHtml = readFileSync(dist, "utf8");
    const oldKeys = new Set(
      [...oldHtml.matchAll(/<section class="doc" data-doc="([^"]+)"/g)].map((m) => m[1]!),
    );
    const data = loadShellData(root);
    expect(oldKeys.size).toBe(26);
    expect(oldKeys.has("atom/swimlane#v.main")).toBe(false);
    for (const doc of data.docs) {
      if (!oldKeys.has(doc.key)) continue;
      expect(oldHtml, `${doc.key} 的 SVG 应与旧 dist 一致`).toContain(doc.svg!);
    }
    expect(data.docs.some((d) => d.key === "atom/swimlane#v.main")).toBe(true);
  });
});
