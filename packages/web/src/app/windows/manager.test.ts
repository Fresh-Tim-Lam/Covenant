import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import type { ViewerDoc } from "../../contract/viewer-data";
import { WindowManager } from "../windows";

const wait = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function makeDoc(): ViewerDoc {
  return {
    key: "d",
    docId: "d",
    viewId: null,
    title: "D",
    view: {
      size: { width: 800, height: 600 },
      layout: {
        nodes: {
          n1: { x: 20, y: 20, w: 100, h: 40 },
          n2: { x: 200, y: 20, w: 100, h: 40 },
          n3: { x: 380, y: 20, w: 100, h: 40 },
        },
      },
      anchors: { elements: {}, relations: {} },
      centers: { elements: {}, relations: {} },
      segments: { r1: { points: [[20, 200], [200, 200], [380, 200]], segmentCount: 2 } },
      frames: {},
      crossings: [],
      legend: [],
      labels: {},
    },
    elements: [
      { id: "n1", kind: "service", name: "Node One", summary: "one" },
      { id: "n2", kind: "service", name: "Node Two", summary: "two" },
      { id: "n3", kind: "service", name: "Node Three", summary: "three" },
    ],
    relations: [{ id: "r1", kind: "calls", from: "n1", to: "n3", summary: "r1 summary" }],
  } as unknown as ViewerDoc;
}

function makeDom(): { dom: JSDOM; root: HTMLElement; svg: SVGSVGElement } {
  const html = `<main id="app-main"><section class="doc"><svg viewBox="0 0 800 600">
    <g class="node kind-service" data-id="n1"><rect x="20" y="20" width="100" height="40"/></g>
    <g class="node kind-service" data-id="n2"><rect x="200" y="20" width="100" height="40"/></g>
    <g class="node kind-service" data-id="n3"><rect x="380" y="20" width="100" height="40"/></g>
    <g class="edge" data-id="r1"><path d="M20 200 L380 200"/></g>
  </svg></section></main>`;
  const dom = new JSDOM(html, { url: "https://example.test/", pretendToBeVisual: true });
  vi.stubGlobal("document", dom.window.document);
  vi.stubGlobal("window", dom.window);
  vi.stubGlobal("getComputedStyle", dom.window.getComputedStyle.bind(dom.window));
  vi.stubGlobal("MouseEvent", dom.window.MouseEvent);
  vi.stubGlobal("KeyboardEvent", dom.window.KeyboardEvent);
  return {
    dom,
    root: dom.window.document.getElementById("app-main") as HTMLElement,
    svg: dom.window.document.querySelector("svg") as unknown as SVGSVGElement,
  };
}

function fire(el: Element | Document, type: string, opts: MouseEventInit = {}): void {
  el.dispatchEvent(new MouseEvent(type, { bubbles: true, ...opts }));
}

