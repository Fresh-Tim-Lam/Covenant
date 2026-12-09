/** 飞书画板壳：顶部工作条 + 左侧视图/元素 tabs + catalog 元素列表 + 定义面板。 */
import type { ViewerCatalogSpec, ViewerData, ViewerDoc } from "../contract/viewer-data";
import type { AnnotationController } from "./annotations";
import type { CanvasController } from "./canvas";
import type { EditorController } from "./editor";
import type { PatchOp } from "./editor/commands";
import { PlacingController } from "./placing";

export interface ChromeOptions {
  data: ViewerData;
  getActive: () => { doc: ViewerDoc; svg: SVGSVGElement } | null;
  canvas: CanvasController;
  editor: EditorController;
  annotations: AnnotationController;
  stage: (label: string, ops: PatchOp[]) => void;
}
const SHAPE: Record<string, string> = {
  box: "▭", "rounded-box": "▢", cylinder: "▤", person: "●", hexagon: "⬡", diamond: "◆", stadium: "▬", parallelogram: "▱", circle: "○",
};
const esc = (s: unknown): string => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const shapeOf = (s?: string): string => SHAPE[s ?? "box"] ?? "▭";

export class ChromeController {
  readonly placing: PlacingController;
  private data: ViewerData;
  private getActive: ChromeOptions["getActive"];
  private canvas: CanvasController;
  private editor: EditorController;
  private annotations: AnnotationController;
  private workbar: HTMLElement;
  private elements: HTMLElement;
  private search: HTMLInputElement;
  private title: HTMLElement;
  private defs: HTMLElement | null = null;
  private tab: "views" | "elements" = "views";
  private kind = "";
  private doc: ViewerDoc | null = null;

  constructor(opts: ChromeOptions) {
    this.data = opts.data;
    this.getActive = opts.getActive;
    this.canvas = opts.canvas;
    this.editor = opts.editor;
    this.annotations = opts.annotations;
    this.placing = new PlacingController({ root: this.canvas.root, canvas: this.canvas, getActive: this.getActive, stage: opts.stage });
    document.getElementById("cvn-ann-add")?.remove();
    this.workbar = document.createElement("header");
    this.workbar.id = "cvn-workbar";
    this.workbar.innerHTML =
      `<span class="cnv-work-title" id="cnv-work-title"></span><span class="cnv-work-sub" id="cnv-work-sub"></span>` +
      `<span class="cnv-work-spacer"></span><div class="cnv-mode-group" role="group" aria-label="模式">` +
      `<button type="button" class="cnv-mode-browse" aria-pressed="false">浏览</button>` +
      `<button type="button" class="cnv-mode-edit" aria-pressed="false">编辑</button></div>`;
    document.body.insertBefore(this.workbar, document.body.firstChild);
    const bar = document.querySelector<HTMLElement>(".cvn-editor-bar");
    if (bar) {
      bar.querySelector(".cvn-new-btn")?.remove();
      bar.querySelector(".cvn-edit-target")?.remove();
      bar.querySelector(".cvn-edit-toggle")?.remove();
      this.workbar.appendChild(bar);
    }
    this.title = this.workbar.querySelector("#cnv-work-title")!;
    this.workbar.querySelector(".cnv-mode-browse")!.addEventListener("click", () => this.setEditMode(false));
    this.workbar.querySelector(".cnv-mode-edit")!.addEventListener("click", () => this.setEditMode(true));
    this.workbar.querySelector("#cnv-work-sub")!.textContent = `${this.data.docs.length} 个视图`;

    const nav = document.getElementById("views")!;
    const head = document.createElement("div");
    head.className = "cnv-side-head";
    head.innerHTML = `<div class="cnv-tabs" role="tablist" aria-label="侧栏"><button type="button" class="cnv-tab" data-tab="views" role="tab" aria-selected="true">视图</button><button type="button" class="cnv-tab" data-tab="elements" role="tab" aria-selected="false">元素</button></div><input class="cnv-search" type="search" placeholder="搜索 kind / 说明" aria-label="搜索元素">`;
    nav.insertBefore(head, nav.firstChild);
    this.search = head.querySelector(".cnv-search")!;
    this.elements = document.createElement("div");
    this.elements.id = "cnv-elements";
    this.elements.hidden = true;
    nav.insertBefore(this.elements, head.nextSibling);
    head.querySelectorAll<HTMLButtonElement>(".cnv-tab").forEach((btn) => {
      btn.addEventListener("click", () => this.setTab(btn.dataset.tab as "views" | "elements"));
    });
    this.search.addEventListener("input", () => this.filter(this.search.value));
    this.elements.addEventListener("keydown", this.onListKey);
    this.setDoc(this.getActive()?.doc ?? null);
  }

