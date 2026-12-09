import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import type { ViewerDoc } from "../contract/viewer-data";
import { CanvasController } from "./canvas";
import { contentBounds } from "./canvas-culling";

function makeDoc(count = 2): ViewerDoc {
  const nodes: Record<string, { x: number; y: number; w: number; h: number }> = {};
  const els = [];
  for (let i = 0; i < count; i++) {
    const id = `n${i}`;
    nodes[id] = { x: 20 + i * 120, y: 20, w: 100, h: 40 };
    els.push({ id, kind: "container", name: id });
  }
  return {
    key: "d",
    docId: "d",
    viewId: "v.main",
    title: "D",
    view: {
      size: { width: 800, height: 600 },
      layout: { nodes },
      positions: Object.fromEntries(Object.entries(nodes).map(([id, n]) => [id, [n.x, n.y]])),
      contentBounds: { x: 0, y: 0, w: 800, h: 600 },
      viewport: { x: 0, y: 0, zoom: 1 },
      canvasMode: "free",
      anchors: { elements: {}, relations: {} },
      centers: { elements: {}, relations: {} },
      segments: {},
      frames: {},
      crossings: [],
      legend: [],
      labels: {},
    },
    elements: els,
    relations: [],
  } as unknown as ViewerDoc;
}

function makeEnv(count = 2): { dom: JSDOM; root: HTMLElement; svg: SVGSVGElement } {
  let groups = "";
  for (let i = 0; i < count; i++) groups += `<g class="node" data-id="n${i}"><rect x="${20 + i * 120}" y="20" width="100" height="40"/></g>`;
  const dom = new JSDOM(`<!doctype html><html><head></head><body><main id="app-main"><section class="doc"><svg viewBox="0 0 800 600">${groups}</svg></section></main></body></html>`, { url: "https://example.test/", pretendToBeVisual: true });
  const root = dom.window.document.getElementById("app-main") as HTMLElement;
  Object.defineProperty(root, "clientWidth", { value: 800, configurable: true });
  Object.defineProperty(root, "clientHeight", { value: 600, configurable: true });
  vi.stubGlobal("document", dom.window.document);
  vi.stubGlobal("window", dom.window);
  vi.stubGlobal("getComputedStyle", dom.window.getComputedStyle.bind(dom.window));
  vi.stubGlobal("MouseEvent", dom.window.MouseEvent);
  vi.stubGlobal("KeyboardEvent", dom.window.KeyboardEvent);
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => dom.window.setTimeout(() => cb(0), 0) as unknown as number);
  vi.stubGlobal("cancelAnimationFrame", (id: number) => dom.window.clearTimeout(id));
  return { dom, root, svg: dom.window.document.querySelector("svg") as unknown as SVGSVGElement };
}

