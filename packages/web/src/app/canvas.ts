/**
 * IC-1 无限画布视口层：世界坐标 ↔ 屏幕坐标单一变换、指针中心缩放、平移/复位/适合内容、
 * 自由画布元素选择/拖拽 pins（pending）、DELETE、视口裁剪 + rAF 节流。
 */
import type { ViewerDoc } from "../contract/viewer-data";
import { removeElement, selectionBox } from "./canvas-actions";
import { contentBounds, cullViewport } from "./canvas-culling";
import { createCanvasBar, ensureCanvasStyle, type CanvasBar } from "./canvas-ui";
import { CANVAS_OVERLAY, clampScale, cssEscape, pointerToken } from "./canvas-utils";

export interface CanvasView { tx: number; ty: number; scale: number }
export interface CanvasOptions { root: HTMLElement; stage?: (label: string, ops: import("./editor/commands").PatchOp[]) => void; onChange?: (view: CanvasView) => void; onPan?: (active: boolean) => void }

export class CanvasController {
  readonly root: HTMLElement; readonly view: CanvasView = { tx: 0, ty: 0, scale: 1 };
  mode: "free" | "layout" = "free"; selected: string | null = null;
  private doc: ViewerDoc | null = null;
  private svg: SVGSVGElement | null = null;
  private stage: CanvasOptions["stage"]; private onChange: CanvasOptions["onChange"]; private onPan: CanvasOptions["onPan"];
  private positions: Record<string, [number, number]> = {}; private origin: Record<string, [number, number]> = {};
  private saved = new Map<string, CanvasView>(); private offset = { x: 0, y: 0 };
  private ui: CanvasBar; private sel: HTMLElement;
  private toast: HTMLElement | null = null; private raf: number | null = null; private space = false;
  private pan: { sx: number; sy: number; tx: number; ty: number; moved: boolean } | null = null;
  private drag: { id: string; sx: number; sy: number; wx: number; wy: number; dx: number; dy: number; moved: boolean } | null = null;
  private draggingNode: SVGGElement | null = null; private culling = false;

  constructor(opts: CanvasOptions) {
    this.root = opts.root;
    this.stage = opts.stage;
    this.onChange = opts.onChange;
    this.onPan = opts.onPan;
    try {
      if (getComputedStyle(this.root).position === "static") this.root.style.position = "relative";
    } catch {
      /* jsdom / 无 style 环境 */
    }
    ensureCanvasStyle();
    this.sel = document.createElement("div");
    this.sel.id = "cvn-selection";
    this.sel.hidden = true;
    this.root.appendChild(this.sel);
    this.ui = createCanvasBar({ reset: () => this.reset(), fit: () => this.fit(), zoom: (s) => this.zoomAt(this.root.clientWidth / 2, this.root.clientHeight / 2, s), auto: () => this.notify("自动整理将在 IC-2 提供（本期不改文档）") });
    this.root.addEventListener("wheel", this.onWheel, { passive: false });
    this.root.addEventListener("pointerdown", this.onDown);
    document.addEventListener("pointermove", this.onMove);
    document.addEventListener("pointerup", this.onUp);
    document.addEventListener("keydown", this.onKey);
    document.addEventListener("keyup", this.onKeyUp);
  }

  setDoc(doc: ViewerDoc | null, svg: SVGSVGElement | null): void {
    if (this.doc) this.saved.set(this.doc.key, { ...this.view });
    this.doc = doc; this.svg = svg;
    if (svg) {
      const prev = svg.style.transform;
      svg.style.transform = "";
      const r = svg.getBoundingClientRect(), rr = this.root.getBoundingClientRect();
      this.offset = { x: r.left - rr.left, y: r.top - rr.top };
      svg.style.transform = prev;
    }    const pos = doc?.view.positions ?? {};
    this.positions = Object.fromEntries(Object.entries(pos).map(([id, p]) => [id, [p[0], p[1]]] as [string, [number, number]])); this.origin = Object.fromEntries(Object.entries(this.positions).map(([id, p]) => [id, [p[0], p[1]]]));
    const saved = doc ? this.saved.get(doc.key) : undefined;
    if (saved) this.view.tx = saved.tx, this.view.ty = saved.ty, this.view.scale = clampScale(saved.scale);
    else { this.view.scale = 1; this.fit(); this.flush(); }
    this.select(null); this.applyNow();
  }