describe("M2 悬浮窗 W1–W12", () => {
  let env: ReturnType<typeof makeDom>;
  let manager: WindowManager;
  beforeEach(() => {
    env = makeDom();
    manager = new WindowManager({ root: env.root, doc: makeDoc(), svg: env.svg });
  });
  afterEach(() => {
    manager.destroy();
    env.dom.window.close();
    vi.unstubAllGlobals();
  });
  const node = (id: string): Element => env.root.querySelector(`.node[data-id="${id}"]`)!;

  it("W1 悬停立即开、移开 120ms 关、回窗取消关", async () => {
    fire(node("n1"), "pointerover", { clientX: 40, clientY: 40 });
    expect(manager.windowCount).toBe(1);
    fire(node("n1"), "pointerout");
    await wait(60);
    expect(manager.windowCount).toBe(1);
    await wait(80);
    expect(manager.windowCount).toBe(0);
  });

  it("W1/W12 边界振荡：120ms 内回同一对象不关窗、不换色", async () => {
    fire(node("n1"), "pointerover", { clientX: 40, clientY: 40 });
    const before = manager.getWindow("element", "n1")!;
    const color = before.color;
    fire(node("n1"), "pointerout");
    await wait(50);
    fire(node("n1"), "pointerover", { clientX: 40, clientY: 40 });
    await wait(100);
    expect(manager.windowCount).toBe(1);
    expect(manager.getWindow("element", "n1")!.color).toBe(color);
  });

  it("W1 指针进入窗口本体取消关闭", async () => {
    fire(node("n1"), "pointerover", { clientX: 40, clientY: 40 });
    const win = env.root.querySelector(".cvn-win") as HTMLElement;
    fire(node("n1"), "pointerout");
    fire(win, "pointerover", { clientX: 60, clientY: 60 });
    await wait(140);
    expect(manager.windowCount).toBe(1);
  });

  it("W2 hover 瞬态收敛；clicked 窗不受影响", async () => {
    fire(node("n1"), "pointerover", { clientX: 40, clientY: 40 });
    fire(node("n2"), "pointerover", { clientX: 220, clientY: 40 });
    expect(manager.getWindow("element", "n1")).toBeUndefined();
    expect(manager.getWindow("element", "n2")).toBeDefined();
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    fire(node("n2"), "pointerover", { clientX: 220, clientY: 40 });
    expect(manager.getWindow("element", "n1")).toBeDefined();
    expect(manager.getWindow("element", "n2")).toBeDefined();
  });

  it("W3 点击保留；点另一对象再开窗；同对象复用", async () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    fire(node("n1"), "pointerout");
    await wait(140);
    expect(manager.windowCount).toBe(1);
    fire(node("n2"), "click", { clientX: 220, clientY: 40 });
    expect(manager.windowCount).toBe(2);
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    expect(manager.windowCount).toBe(2);
  });

  it("W4 点空白只关未钉住窗；点窗口/侧栏不关", async () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    fire(node("n2"), "click", { clientX: 220, clientY: 40 });
    fire(env.root.querySelector('[data-target="n1"] .pin-btn')!, "click");
    fire(env.root.querySelector('[data-target="n1"] .insp-body')!, "click");
    expect(manager.windowCount).toBe(2);
    fire(document.body, "click");
    expect(manager.getWindow("element", "n2")).toBeUndefined();
    expect(manager.getWindow("element", "n1")).toBeDefined();
  });

  it("W5 📌 两态/空白/Esc 不关钉住；切图关闭所有并复位", () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    const pin = env.root.querySelector('[data-target="n1"] .pin-btn') as HTMLButtonElement;
    fire(pin, "click");
    expect(pin.getAttribute("aria-pressed")).toBe("true");
    expect(pin.classList.contains("on")).toBe(true);
    fire(document.body, "click");
    document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(manager.windowCount).toBe(1);
    fire(pin, "click");
    expect(pin.getAttribute("aria-pressed")).toBe("false");
    fire(document.body, "click");
    expect(manager.windowCount).toBe(0);
    fire(node("n2"), "click");
    manager.setDoc(makeDoc(), env.svg.cloneNode(true) as unknown as SVGSVGElement);
    expect(manager.windowCount).toBe(0);
  });

  it("W6 多窗：8 色不重复 + 18px 级联 + 引导线", () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    fire(node("n2"), "click", { clientX: 220, clientY: 40 });
    fire(node("n3"), "click", { clientX: 400, clientY: 40 });
    const wins = [...env.root.querySelectorAll(".cvn-win")] as HTMLElement[];
    expect(wins).toHaveLength(3);
    expect(new Set(wins.map((w) => w.getAttribute("data-color"))).size).toBe(3);
    const lefts = wins.map((w) => parseFloat(w.style.left));
    expect(lefts[1]).toBeGreaterThan(lefts[0]!);
    expect(lefts[2]).toBeGreaterThan(lefts[1]!);
    const zs = wins.map((w) => Number(w.style.zIndex));
    expect(zs[2]).toBeGreaterThan(zs[0]!);
    expect(env.root.querySelectorAll("#cvn-guides line")).toHaveLength(3);
  });

  it("W7 引导线锚点/拖窗实时更新", () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    const line = env.root.querySelector("#cvn-guides line")!;
    expect(line.getAttribute("x1")).toBe("70");
    expect(line.getAttribute("y1")).toBe("40");
    const head = env.root.querySelector(".cvn-win .insp-head") as HTMLElement;
    const before = line.getAttribute("x2");
    fire(head, "pointerdown", { clientX: 0, clientY: 0 });
    fire(document, "pointermove", { clientX: 30, clientY: 20 });
    expect(line.getAttribute("x2")).not.toBe(before);
    fire(document, "pointerup");
  });

  it("W8 拖拽允许出界；拖拽后 260ms 抑制 hover", async () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    const win = env.root.querySelector(".cvn-win") as HTMLElement;
    const head = win.querySelector(".insp-head") as HTMLElement;
    fire(head, "pointerdown", { clientX: 10, clientY: 10 });
    fire(document, "pointermove", { clientX: 1200, clientY: 900 });
    fire(document, "pointerup");
    expect(parseFloat(win.style.left)).toBeGreaterThan(800);
    fire(node("n2"), "pointerover", { clientX: 220, clientY: 40 });
    expect(manager.getWindow("element", "n2")).toBeUndefined();
    await wait(280);
    fire(node("n2"), "pointerover", { clientX: 220, clientY: 40 });
    expect(manager.getWindow("element", "n2")).toBeDefined();
  });

  it("W9 开窗夹取在视口内", () => {
    fire(node("n1"), "pointerover", { clientX: 5000, clientY: 5000 });
    const win = env.root.querySelector(".cvn-win") as HTMLElement;
    expect(parseFloat(win.style.left)).toBeLessThanOrEqual(800 - 360 - 8);
    expect(parseFloat(win.style.top)).toBeLessThanOrEqual(600 - 8);
  });

  it("W10 切图/关窗清理 DOM/引导线", () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    manager.setDoc(makeDoc(), env.svg.cloneNode(true) as unknown as SVGSVGElement);
    expect(env.root.querySelectorAll(".cvn-win")).toHaveLength(0);
    expect(env.root.querySelectorAll("#cvn-guides line")).toHaveLength(0);
    manager.destroy();
    expect(env.root.querySelector("#cvn-guides")).toBeNull();
  });

  it("W11 段热区注入/段窗/整边窗可并存", () => {
    expect(env.root.querySelectorAll(".edge .seg-hit")).toHaveLength(2);
    const seg0 = env.root.querySelector('.seg-hit[data-segment="0"]')!;
    const seg1 = env.root.querySelector('.seg-hit[data-segment="1"]')!;
    fire(seg0, "click", { clientX: 100, clientY: 200 });
    fire(seg1, "click", { clientX: 300, clientY: 200 });
    expect(manager.getWindow("segment", "r1", 0)).toBeDefined();
    expect(manager.getWindow("segment", "r1", 1)).toBeDefined();
    const edge = env.root.querySelector('.edge[data-id="r1"]')!;
    fire(edge, "click", { clientX: 100, clientY: 200 });
    expect(manager.getWindow("relation", "r1", null)).toBeDefined();
  });

  it("W12 关闭后 400ms 内重开复用颜色", async () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    const color = manager.getWindow("element", "n1")!.color;
    fire(env.root.querySelector('[data-target="n1"] .insp-close')!, "click");
    expect(manager.windowCount).toBe(0);
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    expect(manager.getWindow("element", "n1")!.color).toBe(color);
  });

  it("增强① 窗口本体跟随画布变换", () => {
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    const win = env.root.querySelector(".cvn-win") as HTMLElement;
    const left = parseFloat(win.style.left);
    const svg = env.svg as unknown as {
      getScreenCTM: () => { a: number; d: number; e: number; f: number };
      createSVGPoint: () => { x: number; y: number; matrixTransform: (m: unknown) => { x: number; y: number } };
    };
    svg.getScreenCTM = () => ({ a: 1, d: 1, e: 50, f: 20 });
    svg.createSVGPoint = () => {
      const p = {
        x: 0,
        y: 0,
        matrixTransform: (m: unknown) => {
          const mm = m as { e: number; f: number };
          return { x: p.x + mm.e, y: p.y + mm.f };
        },
      };
      return p;
    };
    manager.refreshFollow();
    expect(parseFloat(win.style.left)).toBe(left + 50);
  });

  it("P1-3 Alt+点段热区直达整边窗", () => {
    const seg = env.svg.querySelector('.seg-hit[data-id="r1"]')!;
    fire(seg, "click", { altKey: true });
    const rel = manager.getWindow("relation", "r1");
    expect(rel).toBeDefined();
    expect(rel!.segment).toBeNull();
    expect(rel!.kind).toBe("relation");
  });

  it("P1-3 段窗「查看整条关系」按钮直达整边窗", () => {
    const seg = env.svg.querySelector('.seg-hit[data-id="r1"]')!;
    fire(seg, "click");
    const btn = env.root.querySelector(".cvn-win .open-whole-edge");
    expect(btn).not.toBeNull();
    fire(btn!, "click");
    expect(manager.getWindow("relation", "r1")).toBeDefined();
  });

  it("P2-D4 elementWindows=false 不生成元素窗/引导线", () => {
    manager.destroy();
    const local = new WindowManager({ root: env.root, doc: makeDoc(), svg: env.svg, elementWindows: false });
    fire(node("n1"), "pointerover", { clientX: 40, clientY: 40 });
    fire(node("n1"), "click", { clientX: 40, clientY: 40 });
    expect(local.windowCount).toBe(0);
    expect(env.root.querySelectorAll("#cvn-guides line")).toHaveLength(0);
    local.destroy();
  });
});