  setDoc(doc: ViewerDoc | null): void {
    this.doc = doc;
    this.placing.stop();
    if (this.title) this.title.textContent = doc?.title ?? "Covenant";
    this.buildElements();
    this.setEditMode(this.editor.editMode);
  }
  setEditMode(edit: boolean): void {
    if (edit !== this.editor.editMode) this.editor.toggleEdit();
    this.workbar.querySelector(".cnv-mode-browse")!.setAttribute("aria-pressed", String(!edit));
    this.workbar.querySelector(".cnv-mode-edit")!.setAttribute("aria-pressed", String(edit));
    if (edit) this.setTab("elements");
    else this.setTab("views");
  }
  setTab(tab: "views" | "elements"): void {
    this.tab = tab;
    this.workbar.querySelector(".cnv-mode-browse")!.setAttribute("aria-pressed", String(tab === "views" && !this.editor.editMode));
    document.querySelectorAll<HTMLElement>("#views .views-group").forEach((g) => (g.hidden = tab !== "views"));
    this.elements.hidden = tab !== "elements";
    document.querySelectorAll<HTMLButtonElement>("#views .cnv-tab").forEach((b) => b.setAttribute("aria-selected", String(b.dataset.tab === tab)));
    if (tab === "elements") this.elements.querySelector<HTMLButtonElement>(".cnv-el-row")?.focus();
  }
  startPlacing(kind: string): void {
    this.kind = kind;
    this.placing.start(kind);
  }
  openDefinition(kind: string): void {
    const spec: ViewerCatalogSpec | undefined = this.doc?.catalog?.byKind[kind];
    if (!spec) return;
    this.closeDefs();
    const el = document.createElement("div");
    el.id = "cvn-defs";
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-labelledby", "cnv-defs-title");
    el.innerHTML =
      `<button type="button" class="cnv-pop-close" aria-label="关闭">×</button>` +
      `<h3 id="cnv-defs-title">元素定义 · ${esc(kind)} <span class="cnv-work-sub">profile 内置 · ${esc(this.doc?.catalog?.profileRef)}</span></h3>` +
      `<table><tbody>` +
      row("shape", shapeOf(spec.shape) + " " + (spec.shape ?? "box")) +
      row("required", (spec.required ?? spec.requiredProps ?? []).join("、") || "—") +
      row("propEnums", entries(spec.propEnums)) +
      row("defaults", entries(spec.defaults as Record<string, unknown> | undefined)) +
      row("constraints", (spec.constraints ?? []).join("、") || "—") +
      row("layer", String(spec.layer ?? "—")) +
      row("projection", spec.projection ? `${(spec.projection.intent ?? []).join("、")} → ${(spec.projection.impl ?? []).join("、")}` : "—") +
      `</tbody></table><p class="cnv-work-sub">只读镜像；在 .cvn.yaml / 命名空间文件中修改，或运行 covenant ns describe 查看。</p>`;
    const root = this.canvas.root;
    el.style.left = "24px";
    el.style.top = "56px";
    root.appendChild(el);
    el.querySelector(".cnv-pop-close")!.addEventListener("click", () => this.closeDefs());
    this.defs = el;
  }
  closeDefs(): void {
    this.defs?.remove();
    this.defs = null;
  }
  get definitionOpen(): boolean {
    return this.defs !== null;
  }
  destroy(): void {
    this.placing.destroy();
    this.closeDefs();
    this.workbar.remove();
    document.getElementById("cnv-elements")?.remove();
    document.querySelector("#views .cnv-side-head")?.remove();
  }

