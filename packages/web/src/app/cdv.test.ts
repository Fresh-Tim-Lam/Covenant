import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import type { ViewerDoc } from "../contract/viewer-data";
import { CdvController, contactOf, crossingLines, dualZones } from "./cdv";
import { WindowManager } from "./windows";

function makeDoc(opts: { declared?: boolean; contact?: boolean; crossings?: boolean } = {}): ViewerDoc {
  return {
    key: "d",
    docId: "d",
    viewId: null,
    title: "D",
    projection: opts.declared
      ? {
          element: { intent: ["name", "summary"], impl: ["impl_status", "evidence"] },
          relation: { intent: ["kind", "summary"], impl: ["impl_status", "representation"] },
        }
      : undefined,
    cdv: {
      layer: "L1",
      includeClosed: false,
      elements: { "e.a": { props: { owner: "team-a" }, links: [{ kind: "doc", ref: "adr-1" }] } },
      relations: { "r.contact": { representation: "contact" } },
    },
    crossings: opts.crossings ? [{ relation: "r.line", frame: "f.z" }] : undefined,
    view: {
      size: { width: 800, height: 600 },
      layout: {
        nodes: {
          "e.a": { x: 20, y: 20, w: 100, h: 40 },
          "e.b": { x: 400, y: 20, w: 100, h: 40 },
        },
      },
      anchors: { elements: {}, relations: {} },
      centers: { elements: {}, relations: {} },
      segments: {
        "r.line": { points: [[100, 100], [300, 100], [400, 100]], segmentCount: 2 },
      },
      frames: { "f.z": { rect: { x: 10, y: 10, w: 300, h: 200 } } },
      crossings: opts.crossings ? [{ relation: "r.line", frame: "f.z" }] : undefined,
      legend: [],
      labels: {},
    },
    elements: [
      {
        id: "e.a",
        kind: "container",
        name: "A",
        summary: "S",
        tech: "TS",
        implStatus: "partial",
        evidence: [{ kind: "code", path: "a.ts" }],
      },
    ],
    relations: [
      { id: "r.line", kind: "calls", from: "e.a", to: "e.b", summary: "调用", representation: "line", implStatus: "implemented" },
      ...(opts.contact
        ? [{ id: "r.contact", kind: "relates", from: "e.a", to: "e.b", summary: "模块边界接触", representation: "contact" as const }]
        : []),
    ],
    frames: [{ id: "f.z", kind: "region", name: "区域 Z", members: ["e.a", "e.b"] }],
  } as unknown as ViewerDoc;
}

