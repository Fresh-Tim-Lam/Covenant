import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import type { CovenantDoc } from "@covenant/core";
import { layout } from "@covenant/layout";
import { renderSvg } from "../index";
import { renderHtml } from "../html";
import type { DocView } from "../html";

function atomsDoc(): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/atoms",
    profile: "c4-container@1",
    meta: { title: "原子交互", purpose: "p", non_goals: [] },
    elements: [
      { id: "e.a", kind: "container", name: "A", summary: "a", tech: "ts" },
      { id: "e.b", kind: "container", name: "B", summary: "b", tech: "ts" },
      { id: "e.c", kind: "datastore", name: "C", summary: "c", tech: "pg", props: { storage_kind: "rdbms" } },
    ],
    relations: [
      { id: "r.ab", kind: "calls", from: "e.a", to: "e.b", summary: "ab" },
      { id: "r.bc", kind: "writes", from: "e.b", to: "e.c", summary: "bc" },
      { id: "r.ca", kind: "reads", from: "e.c", to: "e.a", summary: "ca" },
    ],
    frames: [{ id: "f.one", kind: "boundary", name: "信任边界", members: ["e.b", "e.c"] }],
    annotations: [
      {
        id: "a.01JATOMFRAME000001",
        target: { kind: "frame", id: "f.one" },
        type: "risk",
        severity: "high",
        title: "框级批注",
        status: "open",
        author: "human:lily",
        created: "2026-12-08T00:00:00+08:00",
      },
    ],
    views: [{ id: "v.main", title: "主视图" }],
  };
}

function junctionDoc(): CovenantDoc {
  const pins = { "e.a": [40, 40] as [number, number], "e.b": [320, 40] as [number, number] };
  return {
    covenant: "0.1",
    id: "t/junction",
    profile: "c4-container@1",
    meta: { title: "接线点", purpose: "p", non_goals: [] },
    elements: [
      { id: "e.a", kind: "container", name: "A", summary: "a", tech: "ts" },
      { id: "e.b", kind: "container", name: "B", summary: "b", tech: "ts" },
    ],
    relations: [{ id: "r.ab", kind: "calls", from: "e.a", to: "e.b", summary: "ab" }],
    views: [{ id: "v.j", title: "接线点视图", present: { node_style: "junction" }, layout: { pins } }],
  };
}

function htmlOf(d: CovenantDoc): string {
  const l = layout(d);
  const view = (d.views ?? [])[0];
  const docView: DocView = {
    doc: d,
    svg: renderSvg(d, l, { showBadges: false, view }),
    layout: l,
    viewId: view?.id,
    viewTitle: view?.title,
  };
  return renderHtml([docView]);
}

function openHtml(d: CovenantDoc): { window: JSDOM["window"]; document: Document } {
  const dom = new JSDOM(htmlOf(d), { runScripts: "dangerously", url: "https://example.test/" });
  return { window: dom.window, document: dom.window.document };
}

function click(window: JSDOM["window"], el: Element, init: MouseEventInit = {}): void {
  el.dispatchEvent(new window.MouseEvent("click", { bubbles: true, cancelable: true, ...init }));
}

function win(document: Document, kind: string): HTMLElement | null {
  return document.querySelector(`.cvn-win[data-kind="${kind}"]`);
}

describe("P0-1 整边/段两级选择", () => {
  it("2 点边（junction）单击段热区默认开整边窗口（无 data-segment）", () => {
    const { window, document } = openHtml(junctionDoc());
    const hit = document.querySelector(".edge[data-id='r.ab'] .seg-hit");
    expect(hit).not.toBeNull();
    click(window, hit!);
    const w = win(document, "relation");
    expect(w).not.toBeNull();
    expect(w!.hasAttribute("data-segment")).toBe(false);
  });

  it("多段边单击段热区仍开段窗（不回归）", () => {
    const { window, document } = openHtml(atomsDoc());
    const segHit = document.querySelector(".edge[data-id='r.ca'] .seg-hit[data-seg='1']");
    expect(segHit).not.toBeNull();
    click(window, segHit!);
    const w = win(document, "relation");
    expect(w).not.toBeNull();
    expect(w!.getAttribute("data-segment")).toBe("1");
  });

  it("多段边 Alt+点击段热区直达整边窗口", () => {
    const { window, document } = openHtml(atomsDoc());
    const segHit = document.querySelector(".edge[data-id='r.ca'] .seg-hit[data-seg='0']");
    click(window, segHit!, { altKey: true });
    const w = win(document, "relation");
    expect(w).not.toBeNull();
    expect(w!.hasAttribute("data-segment")).toBe(false);
  });
});