  private buildElements(): void {
    const byKind = this.doc?.catalog?.byKind ?? {};
    const kinds = this.doc?.catalog?.kinds ?? Object.keys(byKind);
    const html: string[] = [`<section class="cnv-el-group" data-group="${esc(this.doc?.catalog?.profileRef)}"><div class="cnv-el-group-title">${esc(this.doc?.catalog?.profileRef)}</div>`];
    for (const kind of kinds) {
      const spec = byKind[kind];
      if (!spec) continue;
      const meta = summaryOf(spec);
      html.push(`<button type="button" class="cnv-el-row" data-kind="${esc(kind)}" title="${esc(kind)} · ${esc(meta)}"><span class="cnv-el-shape" aria-hidden="true">${shapeOf(spec.shape)}</span><span><span class="cnv-el-kind">${esc(kind)}</span><br><span class="cnv-el-meta">${esc(meta)}</span></span></button>`);
    }
    html.push("</section>");
    this.elements.innerHTML = html.join("") || `<p class="cnv-empty">当前文档无元素目录</p>`;
    this.elements.querySelectorAll<HTMLButtonElement>(".cnv-el-row").forEach((row) => {
      row.addEventListener("click", () => this.startPlacing(row.dataset.kind!));
    });
    this.filter(this.search.value);
  }
  private filter(q: string): void {
    const s = q.trim().toLowerCase();
    this.elements.querySelectorAll<HTMLElement>(".cnv-el-group").forEach((g) => {
      let shown = 0;
      g.querySelectorAll<HTMLElement>(".cnv-el-row").forEach((row) => {
        const hit = !s || row.textContent!.toLowerCase().includes(s);
        row.hidden = !hit;
        if (hit) shown++;
      });
      g.hidden = shown === 0;
    });
    let empty = this.elements.querySelector<HTMLElement>(".cnv-no-result");
    if (!empty) {
      empty = document.createElement("p");
      empty.className = "cnv-empty cnv-no-result";
      empty.textContent = "无匹配类型";
      this.elements.appendChild(empty);
    }
    empty.hidden = [...this.elements.querySelectorAll<HTMLElement>(".cnv-el-row")].some((r) => !r.hidden);
  }
  private onListKey = (ev: KeyboardEvent): void => {
    const rows = [...this.elements.querySelectorAll<HTMLButtonElement>(".cnv-el-row:not([hidden])")];
    const i = rows.indexOf(document.activeElement as HTMLButtonElement);
    if (ev.key === "ArrowDown") {
      ev.preventDefault();
      rows[Math.min(rows.length - 1, i + 1)]?.focus();
    } else if (ev.key === "ArrowUp") {
      ev.preventDefault();
      rows[Math.max(0, i - 1)]?.focus();
    } else if (ev.key === "Enter" && i >= 0) {
      ev.preventDefault();
      this.startPlacing(rows[i]!.dataset.kind!);
    } else if (ev.key === "Home") rows[0]?.focus();
    else if (ev.key === "End") rows[rows.length - 1]?.focus();
  };
}

function summaryOf(spec: ViewerCatalogSpec): string {
  const req = spec.requiredProps ?? spec.required ?? [];
  const enums = Object.entries(spec.propEnums ?? {}).map(([k, v]) => `${k}∈{${v.join("|")}}`);
  return [...req.map((r) => `必填 ${r}`), ...enums].join("；") || (spec.shape ?? "box");
}
function row(k: string, v: string): string {
  return `<tr><th scope="row">${esc(k)}</th><td>${esc(v)}</td></tr>`;
}
function entries(o?: Record<string, unknown>): string {
  if (!o || !Object.keys(o).length) return "—";
  return Object.entries(o).map(([k, v]) => `${k}=${Array.isArray(v) ? v.join("|") : String(v)}`).join("、");
}