  screenToWorld(sx: number, sy: number): { x: number; y: number } {
    const b = this.base();
    return { x: (sx - b.x - this.view.tx) / this.view.scale, y: (sy - b.y - this.view.ty) / this.view.scale };
  }
  worldToScreen(wx: number, wy: number): { x: number; y: number } {
    const b = this.base();
    return { x: b.x + this.view.tx + wx * this.view.scale, y: b.y + this.view.ty + wy * this.view.scale };
  }
  zoomAt(sx: number, sy: number, scale: number): void {
    const s = clampScale(scale);
    const w = this.screenToWorld(sx, sy);
    const b = this.base();
    this.view.scale = s;
    this.view.tx = sx - b.x - w.x * s;
    this.view.ty = sy - b.y - w.y * s;
    this.schedule();
  }
  reset(): void {
    this.view.scale = 1;
    this.center();
    this.schedule();
  }
  fit(): void {
    if (!this.doc) return;
    const b = contentBounds(this.doc);
    const w = this.root.clientWidth || 800;
    const h = this.root.clientHeight || 600;
    const s = clampScale(Math.min(1, Math.min((w - 48) / Math.max(1, b.w), (h - 48) / Math.max(1, b.h))));
    this.view.scale = s;
    this.view.tx = (w - b.w * s) / 2 - b.x * s - this.base().x;
    this.view.ty = (h - b.h * s) / 2 - b.y * s - this.base().y;
    this.schedule();
  }
  flush(): void {
    if (this.raf != null) {
      if (typeof cancelAnimationFrame === "function") cancelAnimationFrame(this.raf);
      this.raf = null;
    }
    this.applyNow();
  }
  get cullingEnabled(): boolean {
    return this.culling;
  }
  destroy(): void {
    this.root.removeEventListener("wheel", this.onWheel);
    this.root.removeEventListener("pointerdown", this.onDown);
    document.removeEventListener("pointermove", this.onMove);
    document.removeEventListener("pointerup", this.onUp);
    document.removeEventListener("keydown", this.onKey);
    document.removeEventListener("keyup", this.onKeyUp);
    this.sel.remove();
    this.ui.bar.remove();
    this.toast?.remove();
    document.getElementById("cvn-canvas-style")?.remove();
  }