describe("P0-2 边标签可点选", () => {
  it("运行时给 edge-label 绑定 data-id/pointer-events，点击开整边窗口", () => {
    const { window, document } = openHtml(atomsDoc());
    const label = document.querySelector("text.edge-label");
    expect(label).not.toBeNull();
    expect(label!.getAttribute("data-atom-bound")).toBe("1");
    expect(label!.getAttribute("data-id")).toBeTruthy();
    expect((label as SVGTextElement).style.pointerEvents).toBe("all");
    click(window, label!);
    const w = win(document, "relation");
    expect(w).not.toBeNull();
    expect(w!.hasAttribute("data-segment")).toBe(false);
  });
});

describe("P0-3 frame 只读选择/批注", () => {
  it("构建期投影 frame bounds，运行时注入透明命中带（静态 SVG 无 frame-hit）", () => {
    const { document } = openHtml(atomsDoc());
    const hits = document.querySelectorAll(".frame-hit");
    expect(hits).toHaveLength(1);
    const hit = hits[0] as SVGRectElement;
    expect(hit.getAttribute("data-frame")).toBe("f.one");
    expect(hit.getAttribute("fill")).toBe("none");
    expect(hit.getAttribute("stroke")).toBe("transparent");
    expect(hit.getAttribute("pointer-events")).toBe("stroke");
    // 静态 SVG 内不得有 frame-hit（golden 零 diff 的运行时保证）
    const d0 = atomsDoc();
    const l0 = layout(d0);
    const staticSvg = renderSvg(d0, l0, { showBadges: false, view: (d0.views ?? [])[0] });
    expect(staticSvg).not.toContain("frame-hit");
  });

  it("点击 frame 边界开 frame 窗口；内部点击不选 frame（穿透）", () => {
    const { window, document } = openHtml(atomsDoc());
    const frameWin = win(document, "frame");
    expect(frameWin).toBeNull();
    // 内部静态 frame rect 无监听：模拟点内部 → 不产生 frame 窗口
    const frameRect = document.querySelector("g.frame > rect");
    expect(frameRect).not.toBeNull();
    click(window, frameRect!);
    expect(win(document, "frame")).toBeNull();
    // 边界命中带 → frame 窗口
    click(window, document.querySelector(".frame-hit")!);
    const w = win(document, "frame");
    expect(w).not.toBeNull();
    expect(w!.textContent).toContain("框 · f.one");
    expect(w!.textContent).toContain("框级批注");
  });

  it("frame 窗口可新增批注（target.kind=frame）并出现 frame 角标", () => {
    const { window, document } = openHtml(atomsDoc());
    click(window, document.querySelector(".frame-hit")!);
    const w = win(document, "frame")!;
    click(window, w.querySelector(".ann-form-toggle")!);
    const title = w.querySelector("#f-title") as HTMLInputElement;
    expect(title).not.toBeNull();
    title.value = "框边界风险";
    click(window, w.querySelector("#f-submit")!);
    const store = window.localStorage.getItem("covenant:viewer:v1") ?? "";
    expect(store).toContain('"kind":"frame"');
    expect(store).toContain('"id":"f.one"');
    expect(store).toContain("框边界风险");
    expect(document.querySelector('#cvn-badges circle[data-kind="frame"]')).not.toBeNull();
  });

  it("frame 角标也可点开 frame 窗口（P0-1 边角标入口同款）", () => {
    const { window, document } = openHtml(atomsDoc());
    const badge = document.querySelector('#cvn-badges circle[data-kind="frame"]');
    expect(badge).not.toBeNull();
    click(window, badge!);
    expect(win(document, "frame")).not.toBeNull();
  });
});