describe("IC-1 无限画布", () => {
  let env: ReturnType<typeof makeEnv>;
  let canvas: CanvasController;
  let staged: unknown[];
  let changes: unknown[];
  beforeEach(() => {
    env = makeEnv();
    staged = [];
    changes = [];
    canvas = new CanvasController({
      root: env.root,
      stage: (_label, ops) => staged.push(ops),
      onChange: (v) => changes.push({ ...v }),
    });
    canvas.setDoc(makeDoc(), env.svg);
    canvas.reset();
    canvas.flush();
  });
  afterEach(() => {
    canvas.destroy();
    env.dom.window.close();
    vi.unstubAllGlobals();
  });
  const node = (id: string): Element => env.svg.querySelector(`.node[data-id="${id}"]`)!;
  const fire = (el: EventTarget, type: string, init: MouseEventInit = {}): void => {
    el.dispatchEvent(new env.dom.window.MouseEvent(type, { bubbles: true, ...init }));
  };

  it("screenToWorld/worldToScreen 往返一致，缩放以指针为锚点并夹取 0.05–8", () => {
    const w = canvas.screenToWorld(120, 80);
    const s = canvas.worldToScreen(w.x, w.y);
    expect(s.x).toBeCloseTo(120);
    expect(s.y).toBeCloseTo(80);
    const anchor = canvas.screenToWorld(100, 100);
    canvas.zoomAt(100, 100, 2);
    canvas.flush();
    expect(canvas.view.scale).toBe(2);
    const after = canvas.screenToWorld(100, 100);
    expect(after.x).toBeCloseTo(anchor.x);
    expect(after.y).toBeCloseTo(anchor.y);
    canvas.zoomAt(100, 100, 100);
    expect(canvas.view.scale).toBe(8);
    canvas.zoomAt(100, 100, 0.001);
    expect(canvas.view.scale).toBe(0.05);
  });

  it("Ctrl+0 复位 100%，Ctrl+1 适合内容", () => {
    canvas.zoomAt(100, 100, 3);
    canvas.flush();
    document.dispatchEvent(new env.dom.window.KeyboardEvent("keydown", { key: "0", ctrlKey: true, bubbles: true }));
    canvas.flush();
    expect(canvas.view.scale).toBe(1);
    expect((document.querySelector("#cvn-canvas-bar .canvas-pct") as HTMLElement).textContent).toBe("100%");
    document.dispatchEvent(new env.dom.window.KeyboardEvent("keydown", { key: "1", ctrlKey: true, bubbles: true }));
    canvas.flush();
    expect(canvas.view.scale).toBeLessThan(1);
    expect(canvas.view.scale).toBeGreaterThanOrEqual(0.05);
  });

  it("单击选中显示独立选中框；拖拽更新 pins 并生成 replace op", () => {
    fire(node("n0"), "pointerdown", { clientX: 30, clientY: 30, button: 0 });
    fire(node("n0"), "pointerup", { clientX: 30, clientY: 30 });
    expect(canvas.selected).toBe("n0");
    const sel = env.root.querySelector<HTMLElement>("#cvn-selection")!;
    expect(sel.hidden).toBe(false);
    fire(node("n0"), "pointerdown", { clientX: 30, clientY: 30, button: 0 });
    fire(document, "pointermove", { clientX: 70, clientY: 50 });
    expect(sel.style.left).not.toBe("");
    fire(document, "pointerup");
    expect(staged).toHaveLength(1);
    const op = (staged[0] as { op: string; path: string; value: number[] }[])[0]!;
    expect(op.op).toBe("replace");
    expect(op.path).toBe("/views/v.main/layout/pins/n0");
    expect(op.value).toEqual([60, 40]);
    expect(canvas.view.scale).toBe(1);
  });

  it("DELETE 选中元素生成 remove op，并清空选中框", () => {
    fire(node("n0"), "pointerdown", { clientX: 30, clientY: 30, button: 0 });
    fire(node("n0"), "pointerup");
    document.dispatchEvent(new env.dom.window.KeyboardEvent("keydown", { key: "Delete", bubbles: true }));
    const ops = staged[0] as { op: string; path: string }[];
    expect(ops[0]).toMatchObject({ op: "remove", path: "/elements/n0" });
    expect(canvas.selected).toBeNull();
    expect(node("n0").getAttribute("visibility")).toBe("hidden");
  });

  it("视口变化触发 onChange（浮层跟随入口）且 rAF 节流；>300 元素启用基础裁剪", () => {
    expect(changes.length).toBeGreaterThan(0);
    const before = changes.length;
    canvas.zoomAt(100, 100, 2);
    expect(changes.length).toBe(before);
    canvas.flush();
    expect(changes.length).toBeGreaterThan(before);
    canvas.select("n0");
    const sel = env.root.querySelector<HTMLElement>("#cvn-selection")!;
    const width = parseFloat(sel.style.width);
    canvas.zoomAt(0, 0, 4);
    canvas.flush();
    expect(parseFloat(sel.style.width)).toBeGreaterThan(width);
    const big = makeEnv(301);
    const bigCanvas = new CanvasController({ root: big.root, onChange: () => {} });
    bigCanvas.setDoc(makeDoc(301), big.svg);
    bigCanvas.flush();
    expect(bigCanvas.cullingEnabled).toBe(true);
    bigCanvas.view.tx = -100000;
    bigCanvas.view.ty = -100000;
    bigCanvas.flush();
    expect([...big.svg.querySelectorAll(".node")].some((n) => n.getAttribute("visibility") === "hidden")).toBe(true);
    bigCanvas.destroy();
    big.dom.window.close();
  });

  it("内容 bbox 与自由模式默认值", () => {
    expect(canvas.mode).toBe("free");
    const b = contentBounds(makeDoc());
    expect(b).toEqual({ x: 0, y: 0, w: 800, h: 600 });
    expect(document.querySelector("#cvn-canvas-bar")).not.toBeNull();
    expect(env.svg.style.transform).toContain("scale(1)");
  });

  it("P1-D1/D2/D3：大图首次适合内容、选中框 1:1、拖拽 100px 跟手、Ctrl+1/0", () => {
    const bigEnv = makeEnv();
    Object.defineProperty(bigEnv.root, "clientWidth", { value: 1006, configurable: true });
    Object.defineProperty(bigEnv.root, "clientHeight", { value: 540, configurable: true });
    const big = new CanvasController({ root: bigEnv.root, stage: (_l, ops) => staged.push(ops) });
    const d = makeDoc();
    d.view.contentBounds = { x: 0, y: 0, w: 1914, h: 1000 };
    d.view.layout.nodes.n0 = { x: 100, y: 100, w: 200, h: 100 };
    d.view.positions!.n0 = [100, 100];
    big.setDoc(d, bigEnv.svg);
    const fitScale = Math.min(1, Math.min((1006 - 48) / 1914, (540 - 48) / 1000));
    expect(big.view.scale).toBeCloseTo(fitScale, 2);
    big.select("n0");
    const box = bigEnv.root.querySelector<HTMLElement>("#cvn-selection")!;
    expect(parseFloat(box.style.width)).toBeCloseTo(200 * fitScale + 6, 1);
    const node = bigEnv.svg.querySelector(".node")!;
    node.dispatchEvent(new bigEnv.dom.window.MouseEvent("pointerdown", { bubbles: true, clientX: 10, clientY: 10, button: 0 }));
    document.dispatchEvent(new bigEnv.dom.window.MouseEvent("pointermove", { bubbles: true, clientX: 110, clientY: 10 }));
    document.dispatchEvent(new bigEnv.dom.window.MouseEvent("pointerup", { bubbles: true }));
    const op = (staged as { op: string; value: number[] }[][])[0]![0]!;
    expect(op.op).toBe("replace");
    expect(op.value[0]).toBeCloseTo(100 + 100 / fitScale, 1);
    document.dispatchEvent(new bigEnv.dom.window.KeyboardEvent("keydown", { key: "1", ctrlKey: true, bubbles: true }));
    big.flush();
    expect(big.view.scale).toBeCloseTo(fitScale, 2);
    document.dispatchEvent(new bigEnv.dom.window.KeyboardEvent("keydown", { key: "0", ctrlKey: true, bubbles: true }));
    big.flush();
    expect(big.view.scale).toBe(1);
    big.destroy();
    bigEnv.dom.window.close();
  });

  it("首次无保存视口自动适合；已有视口切回恢复；窄图保持 100%", () => {
    const first = new CanvasController({ root: env.root });
    const d = makeDoc();
    d.view.contentBounds = { x: 0, y: 0, w: 500, h: 300 };
    first.setDoc(d, env.svg);
    expect(first.view.scale).toBe(1);
    first.zoomAt(100, 100, 2);
    first.flush();
    const svg2 = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const d2 = makeDoc();
    d2.key = "d2";
    first.setDoc(d2, svg2);
    first.setDoc(d, env.svg);
    expect(first.view.scale).toBeCloseTo(2, 1);
    first.destroy();
  });
});