  private base(): { x: number; y: number } { return this.offset; }
  private center(): void {
    const b = this.doc ? contentBounds(this.doc) : { x: 0, y: 0, w: 0, h: 0 };
    this.view.tx = (this.root.clientWidth || 800) / 2 - (b.x + b.w / 2) - this.base().x;
    this.view.ty = (this.root.clientHeight || 600) / 2 - (b.y + b.h / 2) - this.base().y;
  }
  private schedule(): void {
    if (this.raf != null) return;
    const raf = typeof requestAnimationFrame === "function" ? requestAnimationFrame : (cb: FrameRequestCallback) => setTimeout(() => cb(0), 0) as unknown as number;
    this.raf = raf(() => {
      this.raf = null;
      this.applyNow();
    });
  }
  private applyNow(): void {
    if (this.svg) {
      this.svg.style.transformOrigin = "0 0";
      this.svg.style.transform = `translate(${this.view.tx}px, ${this.view.ty}px) scale(${this.view.scale})`;
    }
    this.ui.pct.textContent = `${Math.round(this.view.scale * 100)}%`;
    this.ui.slider.value = String(Math.round(this.view.scale * 100));
    this.updateSelection();
    const w = this.root.clientWidth || 800;
    const h = this.root.clientHeight || 600;
    const a = this.screenToWorld(-w, -h);
    const b = this.screenToWorld(w * 2, h * 2);
    this.culling = cullViewport(this.doc, this.svg, this.positions, { x: a.x, y: a.y, w: b.x - a.x, h: b.y - a.y });
    this.onChange?.({ ...this.view });
  }
  private onWheel = (ev: WheelEvent): void => {
    if ((ev.target as Element).closest?.(CANVAS_OVERLAY)) return;
    ev.preventDefault();
    const r = this.root.getBoundingClientRect();
    this.zoomAt(ev.clientX - r.left, ev.clientY - r.top, this.view.scale * (ev.deltaY < 0 ? 1.1 : 0.9));
  };
  private onDown = (ev: PointerEvent): void => {
    const el = ev.target as Element;
    if (el.closest?.(CANVAS_OVERLAY)) return;
    if (ev.button === 1 || this.space) {
      this.pan = { sx: ev.clientX, sy: ev.clientY, tx: this.view.tx, ty: this.view.ty, moved: false };
      if (ev.button === 1) ev.preventDefault();
      return;
    }
    if (ev.button !== 0) return;
    const node = el.closest(".node[data-id]") as SVGGElement | null;
    if (node && this.doc && this.mode === "free") {
      const id = node.getAttribute("data-id")!;
      this.select(id);
      const [wx, wy] = this.positions[id] ?? [0, 0];
      this.drag = { id, sx: ev.clientX, sy: ev.clientY, wx, wy, dx: 0, dy: 0, moved: false };
      this.draggingNode = node;
      return;
    }
    this.select(null);
    this.pan = { sx: ev.clientX, sy: ev.clientY, tx: this.view.tx, ty: this.view.ty, moved: false };
  };
  private onMove = (ev: PointerEvent): void => {
    if (this.drag) {
      const dx = (ev.clientX - this.drag.sx) / this.view.scale;
      const dy = (ev.clientY - this.drag.sy) / this.view.scale;
      if (!this.drag.moved && Math.hypot(ev.clientX - this.drag.sx, ev.clientY - this.drag.sy) < 3) return;
      this.drag.moved = true;
      this.drag.dx = dx;
      this.drag.dy = dy;
      const o = this.origin[this.drag.id] ?? [this.drag.wx, this.drag.wy];
      if (this.draggingNode) {
        this.draggingNode.style.transform = `translate(${this.drag.wx + dx - o[0]}px, ${this.drag.wy + dy - o[1]}px)`;
      }
      this.showSelection(this.drag.id, this.drag.wx + dx, this.drag.wy + dy);
      const n = this.doc?.view.layout.nodes[this.drag.id];
      if (n) { n.x = this.drag.wx + dx; n.y = this.drag.wy + dy; this.onChange?.({ ...this.view }); }
      return;
    }
    if (!this.pan) return;
    if (!this.pan.moved && Math.hypot(ev.clientX - this.pan.sx, ev.clientY - this.pan.sy) < 4) return;
    this.pan.moved = true;
    this.onPan?.(true);
    this.view.tx = this.pan.tx + ev.clientX - this.pan.sx;
    this.view.ty = this.pan.ty + ev.clientY - this.pan.sy;
    this.schedule();
  };
  private onUp = (): void => {
    if (this.drag) {
      const d = this.drag;
      this.drag = null;
      if (d.moved) {
        const wx = d.wx + d.dx;
        const wy = d.wy + d.dy;
        this.positions[d.id] = [wx, wy];
        const n = this.doc?.view.layout.nodes[d.id];
        if (n) {
          n.x = wx;
          n.y = wy;
        }
        const a = this.doc?.view.anchors.elements[d.id];
        if (a && n) {
          a.x = wx + n.w - 12;
          a.y = wy + 12;
        }
        const c = this.doc?.view.centers.elements[d.id];
        if (c && n) {
          c.x = wx + n.w / 2;
          c.y = wy + n.h / 2;
        }
        const path = `/views/${pointerToken(this.doc?.viewId ?? "v.main")}/layout/pins/${pointerToken(d.id)}`;
        this.stage?.(`拖动元素 ${d.id}`, [{ op: "replace", path, value: [wx, wy] }]);
      }
      this.draggingNode = null;
      this.updateSelection();
      this.onChange?.({ ...this.view });
    }
    if (this.pan?.moved) this.onPan?.(false);
    this.pan = null;
  };
  private onKey = (ev: KeyboardEvent): void => {
    const t = ev.target as HTMLElement;
    if (t?.closest?.("input, textarea, [contenteditable]")) return;
    if (ev.key === " ") {
      this.space = true;
      ev.preventDefault();
    } else if (ev.key.toLowerCase() === "0" && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      this.reset();
    } else if (ev.key.toLowerCase() === "1" && (ev.ctrlKey || ev.metaKey)) {
      ev.preventDefault();
      this.fit();
    } else if ((ev.key === "Delete" || ev.key === "Backspace") && this.selected) {
      ev.preventDefault();
      this.deleteSelected();
    }
  };
  private onKeyUp = (ev: KeyboardEvent): void => {
    if (ev.key === " ") this.space = false;
  };
  select(id: string | null): void {
    this.selected = id;
    this.root.querySelectorAll(".cvn-node-selected").forEach((x) => x.classList.remove("cvn-node-selected"));
    if (id) (this.svg?.querySelector(`.node[data-id="${cssEscape(id)}"]`) as SVGElement | null)?.classList.add("cvn-node-selected");
    this.updateSelection();
  }
  private deleteSelected(): void {
    if (!this.selected) return;
    const blockers = removeElement(this.doc, this.selected, this.stage, this.svg);
    if (blockers.length) {
      this.notify(`不能删除：${blockers.join("；")}`);
      return;
    }
    this.select(null);
  }
  private updateSelection(): void {
    if (!this.selected) {
      this.sel.hidden = true;
      return;
    }
    const [x, y] = this.positions[this.selected] ?? [0, 0];
    this.showSelection(this.selected, x, y);
  }
  private showSelection(id: string, x: number, y: number): void {
    const box = selectionBox(this.doc, id, { [id]: [x, y] }, (wx, wy) => this.worldToScreen(wx, wy), this.view.scale);
    if (!box) {
      this.sel.hidden = true;
      return;
    }
    this.sel.hidden = false;
    Object.assign(this.sel.style, { left: `${box.left}px`, top: `${box.top}px`, width: `${box.width}px`, height: `${box.height}px` });
  }
  private notify(text: string): void {
    this.toast?.remove();
    const el = document.createElement("div");
    el.id = "cvn-canvas-toast";
    el.textContent = text;
    document.body.appendChild(el);
    this.toast = el;
    setTimeout(() => el.remove(), 2600);
  }
}
