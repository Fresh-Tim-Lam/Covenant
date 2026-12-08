import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import type { CovenantDoc } from "@covenant/core";
import { layout } from "@covenant/layout";
import { renderSvg } from "../index";
import { renderHtml } from "../html";

/** G5 crossings：line 段 ∩ frame 边界 → DATA.crossings + 关系/frame 窗口显示。 */

function doc(): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/crossings",
    profile: "c4-container@1",
    meta: { title: "crossings", purpose: "p", non_goals: [] },
    elements: [
      { id: "e.a", kind: "container", name: "外部 A", summary: "a", tech: "TS" },
      { id: "e.b", kind: "container", name: "域内 B", summary: "b", tech: "TS" },
      { id: "e.c", kind: "container", name: "域内 C", summary: "c", tech: "TS" },
    ],
    frames: [{ id: "f.core", kind: "zone", name: "核心域", members: ["e.b", "e.c"] }],
    relations: [
      { id: "r.ac", kind: "calls", from: "e.a", to: "e.c", summary: "跨边界调用" },
      { id: "r.bc", kind: "calls", from: "e.b", to: "e.c", summary: "域内调用" },
      { id: "r.ab", kind: "calls", from: "e.a", to: "e.b", summary: "接触关系", representation: "contact" },
    ],
    views: [{ id: "v.main", title: "主视图" }],
  };
}

function boot(): { window: JSDOM["window"]; document: Document } {
  const d = doc();
  const l = layout(d);
  const html = renderHtml([{ doc: d, svg: renderSvg(d, l, { showBadges: false }), layout: l }]);
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
  return { window: dom.window, document: dom.window.document };
}

function click(w: JSDOM["window"], el: Element): void {
  el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
}

function dataDoc(d: Document): any {
  return JSON.parse(d.getElementById("covenant-data")!.textContent ?? "{}").docs[0];
}

function openRelation(w: JSDOM["window"], d: Document, id: string): HTMLElement {
  const hit = d.querySelector(`.edge[data-id="${id}"] .seg-hit`);
  expect(hit, `关系 ${id} 应有段热区`).not.toBeNull();
  click(w, hit!);
  const win = d.querySelector('.cvn-win[data-kind="relation"]') as HTMLElement | null;
  expect(win).not.toBeNull();
  return win!;
}

describe("G5 crossings 投影（DATA.docs[*].crossings）", () => {
  it("跨 frame 边界的 line 关系产生记录；域内/contact 不产生", () => {
    const { document: d } = boot();
    const crossings = dataDoc(d).crossings as { relation: string; frame: string }[];
    expect(crossings).toContainEqual({ relation: "r.ac", frame: "f.core" });
    expect(crossings.some((c) => c.relation === "r.bc")).toBe(false);
    expect(crossings.some((c) => c.relation === "r.ab")).toBe(false);
  });

  it("无 frame 的文档不注入 crossings（零变化）", () => {
    const d = doc();
    delete d.frames;
    const l = layout(d);
    const html = renderHtml([{ doc: d, svg: renderSvg(d, l, { showBadges: false }), layout: l }]);
    const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
    const data = JSON.parse(dom.window.document.getElementById("covenant-data")!.textContent ?? "{}");
    expect("crossings" in data.docs[0]).toBe(false);
  });
});

describe("G5 crossings viewer 显示", () => {
  it("关系窗口显示「穿边界：核心域」；无穿越关系不显示", () => {
    const { window: w, document: d } = boot();
    const ac = openRelation(w, d, "r.ac");
    expect(ac.textContent).toContain("穿边界");
    expect(ac.textContent).toContain("核心域");
    click(w, d.querySelector('.insp-close')!);
    const bc = openRelation(w, d, "r.bc");
    expect(bc.textContent).not.toContain("穿边界");
  });

  it("contact 关系不产生/不显示 crossings", () => {
    const { window: w, document: d } = boot();
    const contact = d.querySelector('.edge.contact[data-id="r.ab"] .contact-hit');
    click(w, contact!);
    const win = d.querySelector('.cvn-win[data-kind="relation"]') as HTMLElement;
    expect(win).not.toBeNull();
    expect(win.textContent).not.toContain("穿边界");
  });

  it("frame 窗口显示被穿越关系数", () => {
    const { window: w, document: d } = boot();
    const hit = d.querySelector(".frame-hit");
    expect(hit).not.toBeNull();
    click(w, hit!);
    const win = d.querySelector('.cvn-win[data-kind="frame"]') as HTMLElement;
    expect(win).not.toBeNull();
    expect(win.textContent).toContain("被穿越");
    expect(win.textContent).toContain("1 条关系");
  });
});
