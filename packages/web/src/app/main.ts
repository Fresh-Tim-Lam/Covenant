/**
 * 浏览器入口（M2/M3a/M4a/M4b/M4c+d）：悬浮窗/跟随 + 编辑器 + 图例 + 批注 + CDV 双区/crossings/contact。
 *
 * 边界（架构 D1/D7）：运行时零第三方依赖、无外部请求；不 import node:fs、
 * @covenant/layout、@covenant/patch。数据只读 window.__DATA__，编辑器只进 pending。
 */
import { isViewerData, VIEWER_DATA_VERSION, type ViewerData } from "../contract/viewer-data";
import { AnnotationController } from "./annotations";
import { CdvController } from "./cdv";
import { EditorController } from "./editor";
import { LegendController } from "./legend";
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

function installCanvas(root: HTMLElement, getSvg: () => SVGSVGElement | null): void {
  let scale = 1;
  let tx = 0;
  let ty = 0;
  const apply = (): void => {
    const svg = getSvg();
    if (!svg) return;
    svg.style.transformOrigin = "0 0";
    svg.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
    manager?.refreshFollow();
  };
  root.addEventListener(
    "wheel",
    (ev) => {
      if ((ev.target as Element).closest?.(".cvn-win")) return;
      ev.preventDefault();
      scale = Math.max(0.4, Math.min(3, scale * (ev.deltaY < 0 ? 1.1 : 0.9)));
      apply();
    },
    { passive: false },
  );
  let panning = false;
  let pendingPan = false;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  const PAN_THRESHOLD = 4;
  const CLICKABLE = ".cvn-win, .node, .edge, .seg-hit, .frame-hit, .contact-hit, #cvn-badges, #cvn-legend, #cvn-ann-add, .cvn-editor-bar, .cvn-editor-dialog, .cvn-editor-backdrop, #cvn-ann-dialog, #views";
  root.addEventListener("pointerdown", (ev) => {
    if ((ev.target as Element).closest?.(CLICKABLE)) return;
    pendingPan = true;
    panning = false;
    startX = lastX = ev.clientX;
    startY = lastY = ev.clientY;
  });
  document.addEventListener("pointermove", (ev) => {
    if (!pendingPan) return;
    if (!panning) {
      if (Math.hypot(ev.clientX - startX, ev.clientY - startY) < PAN_THRESHOLD) return;
      panning = true;
      manager?.setPanning(true);
    }
    tx += ev.clientX - lastX;
    ty += ev.clientY - lastY;
    lastX = ev.clientX;
    lastY = ev.clientY;
    apply();
  });
  document.addEventListener("pointerup", () => {
    pendingPan = false;
    if (!panning) return;
    panning = false;
    manager?.setPanning(false);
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
  });
  document.querySelectorAll<HTMLButtonElement>("#views .views-doc").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.getAttribute("data-doc") ?? "";
      const doc = data.docs.find((d) => d.key === key);
      const svg = sectionOf(key);
      if (doc && svg && manager) manager.setDoc(doc, svg);
    });
  });
  installCanvas(root, () => {
    const section = document.querySelector<HTMLElement>("#app-main section.doc:not([hidden])");
    return section?.querySelector("svg") ?? null;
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
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootApp, { once: true });
  } else {
    bootApp();
  }
}
