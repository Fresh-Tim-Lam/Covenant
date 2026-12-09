/**
 * M4a 图例：读取当前文档 legend（M4a viewer-data 投影）→ 右下角 #cvn-legend。
 * 形状图标 + kind + 关系线型；标题折叠状态存 localStorage；无 legend 时移除容器。
 */
import type { ViewerDoc, ViewerLegendEntry } from "../contract/viewer-data";

const KEY = "covenant:viewer:legend";
const STYLE_ID = "cvn-legend-style";
const CSS =
  "#cvn-legend{position:fixed;right:14px;bottom:14px;z-index:60;background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 4px 16px rgba(15,23,42,.12);font-size:12px;color:#0f172a;max-width:240px;max-height:42vh;overflow:auto}" +
  "#cvn-legend .cvn-legend-title{border:0;background:transparent;font:inherit;font-weight:600;padding:7px 10px;cursor:pointer;display:flex;align-items:center;gap:6px;width:100%;text-align:left;color:inherit}" +
  "#cvn-legend ul{list-style:none;margin:0;padding:2px 10px 8px}" +
  "#cvn-legend li{display:flex;align-items:center;gap:7px;padding:2px 0;white-space:nowrap}" +
  "#cvn-legend .lg-ico{display:inline-flex;width:22px;justify-content:center;flex:none}" +
  "#cvn-legend.cvn-legend-collapsed ul{display:none}" +
  "#cvn-legend .lg-kind{overflow:hidden;text-overflow:ellipsis}";

const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export function legendEntries(doc: ViewerDoc | undefined | null): ViewerLegendEntry[] {
  return doc?.legend ?? doc?.view?.legend ?? [];
}

function shapeSvg(shape: string, dash?: string): string {
  const ds = dash ? ` stroke-dasharray="${dash}"` : "";
  const stroke = ` fill="#fff" stroke="#94a3b8" stroke-width="1.3"${ds}`;
  let body = `<rect x="2" y="3" width="18" height="10" rx="${shape === "box" ? "0" : "1"}"${stroke}/>`;
  if (shape === "circle") body = `<circle cx="11" cy="8" r="6"${stroke}/>`;
  else if (shape === "cylinder")
    body = `<ellipse cx="11" cy="4" rx="7" ry="2.4"${stroke}/><path d="M4,4 v8 a7,2.4 0 0 0 14,0 v-8" fill="none" stroke="#94a3b8" stroke-width="1.3"${ds}/>`;
  else if (shape === "person")
    body = `<circle cx="11" cy="4.5" r="2.6"${stroke}/><path d="M5.5,15 c0-3.2 2.4-5 5.5-5 s5.5,1.8 5.5,5" fill="none" stroke="#94a3b8" stroke-width="1.3"${ds}/>`;
  else if (shape === "hexagon") body = `<path d="M4,8 L7,3 L15,3 L18,8 L15,13 L7,13 Z"${stroke}/>`;
  else if (shape === "diamond") body = `<path d="M11,2 L19,8 L11,14 L3,8 Z"${stroke}/>`;
  else if (shape === "stadium") body = `<rect x="2" y="4" width="18" height="8" rx="4"${stroke}/>`;
  else if (shape === "parallelogram") body = `<path d="M5,3 L20,3 L17,13 L2,13 Z"${stroke}/>`;
  else if (shape === "rounded-box") body = `<rect x="2" y="3" width="18" height="10" rx="3"${stroke}/>`;
  return `<svg class="lg-shape" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">${body}</svg>`;
}

function lineSvg(dash?: string): string {
  if (dash === "contact") {
    return '<svg class="lg-line lg-contact" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><path d="M9,4 V12 M13,4 V12" fill="none" stroke="#7c3aed" stroke-width="1.8" stroke-linecap="round"/></svg>';
  }
  const ds = dash ? ` stroke-dasharray="${dash}"` : "";
  return `<svg class="lg-line" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><line x1="1" y1="8" x2="16" y2="8" stroke="#94a3b8" stroke-width="1.6"${ds}/><path d="M16,4 L21,8 L16,12 Z" fill="#94a3b8"/></svg>`;
}

function itemHtml(e: ViewerLegendEntry): string {
  const icon = e.type === "relation" ? lineSvg(e.dash) : shapeSvg(e.shape ?? "box", e.dash);
  return `<li class="cvn-legend-item" data-kind="${esc(e.kind)}" data-type="${e.type}"><span class="lg-ico">${icon}</span><span class="lg-kind">${esc(e.label ?? e.kind)}</span></li>`;
}

function collapsed(): boolean {
  try {
    return localStorage.getItem(KEY) === "off";
  } catch {
    return false;
  }
}
function setCollapsed(off: boolean): void {
  try {
    localStorage.setItem(KEY, off ? "off" : "on");
  } catch {
    /* localStorage 不可用（隐私模式）时仍允许当前会话折叠 */
  }
}

export interface LegendOptions {
  root?: HTMLElement;
}

export class LegendController {
  private root: HTMLElement;
  private el: HTMLElement | null = null;
  private doc: ViewerDoc | null = null;

  constructor(opts: LegendOptions = {}) {
    this.root = opts.root ?? document.body;
  }

  get collapsed(): boolean {
    return this.el?.classList.contains("cvn-legend-collapsed") ?? collapsed();
  }
  get itemCount(): number {
    return this.el?.querySelectorAll(".cvn-legend-item").length ?? 0;
  }
  get container(): HTMLElement | null {
    return this.el;
  }

  /** 切图刷新：按新文档 legend 重建条目；无 legend 时完全移除容器。 */
  setDoc(doc: ViewerDoc | null): void {
    this.doc = doc;
    const entries = legendEntries(doc);
    if (!entries.length) {
      this.remove();
      document.getElementById(STYLE_ID)?.remove();
      return;
    }
    this.ensureStyle();
    const off = collapsed();
    const existing = this.el;
    this.el = existing ?? this.create();
    const ul = this.el.querySelector("ul")!;
    ul.innerHTML = entries.map(itemHtml).join("");
    this.el.classList.toggle("cvn-legend-collapsed", off);
    this.el.querySelector(".lg-arrow")!.textContent = off ? "▸" : "▾";
    void this.doc;
  }

  destroy(): void {
    this.remove();
    document.getElementById(STYLE_ID)?.remove();
  }

  private create(): HTMLElement {
    const el = document.createElement("div");
    el.id = "cvn-legend";
    const title = document.createElement("button");
    title.type = "button";
    title.className = "cvn-legend-title";
    title.innerHTML = '<span class="lg-arrow">▾</span>图例';
    title.addEventListener("click", () => {
      const off = !el.classList.contains("cvn-legend-collapsed");
      el.classList.toggle("cvn-legend-collapsed", off);
      setCollapsed(off);
      title.querySelector(".lg-arrow")!.textContent = off ? "▸" : "▾";
    });
    const ul = document.createElement("ul");
    ul.className = "cvn-legend-items";
    el.appendChild(title);
    el.appendChild(ul);
    this.root.appendChild(el);
    return el;
  }

  private ensureStyle(): void {
    if (document.getElementById(STYLE_ID)) return;
    const st = document.createElement("style");
    st.id = STYLE_ID;
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  private remove(): void {
    this.el?.remove();
    this.el = null;
  }
}

/** 便捷渲染（测试/一次性调用）。 */
export function renderLegend(doc: ViewerDoc | null, opts: LegendOptions = {}): LegendController {
  const c = new LegendController(opts);
  c.setDoc(doc);
  return c;
}
