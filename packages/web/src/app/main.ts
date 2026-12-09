/**
 * 浏览器入口（M2/M3a/M4a/M4b/M4c+d/IC-1）：悬浮窗/跟随 + 编辑器 + 图例 + 批注 + CDV + 无限画布视口。
 *
 * 边界（架构 D1/D7）：运行时零第三方依赖、无外部请求；不 import node:fs、
 * @covenant/layout、@covenant/patch。数据只读 window.__DATA__，编辑器只进 pending。
 */
import { isViewerData, VIEWER_DATA_VERSION, type ViewerData } from "../contract/viewer-data";
import { AnnotationController } from "./annotations";
import { CanvasController } from "./canvas";
import { CdvController } from "./cdv";
import { ChromeController } from "./chrome";
import { EditorController } from "./editor";
import { LegendController } from "./legend";
import { NodeToolbar } from "./toolbar";
import { WindowManager } from "./windows";

declare global {
  interface Window {
    __DATA__?: unknown;
  }
}

let manager: WindowManager | null = null;
let editor: EditorController | null = null;
let legend: LegendController | null = null;
let annotations: AnnotationController | null = null;
let cdv: CdvController | null = null;
let canvas: CanvasController | null = null;
let chrome: ChromeController | null = null;
let toolbar: NodeToolbar | null = null;

function cssEscape(s: string): string {
  return s.replace(/["\\]/g, "\\$&");
}

function sectionOf(docKey: string): SVGSVGElement | null {
  const section = document.querySelector(`#app-main section.doc[data-doc="${cssEscape(docKey)}"]`);
  return section?.querySelector("svg") ?? null;
}

function activeDoc(data: ViewerData): { doc: ViewerData["docs"][number]; svg: SVGSVGElement } | null {
  const section = document.querySelector<HTMLElement>("#app-main section.doc:not([hidden])");
  if (!section) return null;
  const key = section.getAttribute("data-doc") ?? "";
  const doc = data.docs.find((d) => d.key === key);
  const svg = section.querySelector("svg");
  return doc && svg ? { doc, svg } : null;
}

function initCanvas(data: ViewerData): void {
  canvas?.destroy();
  canvas = null;
  const root = document.getElementById("app-main") as HTMLElement | null;
  const current = activeDoc(data);
  if (!root || !current) return;
  canvas = new CanvasController({
    root,
    stage: (label, ops) => editor?.addExternalCommand(label, ops),
    onChange: () => {
      manager?.refreshFollow();
      toolbar?.reposition();
    },
    onPan: (active) => manager?.setPanning(active),
  });
  canvas.setDoc(current.doc, current.svg);
  document.querySelectorAll<HTMLButtonElement>("#views .views-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-doc") ?? "";
      const doc = data.docs.find((d) => d.key === key);
      const svg = sectionOf(key);
      if (doc && svg && canvas) canvas.setDoc(doc, svg);
    });
  });
}

function initCdv(data: ViewerData): void {
  cdv?.destroy();
  cdv = new CdvController();
  const current = activeDoc(data);
  if (!current) return;
  cdv.setDoc(current.doc, current.svg);
  document.querySelectorAll<HTMLButtonElement>("#views .views-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-doc") ?? "";
      const doc = data.docs.find((d) => d.key === key);
      const svg = sectionOf(key);
      if (doc && svg && cdv) cdv.setDoc(doc, svg);
    });
  });
}

function initWindows(data: ViewerData): void {
  manager?.destroy();
  manager = null;
  const root = document.getElementById("app-main") as HTMLElement | null;
  const current = activeDoc(data);
  if (!root || !current) return;
  manager = new WindowManager({
    root,
    doc: current.doc,
    svg: current.svg,
    decorate: (kind, id, segment, el) => cdv?.decorateWindow(kind, id, segment, el),
    elementWindows: false,
  });
  document.querySelectorAll<HTMLButtonElement>("#views .views-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-doc") ?? "";
      const doc = data.docs.find((d) => d.key === key);
      const svg = sectionOf(key);
      if (doc && svg && manager) manager.setDoc(doc, svg);
    });
  });
}

function initEditor(data: ViewerData): void {
  editor?.destroy();
  editor = null;
  const current = activeDoc(data);
  if (!current) return;
  editor = new EditorController(current.doc);
  document.querySelectorAll<HTMLButtonElement>("#views .views-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-doc") ?? "";
      const doc = data.docs.find((d) => d.key === key);
      if (doc && editor) editor.setDoc(doc);
    });
  });
}

function initLegend(data: ViewerData): void {
  legend?.destroy();
  legend = new LegendController();
  const current = activeDoc(data);
  if (!current) return;
  legend.setDoc(current.doc);
  document.querySelectorAll<HTMLButtonElement>("#views .views-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-doc") ?? "";
      const doc = data.docs.find((d) => d.key === key);
      if (doc && legend) legend.setDoc(doc);
    });
  });
}

function initAnnotations(data: ViewerData): void {
  annotations?.destroy();
  annotations = new AnnotationController({
    stage: (label, ops) => {
      if (editor) editor.addExternalCommand(label, ops);
      else annotations?.store.add(label, ops);
    },
  });
  const current = activeDoc(data);
  if (!current) return;
  annotations.setDoc(current.doc, current.svg);
  document.querySelectorAll<HTMLButtonElement>("#views .views-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-doc") ?? "";
      const doc = data.docs.find((d) => d.key === key);
      const svg = sectionOf(key);
      if (doc && svg && annotations) annotations.setDoc(doc, svg);
    });
  });
}

function initChrome(data: ViewerData): void {
  toolbar?.destroy();
  chrome?.destroy();
  const root = document.getElementById("app-main") as HTMLElement | null;
  const current = activeDoc(data);
  if (!root || !current || !canvas || !editor || !annotations) return;
  chrome = new ChromeController({
    data,
    getActive: () => activeDoc(data),
    canvas,
    editor,
    annotations,
    stage: (label, ops) => editor?.addExternalCommand(label, ops),
  });
  toolbar = new NodeToolbar({
    root,
    canvas,
    getActive: () => activeDoc(data),
    editor,
    annotations,
    chrome,
    stage: (label, ops) => editor?.addExternalCommand(label, ops),
  });
  document.querySelectorAll<HTMLButtonElement>("#views .views-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-doc") ?? "";
      const doc = data.docs.find((d) => d.key === key);
      if (doc) {
        chrome?.setDoc(doc);
        toolbar?.hide();
      }
    });
  });
  chrome.setDoc(current.doc);
}

export function bootApp(): void {
  const data = window.__DATA__;
  const summary = isViewerData(data)
    ? `${VIEWER_DATA_VERSION} · ${data.docs.length} 张图`
    : "未注入 viewer-data/v2（骨架模式）";
  const status = document.getElementById("app-status");
  if (status) status.textContent = `骨架就绪 · ${summary}`;
  if (!status) {
    const host = document.getElementById("app-main") ?? document.getElementById("app");
    if (!host) return;
    host.textContent = "";
    const h1 = document.createElement("h1");
    h1.textContent = "骨架就绪";
    host.appendChild(h1);
    const p = document.createElement("p");
    p.textContent = summary;
    host.appendChild(p);
  }
  if (isViewerData(data)) initCdv(data);
  if (isViewerData(data)) initWindows(data);
  if (isViewerData(data)) initEditor(data);
  if (isViewerData(data)) initLegend(data);
  if (isViewerData(data)) initAnnotations(data);
  if (isViewerData(data)) initCanvas(data);
  if (isViewerData(data)) initChrome(data);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootApp, { once: true });
  } else {
    bootApp();
  }
}
