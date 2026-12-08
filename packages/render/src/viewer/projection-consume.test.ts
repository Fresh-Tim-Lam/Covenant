import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import type { CovenantDoc } from "@covenant/core";
import { layout } from "@covenant/layout";
import type { Projections } from "./projection";
import { renderSvg } from "../index";
import { renderHtml } from "../html";

/**
 * task-43：renderHtml 注入 namespace projection，CDV 双区按 intent/impl 分区；
 * 无 projection / 未知 kind 回退 script-cdv.ts 现状。
 */

function doc(): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/projection",
    profile: "c4-container@1",
    meta: { title: "projection", purpose: "p", non_goals: [] },
    elements: [
      {
        id: "e.a",
        kind: "container",
        name: "订单服务",
        summary: "做订单",
        tech: "TS",
        props: { story_points: 8 },
        impl_status: "partial",
        evidence: [{ kind: "code", path: "src/a.ts" }],
      },
      { id: "e.b", kind: "container", name: "支付服务", summary: "做支付", tech: "TS" },
    ],
    relations: [
      {
        id: "r.ab",
        kind: "calls",
        from: "e.a",
        to: "e.b",
        summary: "调支付",
        props: { duration: "ephemeral" },
        impl_status: "partial",
        evidence: [{ kind: "code", path: "src/ab.ts" }],
      },
    ],
    views: [{ id: "v.main", title: "主视图" }],
  };
}

function boot(projections?: Projections): { window: JSDOM["window"]; document: Document } {
  const d = doc();
  const l = layout(d);
  const html = renderHtml(
    [{ doc: d, svg: renderSvg(d, l, { showBadges: false }), layout: l }],
    projections ? { projections } : {},
  );
  const dom = new JSDOM(html, { runScripts: "dangerously", url: "https://example.test/" });
  return { window: dom.window, document: dom.window.document };
}

function click(w: JSDOM["window"], el: Element): void {
  el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
}

function dataDoc(d: Document): any {
  return JSON.parse(d.getElementById("covenant-data")!.textContent ?? "{}").docs[0];
}

function openElement(w: JSDOM["window"], d: Document, id = "e.a"): HTMLElement {
  const node = d.querySelector(`.node[data-id="${id}"]`);
  expect(node).not.toBeNull();
  click(w, node!);
  const win = d.querySelector('.cvn-win[data-kind="element"]') as HTMLElement | null;
  expect(win).not.toBeNull();
  return win!;
}

const PROJ: Projections = {
  container: {
    intent: ["summary", "tech", "props.story_points"],
    impl: ["impl_status", "evidence"],
    level: { container: "L2" },
  },
  calls: {
    intent: ["summary"],
    impl: ["impl_status", "evidence"],
    level: { calls: "L1" },
  },
};

describe("projection 注入（renderHtml → DATA.docs[*].projection）", () => {
  it("按文档出现 kind 过滤后注入 intent/impl/level", () => {
    const { document: d } = boot(PROJ);
    const proj = dataDoc(d).projection;
    expect(Object.keys(proj).sort()).toEqual(["calls", "container"]);
    expect(proj.container.intent).toEqual(["summary", "tech", "props.story_points"]);
    expect(proj.container.impl).toEqual(["impl_status", "evidence"]);
    expect(proj.container.level).toEqual({ container: "L2" });
  });

  it("不传 projections：DATA 无 projection 键（零行为变化）", () => {
    const { document: d } = boot();
    expect("projection" in dataDoc(d)).toBe(false);
  });

  it("未知 kind 被过滤（只注入文档实际 kind）", () => {
    const { document: d } = boot({ mystery: { intent: ["summary"], impl: [] }, container: { intent: ["summary"] } });
    const proj = dataDoc(d).projection;
    expect(proj.mystery).toBeUndefined();
    expect(proj.container).toEqual({ intent: ["summary"] });
  });
});

describe("CDV 双区按 projection 分区", () => {
  it("intent 字段进设计意图区，impl 字段进实现区，level 显示提示", () => {
    const { window: w, document: d } = boot(PROJ);
    const win = openElement(w, d);
    const intent = win.querySelector(".cdv-intent")!;
    const impl = win.querySelector(".cdv-impl")!;
    expect(intent.textContent).toContain("做订单");
    expect(intent.textContent).toContain("TS");
    expect(intent.textContent).toContain("story_points: 8");
    expect(intent.textContent).not.toContain("partial");
    expect(impl.textContent).toContain("partial");
    expect(impl.textContent).toContain("src/a.ts");
    expect(impl.textContent).toContain("L2");
    expect(impl.textContent).not.toContain("story_points");
  });

  it("显式 intent 字段可把 impl_status 搬到设计区（分区可逆）", () => {
    const { window: w, document: d } = boot({
      container: { intent: ["summary", "impl_status"], impl: ["evidence"] },
    });
    const win = openElement(w, d);
    expect(win.querySelector(".cdv-intent")!.textContent).toContain("partial");
    expect(win.querySelector(".cdv-impl")!.textContent).not.toContain("partial");
    expect(win.querySelector(".cdv-impl")!.textContent).toContain("src/a.ts");
  });

  it("无 projection 回退现状：props 仍在设计区、impl_status/evidence 在实现区、无 level 提示", () => {
    const { window: w, document: d } = boot();
    const win = openElement(w, d);
    const intent = win.querySelector(".cdv-intent")!;
    const impl = win.querySelector(".cdv-impl")!;
    expect(intent.textContent).toContain("story_points: 8");
    expect(impl.textContent).toContain("partial");
    expect(impl.textContent).toContain("src/a.ts");
    expect(win.querySelector(".cdv-level")).toBeNull();
  });

  it("未知 kind 安全回退（投影 map 不含该 kind 时保持现状）", () => {
    const { window: w, document: d } = boot({ mystery: { intent: ["summary"], impl: ["impl_status"] } });
    const win = openElement(w, d);
    expect(win.querySelector(".cdv-intent")!.textContent).toContain("story_points: 8");
    expect(win.querySelector(".cdv-impl")!.textContent).toContain("partial");
  });

  it("关系 projection 同样分区（calls: summary→intent，impl_status/evidence→impl）", () => {
    const { window: w, document: d } = boot(PROJ);
    const seg = d.querySelector('.edge[data-id="r.ab"] .seg-hit');
    expect(seg).not.toBeNull();
    click(w, seg!);
    const win = d.querySelector('.cvn-win[data-kind="relation"]') as HTMLElement;
    expect(win).not.toBeNull();
    expect(win.querySelector(".cdv-intent")!.textContent).toContain("调支付");
    expect(win.querySelector(".cdv-impl")!.textContent).toContain("partial");
    expect(win.querySelector(".cdv-impl")!.textContent).toContain("L1");
  });
});
