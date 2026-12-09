/** 元素悬浮工具栏：hover 80ms / leave 200ms / 点击 pinned / 位置随视口。 */
import type { ViewerDoc } from "../contract/viewer-data";
import type { AnnotationController } from "./annotations";
import type { CanvasController } from "./canvas";
import type { ChromeController } from "./chrome";
import type { EditorController } from "./editor";
import { removeElement } from "./canvas-actions";
import { dualZones } from "./cdv";

export interface ToolbarOptions {
  root: HTMLElement;
  canvas: CanvasController;
  getActive: () => { doc: ViewerDoc; svg: SVGSVGElement } | null;
  editor: EditorController;
  annotations: AnnotationController;
  chrome: ChromeController;
  stage: (label: string, ops: import("./editor/commands").PatchOp[]) => void;
}
const SHOW_MS = 80;
const HIDE_MS = 200;
const H = 30;
const esc = (s: unknown): string => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export class NodeToolbar {
  private root: HTMLElement;
  private canvas: CanvasController;
  private getActive: ToolbarOptions["getActive"];
  private editor: EditorController;
  private annotations: AnnotationController;
  private chrome: ChromeController;
  private stage: ToolbarOptions["stage"];
  private el: HTMLElement;
  private pop: HTMLElement | null = null;
  private targetId: string | null = null;
  private pinned = false;
  private showTimer: number | null = null;
  private hideTimer: number | null = null;

  constructor(opts: ToolbarOptions) {
    this.root = opts.root;
    this.canvas = opts.canvas;
    this.getActive = opts.getActive;
    this.editor = opts.editor;
    this.annotations = opts.annotations;
    this.chrome = opts.chrome;
    this.stage = opts.stage;
    this.el = document.createElement("div");
    this.el.id = "cvn-node-toolbar";
    this.el.setAttribute("role", "toolbar");
    this.el.setAttribute("aria-label", "元素操作");
    this.el.hidden = true;
    this.el.innerHTML =
      btn("info", "信息", "ℹ") +
      btn("note", "批注", "✎") +
      btn("edit", "编辑", "✎", true) +
      btn("define", "定义", "ⓘ") +
      btn("delete", "删除", "🗑", true, true) +
      btn("more", "更多", "⋯", false, false, 'aria-haspopup="menu" aria-expanded="false"');
    this.root.appendChild(this.el);
    this.root.addEventListener("pointerover", this.onOver);
    this.root.addEventListener("pointerout", this.onOut);
    this.root.addEventListener("click", this.onClick);
    document.addEventListener("keydown", this.onKey);
    this.el.addEventListener("pointerenter", () => this.cancelHide());
    this.el.addEventListener("pointerleave", () => this.scheduleHide());
    this.el.addEventListener("click", this.onClickButton);
    this.el.addEventListener("keydown", this.onToolbarKey);
  }

  get visible(): boolean {
    return !this.el.hidden;
  }
  get pinnedTarget(): string | null {
    return this.pinned ? this.targetId : null;
  }
  reposition(): void {
    if (this.el.hidden || !this.targetId) return;
    const a = this.getActive();
    const n = a?.doc.view.layout.nodes[this.targetId];
    if (!n) return;
    const p = this.canvas.worldToScreen(n.x + n.w / 2, n.y);
    const w = this.el.offsetWidth || 170;
    const h = this.el.offsetHeight || H;
    const rootW = this.root.clientWidth || 900;
    const left = Math.max(8, Math.min(rootW - w - 8, p.x - w / 2));
    const top = p.y - h - 8 < 4 ? p.y + n.h * this.canvas.view.scale + 8 : p.y - h - 8;
    this.el.style.left = `${left}px`;
    this.el.style.top = `${top}px`;
    this.el.style.transformOrigin = `${Math.max(0, Math.min(w, p.x - left))}px bottom`;
  }
  hide(): void {
    this.el.hidden = true;
    this.pinned = false;
    this.targetId = null;
    this.closePop();
  }
  destroy(): void {
    this.hide();
    this.el.remove();
    this.root.removeEventListener("pointerover", this.onOver);
    this.root.removeEventListener("pointerout", this.onOut);
    this.root.removeEventListener("click", this.onClick);
    document.removeEventListener("keydown", this.onKey);
    this.el.removeEventListener("click", this.onClickButton);
  }

  private onOver = (ev: PointerEvent): void => {
    const node = (ev.target as Element).closest?.(".node[data-id]") as Element | null;
    if (!node) return;
    if (this.el.contains(ev.target as Node)) return this.cancelHide();
    const id = node.getAttribute("data-id")!;
    if (this.pinned && this.targetId !== id) return;
    this.cancelHide();
    if (this.targetId === id && !this.el.hidden) return;
    this.cancelShow();
    this.showTimer = window.setTimeout(() => this.show(id, false), SHOW_MS);
  };
  private onOut = (ev: PointerEvent): void => {
    const rel = ev.relatedTarget as Element | null;
    if (rel?.closest?.("#cvn-node-toolbar, #cvn-popover, #cvn-defs")) {
      this.cancelHide();
      return;
    }
    if (!(ev.target as Element).closest?.(".node[data-id]")) return;
    if (!this.pinned) this.scheduleHide();
  };
  private onClick = (ev: Event): void => {
    const el = ev.target as Element;
    const node = el.closest?.(".node[data-id]") as Element | null;
    if (node) {
      this.cancelShow();
      this.show(node.getAttribute("data-id")!, true);
      this.pinned = true;
      return;
    }
    if (el.closest?.("#cvn-node-toolbar, #cvn-popover, #cvn-defs, #cvn-canvas-bar, #cvn-workbar")) return;
    this.hide();
  };
  private onKey = (ev: KeyboardEvent): void => {
    if (ev.key !== "Escape") return;
    if (this.pop) this.closePop();
    else this.hide();
  };
  private onToolbarKey = (ev: KeyboardEvent): void => {
    const buttons = [...this.el.querySelectorAll<HTMLButtonElement>("button")];
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (ev.key === "ArrowRight") {
      ev.preventDefault();
      buttons[(i + 1) % buttons.length]!.focus();
    } else if (ev.key === "ArrowLeft") {
      ev.preventDefault();
      buttons[(i - 1 + buttons.length) % buttons.length]!.focus();
    } else if (ev.key === "Home") buttons[0]!.focus();
    else if (ev.key === "End") buttons[buttons.length - 1]!.focus();
  };
  private show(id: string, pin: boolean): void {
    this.targetId = id;
    if (pin) this.pinned = true;
    this.el.hidden = false;
    this.updateMode();
    this.reposition();
    if (pin) this.el.querySelector<HTMLButtonElement>('[data-action="info"]')?.focus({ preventScroll: true });
  }
  private updateMode(): void {
    const edit = this.editor.editMode;
    this.el.querySelectorAll<HTMLButtonElement>('[data-action="edit"], [data-action="delete"]').forEach((b) => (b.hidden = !edit));
    this.el.querySelector('[data-action="more"]')?.setAttribute("aria-pressed", String(this.pinned));
    const a = this.getActive();
    const n = this.targetId ? a?.doc.annotationCounts?.[`element|${this.targetId}|`] ?? 0 : 0;
    const note = this.el.querySelector<HTMLButtonElement>('[data-action="note"]')!;
    note.querySelector(".cvn-tool-badge")?.remove();
    if (n) note.insertAdjacentHTML("beforeend", `<span class="cvn-tool-badge">${n}</span>`);
  }
  private scheduleHide(): void {
    this.cancelShow();
    this.hideTimer = window.setTimeout(() => {
      if (!this.pinned) this.hide();
    }, HIDE_MS);
  }
  private cancelHide(): void {
    if (this.hideTimer != null) window.clearTimeout(this.hideTimer);
    this.hideTimer = null;
  }
  private cancelShow(): void {
    if (this.showTimer != null) window.clearTimeout(this.showTimer);
    this.showTimer = null;
  }
  private onClickButton = (ev: Event): void => {
    const b = (ev.target as Element).closest?.("button[data-action]") as HTMLButtonElement | null;
    if (!b || !this.targetId) return;
    const id = this.targetId;
    const a = this.getActive();
    if (!a) return;
    const action = b.dataset.action;
    this.pinned = true;
    this.cancelHide();
    if (action === "info") this.popInfo(a.doc, id);
    else if (action === "note") this.annotations.openForm({ kind: "element", id });
    else if (action === "edit") this.editor.openEdit("element", id);
    else if (action === "define") {
      const kind = a.doc.elements?.find((e) => e.id === id)?.kind ?? "";
      this.chrome.openDefinition(kind);
    } else if (action === "delete") this.popDelete(id);
    else if (action === "more") this.popMore(id);
  };
  private popInfo(doc: ViewerDoc, id: string): void {
    const e = (doc.elements ?? []).find((x) => x.id === id);
    if (!e) return;
    const zones = dualZones(doc, "element", id);
    const rows = (xs: [string, string][]): string =>
      xs.length ? `<ul>${xs.map(([k, v]) => `<li><b>${esc(k)}</b> ${esc(v)}</li>`).join("")}</ul>` : `<p class="cnv-work-sub">（无）</p>`;
    this.openPop(
      `<h3>${esc(e.name ?? id)}</h3><div class="kv"><b>kind</b>${esc(e.kind)}</div><div class="kv"><b>summary</b>${esc(e.summary ?? "—")}</div>` +
        `<div class="kv"><b>tech</b>${esc(e.tech ?? "—")}</div><div class="kv"><b>impl_status</b>${esc(e.implStatus ?? "—")}</div>` +
        `<div class="kv"><b>evidence</b>${esc((e.evidence ?? []).map((x) => x.path).join("、") || "—")}</div>` +
        `<div class="cvn-cdv"><section class="cdv-sec cdv-intent" data-zone="intent"><h4>设计意图 Design Intent</h4>${rows(zones.intent)}</section>` +
        `<section class="cdv-sec cdv-impl" data-zone="impl"><h4>实现投影 Implementation Projection</h4>${rows(zones.impl)}</section></div>`,
    );
  }
  private popDelete(id: string): void {
    this.openPop(`<h3>删除 ${esc(id)}？</h3><p class="cnv-work-sub">引用检查通过后写入 pending；可撤销。</p><button type="button" class="cnv-danger" data-confirm="1">确认删除</button>`);
    this.pop!.querySelector<HTMLButtonElement>('[data-confirm="1"]')!.addEventListener("click", () => {
      const a = this.getActive();
      if (!a) return;
      const blockers = removeElement(a.doc, id, this.stage, a.svg);
      this.closePop();
      if (blockers.length) this.openPop(`<h3>不能删除</h3><p>${esc(blockers.join("；"))}</p>`);
      else this.hide();
    });
  }
  private popMore(id: string): void {
    this.openPop(`<h3>更多</h3><button type="button" class="cnv-more-edit">属性面板</button><button type="button" class="cnv-more-copy">复制 id</button><p class="cnv-work-sub">${esc(id)}</p>`);
    this.pop!.querySelector(".cnv-more-edit")!.addEventListener("click", () => this.editor.openEdit("element", id));
    this.pop!.querySelector(".cnv-more-copy")!.addEventListener("click", () => void navigator.clipboard?.writeText?.(id).catch(() => undefined));
  }
  private openPop(html: string): void {
    this.closePop();
    const p = document.createElement("div");
    p.id = "cvn-popover";
    p.setAttribute("role", "dialog");
    p.innerHTML = `<button type="button" class="cnv-pop-close" aria-label="关闭">×</button>${html}`;
    p.style.left = this.el.style.left || "24px";
    p.style.top = `${(parseFloat(this.el.style.top) || 24) + H + 8}px`;
    this.root.appendChild(p);
    p.querySelector(".cnv-pop-close")!.addEventListener("click", () => this.closePop());
    this.pop = p;
  }
  private closePop(): void {
    this.pop?.remove();
    this.pop = null;
    this.el.querySelector('[data-action="more"]')?.setAttribute("aria-expanded", "false");
  }
}

function btn(action: string, label: string, icon: string, editOnly = false, danger = false, attrs = ""): string {
  return `<button type="button" class="cvn-tool-btn" data-action="${action}" data-edit-only="${editOnly}" data-danger="${danger}" aria-label="${label}" title="${label}" ${attrs}>${icon}</button>`;
}
