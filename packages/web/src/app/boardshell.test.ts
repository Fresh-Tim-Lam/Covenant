import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { JSDOM } from "jsdom";
import type { ViewerData, ViewerDoc } from "../contract/viewer-data";
import { AnnotationController } from "./annotations";
import { CanvasController } from "./canvas";
import { ChromeController } from "./chrome";
import { EditorController } from "./editor";
import { NodeToolbar } from "./toolbar";

const catalog = {
  profileRef: "test-profile",
  kinds: ["container", "datastore"],
  byKind: {
    container: { shape: "box", required: ["name"], requiredProps: ["name"], propEnums: { status: ["on", "off"] }, defaults: { status: "on" } },
    datastore: { shape: "cylinder", required: ["name"], requiredProps: ["name"], defaults: {} },
  },
};

function makeDoc(): ViewerDoc {
  return {
    key: "d",
    docId: "d",
    viewId: "v.main",
    title: "测试图",
    catalog,
    annotationCounts: { "element|e.a|": 2 },
    view: {
      size: { width: 800, height: 600 },
      layout: { nodes: { "e.a": { x: 100, y: 100, w: 120, h: 60 } } },
      positions: { "e.a": [100, 100] },
      contentBounds: { x: 0, y: 0, w: 500, h: 300 },
      anchors: { elements: {}, relations: {} },
      centers: { elements: {}, relations: {} },
      segments: {},
      frames: {},
      crossings: [],
      legend: [],
      labels: {},
    },
    elements: [{ id: "e.a", kind: "container", name: "A", summary: "摘要" }],
    relations: [],
  } as unknown as ViewerDoc;
}
function makeData(): ViewerData {
  return { version: "covenant/viewer-data/v2", generator: { name: "test", version: "1" }, meta: { title: "T", docs: 1, annotations: 2 }, docs: [makeDoc()] } as unknown as ViewerData;
}

function setup() {
  const dom = new JSDOM(
    '<!doctype html><html><body><div id="views"></div><main id="app-main"><section class="doc" data-doc="d"><svg viewBox="0 0 800 600"><g class="node" data-id="e.a"><rect x="100" y="100" width="120" height="60"/></g></svg></section></main><div id="app-status">骨架就绪 · 1 张图</div></body></html>',
    { url: "https://example.test/", pretendToBeVisual: true },
  );
  vi.stubGlobal("document", dom.window.document);
  vi.stubGlobal("window", dom.window);
  vi.stubGlobal("getComputedStyle", dom.window.getComputedStyle.bind(dom.window));
  vi.stubGlobal("MouseEvent", dom.window.MouseEvent);
  vi.stubGlobal("KeyboardEvent", dom.window.KeyboardEvent);
  const root = dom.window.document.getElementById("app-main") as HTMLElement;
  const svg = dom.window.document.querySelector("svg") as unknown as SVGSVGElement;
  const doc = makeDoc();
  const editor = new EditorController(doc);
  const stage = vi.fn((label: string, ops: Parameters<EditorController["addExternalCommand"]>[1]) => editor.addExternalCommand(label, ops));
  const canvas = new CanvasController({ root, stage });
  canvas.setDoc(doc, svg);
  canvas.flush();
  const annotations = new AnnotationController({ stage });
  const chrome = new ChromeController({
    data: makeData(),
    getActive: () => ({ doc, svg }),
    canvas,
    editor,
    annotations,
    stage,
  });
  chrome.setEditMode(false);
  return { dom, root, svg, doc, stage, canvas, editor, annotations, chrome };
}

