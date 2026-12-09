import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import type { ViewerDoc, ViewerLegendEntry } from "../contract/viewer-data";
import { LegendController, legendEntries } from "./legend";

function doc(legend?: ViewerLegendEntry[]): ViewerDoc {
  return {
    key: "d",
    docId: "d",
    viewId: null,
    title: "D",
    legend,
    view: {
      size: { width: 800, height: 600 },
      layout: { nodes: {} },
      anchors: { elements: {}, relations: {} },
      centers: { elements: {}, relations: {} },
      segments: {},
      frames: {},
      crossings: [],
      legend,
      labels: {},
    },
    elements: [],
    relations: [],
  } as unknown as ViewerDoc;
}

const LEGEND: ViewerLegendEntry[] = [
  { kind: "container", type: "element", shape: "rounded-box", label: "container" },
  { kind: "datastore", type: "element", shape: "cylinder", dash: "6 3", label: "datastore" },
  { kind: "calls", type: "relation", dash: "7 4", label: "calls" },
  { kind: "relates", type: "relation", dash: "contact", label: "relates" },
];

describe("M4a 图例", () => {
  let dom: JSDOM;
  let legend: LegendController;
  beforeEach(() => {
    dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://example.test/" });
    vi.stubGlobal("document", dom.window.document);
    vi.stubGlobal("window", dom.window);
    vi.stubGlobal("localStorage", dom.window.localStorage);
    vi.stubGlobal("MouseEvent", dom.window.MouseEvent);
    legend = new LegendController();
  });
  afterEach(() => {
    legend.destroy();
    dom.window.close();
    vi.unstubAllGlobals();
  });

  it("条目与文档 legend 一致：形状图标 + kind + 线型", () => {
    legend.setDoc(doc(LEGEND));
    const el = document.getElementById("cvn-legend")!;
    expect(el).not.toBeNull();
    expect(legend.itemCount).toBe(4);
    expect([...el.querySelectorAll(".cvn-legend-item")].map((x) => x.getAttribute("data-kind"))).toEqual([
      "container",
      "datastore",
      "calls",
      "relates",
    ]);
    const datastore = el.querySelector('[data-kind="datastore"]')!;
    expect(datastore.querySelector(".lg-shape")).not.toBeNull();
    expect(datastore.querySelector('[stroke-dasharray="6 3"]')).not.toBeNull();
    const calls = el.querySelector('[data-kind="calls"]')!;
    expect(calls.querySelector(".lg-line")).not.toBeNull();
    expect(calls.querySelector('[stroke-dasharray="7 4"]')).not.toBeNull();
    expect(el.querySelector('[data-kind="relates"] .lg-contact')).not.toBeNull();
  });

  it("标题折叠/展开并持久化 localStorage", () => {
    legend.setDoc(doc(LEGEND));
    const el = document.getElementById("cvn-legend")!;
    const title = el.querySelector(".cvn-legend-title")!;
    expect(el.classList.contains("cvn-legend-collapsed")).toBe(false);
    title.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    expect(el.classList.contains("cvn-legend-collapsed")).toBe(true);
    expect(dom.window.localStorage.getItem("covenant:viewer:legend")).toBe("off");
    expect(el.querySelector(".lg-arrow")!.textContent).toBe("▸");
    title.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    expect(el.classList.contains("cvn-legend-collapsed")).toBe(false);
    expect(dom.window.localStorage.getItem("covenant:viewer:legend")).toBe("on");
  });

  it("折叠状态跨实例持久化", () => {
    dom.window.localStorage.setItem("covenant:viewer:legend", "off");
    legend.setDoc(doc(LEGEND));
    expect(legend.container!.classList.contains("cvn-legend-collapsed")).toBe(true);
    const next = new LegendController();
    next.setDoc(doc(LEGEND));
    expect(next.container!.classList.contains("cvn-legend-collapsed")).toBe(true);
    next.destroy();
  });

  it("切图刷新条目；无 legend 时移除容器（零变化）", () => {
    legend.setDoc(doc(LEGEND));
    expect(legend.itemCount).toBe(4);
    legend.setDoc(doc([{ kind: "container", type: "element", shape: "box", label: "only" }]));
    expect(legend.itemCount).toBe(1);
    expect(document.querySelector('[data-kind="container"]')).not.toBeNull();
    legend.setDoc(doc([]));
    expect(document.getElementById("cvn-legend")).toBeNull();
    expect(legend.container).toBeNull();
    expect(legend.itemCount).toBe(0);
  });

  it("初始无 legend 不插入容器，也兼容 view.legend 回退", () => {
    legend.setDoc(doc([]));
    expect(document.getElementById("cvn-legend")).toBeNull();
    const fallback = doc();
    fallback.legend = undefined;
    fallback.view.legend = LEGEND;
    expect(legendEntries(fallback)).toHaveLength(4);
    legend.setDoc(fallback);
    expect(legend.itemCount).toBe(4);
  });
});
