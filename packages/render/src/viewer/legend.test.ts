import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import type { CovenantDoc } from "@covenant/core";
import { layout } from "@covenant/layout";
import { renderSvg } from "../index";
import { renderHtml } from "../html";

/** G4 图例：按文档出现 kind 派生、形状/线型、折叠、无元素零变化。 */

function doc(): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/legend",
    profile: "c4-container@1",
    meta: { title: "legend", purpose: "p", non_goals: [] },
    elements: [
      { id: "e.a", kind: "container", name: "A", summary: "a", tech: "TS" },
      { id: "e.b", kind: "datastore", name: "B", summary: "b", tech: "PG", props: { storage_kind: "rdbms" } },
      { id: "e.c", kind: "external-system", name: "C", summary: "c" },
    ],
    relations: [
      { id: "r.ab", kind: "calls", from: "e.a", to: "e.b", summary: "调", impl_status: "partial" },
      { id: "r.ac", kind: "relates", from: "e.a", to: "e.c", summary: "接触", representation: "contact" },
    ],
    views: [{ id: "v.main", title: "主视图" }],
  };
}

function htmlOf(d: CovenantDoc): string {
  const l = layout(d);
  return renderHtml([{ doc: d, svg: renderSvg(d, l, { showBadges: false }), layout: l }]);
}

function boot(d = doc()): { window: JSDOM["window"]; document: Document } {
  const dom = new JSDOM(htmlOf(d), { runScripts: "dangerously", url: "https://example.test/" });
  return { window: dom.window, document: dom.window.document };
}

function dataDoc(d: Document): any {
  return JSON.parse(d.getElementById("covenant-data")!.textContent ?? "{}").docs[0];
}

function legendItems(d: Document): Element[] {
  return Array.from(d.querySelectorAll("#cvn-legend .cvn-legend-item"));
}

describe("G4 legend 派生", () => {
  it("按 element/relation 实际出现 kind 生成条目，稳定排序，无重复", () => {
    const { document: d } = boot();
    const legend = dataDoc(d).legend;
    expect(legend.map((e: any) => `${e.type}:${e.kind}`)).toEqual([
      "element:container",
      "element:datastore",
      "element:external-system",
      "relation:calls",
      "relation:relates",
    ]);
    expect(legend.find((e: any) => e.kind === "datastore").shape).toBe("cylinder");
    expect(legend.find((e: any) => e.kind === "datastore").dash).toBe("6 3");
    expect(legend.find((e: any) => e.kind === "calls").dash).toBe("7 4");
    expect(legend.find((e: any) => e.kind === "relates").dash).toBe("contact");
  });

  it("无元素时省略 legend 且不渲染容器", () => {
    const d = doc();
    d.elements = [];
    d.relations = [];
    const { document: dd } = boot(d);
    expect("legend" in dataDoc(dd)).toBe(false);
    expect(dd.getElementById("cvn-legend")).toBeNull();
  });

  it("未知 profile：仍按 kind 出条目，无 shape/dash（回退 kind 原文）", () => {
    const d = doc();
    d.profile = "mystery@9";
    const { document: dd } = boot(d);
    const legend = dataDoc(dd).legend;
    expect(legend.length).toBe(5);
    expect(legend[0]).toMatchObject({ kind: "container", type: "element", label: "container" });
    expect(legend[0].shape).toBeUndefined();
    expect(legend.find((e: any) => e.kind === "calls").dash).toBe("");
    const item = dd.querySelector('#cvn-legend .cvn-legend-item[data-kind="container"]')!;
    expect(item).not.toBeNull();
    expect(item.textContent).toContain("container");
  });
});

describe("G4 legend viewer 容器", () => {
  it("显示形状图标 + kind 名称 + 关系线型（实线/虚线/contact）", () => {
    const { document: d } = boot();
    expect(d.getElementById("cvn-legend")).not.toBeNull();
    const items = legendItems(d);
    expect(items).toHaveLength(5);
    const datastore = d.querySelector('#cvn-legend .cvn-legend-item[data-kind="datastore"]')!;
    expect(datastore.querySelector(".lg-shape")).not.toBeNull();
    expect(datastore.textContent).toContain("datastore");
    expect(datastore.querySelector('[stroke-dasharray="6 3"]')).not.toBeNull();
    const calls = d.querySelector('#cvn-legend .cvn-legend-item[data-kind="calls"]')!;
    expect(calls.querySelector(".lg-line")).not.toBeNull();
    expect(calls.querySelector('[stroke-dasharray="7 4"]')).not.toBeNull();
    const relates = d.querySelector('#cvn-legend .cvn-legend-item[data-kind="relates"]')!;
    expect(relates.querySelector(".lg-contact")).not.toBeNull();
  });

  it("点击标题折叠/展开，并写入 localStorage", () => {
    const { window: w, document: d } = boot();
    const el = d.getElementById("cvn-legend")!;
    const title = d.querySelector("#cvn-legend .cvn-legend-title")!;
    expect(el.classList.contains("cvn-legend-collapsed")).toBe(false);
    title.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    expect(el.classList.contains("cvn-legend-collapsed")).toBe(true);
    expect(w.localStorage.getItem("covenant:viewer:legend")).toBe("off");
    expect(d.querySelector("#cvn-legend .lg-arrow")!.textContent).toBe("▸");
    title.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
    expect(el.classList.contains("cvn-legend-collapsed")).toBe(false);
    expect(w.localStorage.getItem("covenant:viewer:legend")).toBe("on");
  });
});