describe("M4c+d CDV 双区 / crossings / contact", () => {
  let dom: JSDOM;
  let ctrl: CdvController;
  beforeEach(() => {
    dom = new JSDOM("<!doctype html><html><head></head><body><svg></svg></body></html>", { url: "https://example.test/" });
    vi.stubGlobal("document", dom.window.document);
    vi.stubGlobal("window", dom.window);
    ctrl = new CdvController();
  });
  afterEach(() => {
    ctrl.destroy();
    dom.window.close();
    vi.unstubAllGlobals();
  });
  const svg = (): SVGSVGElement => document.querySelector("svg") as unknown as SVGSVGElement;

  it("双区：声明 projection.intent/impl 分区字段", () => {
    const zones = dualZones(makeDoc({ declared: true }), "element", "e.a");
    expect(zones.declared).toBe(true);
    expect(zones.intent.map(([k]) => k)).toEqual(["name", "summary"]);
    expect(zones.impl.map(([k]) => k)).toEqual(["impl_status", "evidence"]);
    const rel = dualZones(makeDoc({ declared: true }), "relation", "r.line");
    expect(rel.intent.map(([k]) => k)).toEqual(["kind", "summary"]);
    expect(rel.impl.map(([k]) => k)).toEqual(["impl_status", "representation"]);
  });

  it("双区：无声明回退 name/summary/tech + impl_status/evidence", () => {
    const zones = dualZones(makeDoc(), "element", "e.a");
    expect(zones.declared).toBe(false);
    expect(zones.intent.map(([k]) => k)).toEqual(["name", "summary", "tech"]);
    expect(zones.impl.map(([k]) => k)).toEqual(["impl_status", "evidence"]);
  });

  it("crossings 两向：关系穿边界名 / frame 被穿越 N 条", () => {
    const doc = makeDoc({ crossings: true });
    expect(crossingLines(doc, "relation", "r.line")).toEqual(["穿边界：区域 Z"]);
    expect(crossingLines(doc, "frame", "f.z")).toEqual(["被穿越：1 条关系"]);
    expect(crossingLines(makeDoc(), "relation", "r.line")).toEqual([]);
    expect(crossingLines(makeDoc(), "frame", "f.z")).toEqual([]);
  });

  it("contact 语义行 + 运行时双短刻线标记；已有静态 contact-mark 不重复", () => {
    const doc = makeDoc({ contact: true });
    expect(contactOf(doc, "r.contact")?.summary).toBe("模块边界接触");
    ctrl.setDoc(doc, svg());
    const marker = svg().querySelector('#cvn-contact-marks path[data-id="r.contact"]');
    expect(marker).not.toBeNull();
    expect(svg().querySelector('#cvn-frame-hits rect[data-id="f.z"]')).not.toBeNull();
    // 静态 SVG 已有 contact-mark → 跳过注入
    const staticSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const edge = document.createElementNS("http://www.w3.org/2000/svg", "g");
    edge.setAttribute("class", "edge");
    edge.setAttribute("data-id", "r.contact");
    const mark = document.createElementNS("http://www.w3.org/2000/svg", "path");
    mark.setAttribute("class", "contact-mark");
    edge.appendChild(mark);
    staticSvg.appendChild(edge);
    ctrl.setDoc(makeDoc({ contact: true }), staticSvg);
    expect(staticSvg.querySelectorAll("#cvn-contact-marks path").length).toBe(0);
  });

  it("窗口装饰：CDV 双区 + crossing 行 + contact 语义行", () => {
    ctrl.setDoc(makeDoc({ declared: true, contact: true, crossings: true }), svg());
    const win = document.createElement("div");
    win.innerHTML = '<div class="insp-body"></div>';
    ctrl.decorateWindow("relation", "r.line", null, win);
    expect(win.querySelector('[data-zone="intent"]')).not.toBeNull();
    expect(win.querySelector('[data-zone="impl"]')).not.toBeNull();
    expect(win.querySelector(".crossing-row")!.textContent).toContain("穿边界：区域 Z");
    const contactWin = document.createElement("div");
    contactWin.innerHTML = '<div class="insp-body"></div>';
    ctrl.decorateWindow("relation", "r.contact", null, contactWin);
    expect(contactWin.querySelector(".contact-semantic")!.textContent).toContain("接触");
    const frameWin = document.createElement("div");
    frameWin.innerHTML = '<div class="insp-body"></div>';
    ctrl.decorateWindow("frame", "f.z", null, frameWin);
    expect(frameWin.querySelector(".crossing-row")!.textContent).toContain("被穿越：1 条关系");
  });

  it("无 crossings/contact 零变化；切图清理 contact 标记", () => {
    const plain = makeDoc();
    ctrl.setDoc(plain, svg());
    expect(svg().querySelector("#cvn-contact-marks")).toBeNull();
    const win = document.createElement("div");
    win.innerHTML = '<div class="insp-body"></div>';
    ctrl.decorateWindow("relation", "r.line", null, win);
    expect(win.querySelector(".crossing-row")).toBeNull();
    expect(win.querySelector(".contact-semantic")).toBeNull();
    ctrl.setDoc(makeDoc({ contact: true }), svg());
    expect(svg().querySelector("#cvn-contact-marks")).not.toBeNull();
    ctrl.setDoc(makeDoc(), document.createElementNS("http://www.w3.org/2000/svg", "svg"));
    expect(svg().querySelector("#cvn-contact-marks")).toBeNull();
  });

  it("P1-3 Alt+点段热区 → 整边窗并显示穿边界行", () => {
    vi.stubGlobal("getComputedStyle", dom.window.getComputedStyle.bind(dom.window));
    const root = document.createElement("div");
    root.id = "app-main";
    const svgEl = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const edge = document.createElementNS("http://www.w3.org/2000/svg", "g");
    edge.setAttribute("class", "edge");
    edge.setAttribute("data-id", "r.line");
    svgEl.appendChild(edge);
    root.appendChild(svgEl);
    document.body.appendChild(root);
    const doc = makeDoc({ crossings: true });
    const mgr = new WindowManager({
      root,
      doc,
      svg: svgEl as unknown as SVGSVGElement,
      decorate: (kind, id, segment, el) => ctrl.decorateWindow(kind, id, segment, el),
    });
    ctrl.setDoc(doc, svgEl as unknown as SVGSVGElement);
    const seg = svgEl.querySelector('.seg-hit[data-id="r.line"]')!;
    expect(seg).not.toBeNull();
    seg.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true, altKey: true }));
    const relationWin = document.querySelector('.cvn-win[data-kind="relation"]')!;
    expect(relationWin).not.toBeNull();
    expect(relationWin.querySelector(".crossing-row")!.textContent).toContain("穿边界");
    mgr.destroy();
    root.remove();
  });
});