describe("飞书画板壳/元素列表/放置/工具栏", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("视觉令牌写入 app.css，工作条/侧栏 tabs/元素列表可见，旧入口移除", () => {
    const css = readFileSync(new URL("./app.css", import.meta.url), "utf8");
    expect(css).toContain("--color-accent");
    expect(css).toContain("--space-4");
    expect(css).toContain("--radius-md");
    expect(css).toContain("--color-focus-ring");
    expect(css).toContain("#cvn-node-toolbar[hidden]");
    const env = setup();
    const d = env.dom.window.document;
    expect(d.querySelector("#cvn-workbar")).not.toBeNull();
    expect(d.querySelectorAll("#views .cnv-tab")).toHaveLength(2);
    expect(d.querySelectorAll("#cnv-elements .cnv-el-row").length).toBeGreaterThan(0);
    expect(d.querySelector("#cvn-ann-add")).toBeNull();
    expect(d.querySelector(".cvn-new-btn")).toBeNull();
    env.chrome.destroy();
    env.canvas.destroy();
    env.editor.destroy();
    env.annotations.destroy();
    env.dom.window.close();
  });

  it("P1-D2 工作条「编辑」首次点击生效且无 TypeError", () => {
    const env = setup();
    const d = env.dom.window.document;
    const edit = d.querySelector<HTMLButtonElement>(".cnv-mode-edit")!;
    expect(() => edit.click()).not.toThrow();
    expect(env.editor.editMode).toBe(true);
    expect(edit.getAttribute("aria-pressed")).toBe("true");
    expect(d.querySelector('#views .cnv-tab[data-tab="elements"]')!.getAttribute("aria-selected")).toBe("true");
    d.querySelector<HTMLButtonElement>(".cnv-mode-browse")!.click();
    expect(env.editor.editMode).toBe(false);
    env.chrome.destroy();
    env.canvas.destroy();
    env.editor.destroy();
    env.annotations.destroy();
    env.dom.window.close();
  });

  it("列表选类型 → ghost → 画布点击生成 add+pins 双 op，一次 undo 撤两 op", () => {
    const env = setup();
    const d = env.dom.window.document;
    (d.querySelector('#views .cnv-tab[data-tab="elements"]') as HTMLButtonElement).click();
    const row = d.querySelector<HTMLButtonElement>('#cnv-elements .cnv-el-row[data-kind="container"]')!;
    row.click();
    expect(env.chrome.placing.active).toBe("container");
    expect(d.querySelector("#cvn-ghost.on")).not.toBeNull();
    env.svg.dispatchEvent(new env.dom.window.MouseEvent("pointerdown", { bubbles: true, clientX: 200, clientY: 160, button: 0 }));
    expect(env.editor.pendingCount).toBe(1);
    const patch = JSON.parse(env.editor.exportJSON) as { ops: { op: string; path: string }[] };
    expect(patch.ops[0]).toMatchObject({ op: "add", path: "/elements/-" });
    expect(patch.ops[1]).toMatchObject({ op: "replace", path: expect.stringContaining("/layout/pins/") });
    env.editor.undo();
    expect(env.editor.pendingCount).toBe(0);
    d.dispatchEvent(new env.dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(env.chrome.placing.active).toBeNull();
    env.chrome.destroy();
    env.canvas.destroy();
    env.editor.destroy();
    env.annotations.destroy();
    env.dom.window.close();
  });

  it("元素定义只读面板展示 catalog 声明", () => {
    const env = setup();
    env.chrome.openDefinition("container");
    const defs = env.dom.window.document.getElementById("cvn-defs")!;
    expect(defs.textContent).toContain("container");
    expect(defs.textContent).toContain("name");
    expect(defs.textContent).toContain("status");
    expect(defs.textContent).toContain("test-profile");
    env.chrome.destroy();
    env.canvas.destroy();
    env.editor.destroy();
    env.annotations.destroy();
    env.dom.window.close();
  });

  it("悬浮工具栏 80ms 显示 / 200ms 隐藏 / 点击 pinned / Esc 隐藏 / 六个按钮", () => {
    const env = setup();
    const toolbar = new NodeToolbar({
      root: env.root,
      canvas: env.canvas,
      getActive: () => ({ doc: env.doc, svg: env.svg }),
      editor: env.editor,
      annotations: env.annotations,
      chrome: env.chrome,
      stage: env.stage,
    });
    const node = env.svg.querySelector('.node[data-id="e.a"]')!;
    const fire = (el: EventTarget, type: string, init: MouseEventInit = {}): void => {
      el.dispatchEvent(new env.dom.window.MouseEvent(type, { bubbles: true, ...init }));
    };
    fire(node, "pointerover");
    expect(toolbar.visible).toBe(false);
    vi.advanceTimersByTime(79);
    expect(toolbar.visible).toBe(false);
    vi.advanceTimersByTime(1);
    expect(toolbar.visible).toBe(true);
    expect(env.dom.window.document.activeElement?.getAttribute("data-action")).not.toBe("info");
    expect(env.dom.window.document.querySelectorAll("#cvn-node-toolbar button")).toHaveLength(6);
    fire(node, "pointerout");
    vi.advanceTimersByTime(199);
    expect(toolbar.visible).toBe(true);
    vi.advanceTimersByTime(1);
    expect(toolbar.visible).toBe(false);
    fire(node, "click");
    expect(toolbar.pinnedTarget).toBe("e.a");
    env.dom.window.document.dispatchEvent(new env.dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(toolbar.visible).toBe(false);
    fire(node, "click");
    (env.dom.window.document.querySelector('#cvn-node-toolbar [data-action="info"]') as HTMLButtonElement).click();
    expect(env.dom.window.document.getElementById("cvn-popover")!.textContent).toContain("A");
    expect(env.dom.window.document.querySelector("#cvn-popover .cdv-intent")).not.toBeNull();
    expect(env.dom.window.document.querySelector("#cvn-popover .cdv-impl")).not.toBeNull();
    toolbar.destroy();
    env.chrome.destroy();
    env.canvas.destroy();
    env.editor.destroy();
    env.annotations.destroy();
    env.dom.window.close();
  });
});
