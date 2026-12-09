/**
 * M2 悬浮窗状态机（W1–W12）+ 跟随/避让增强。
 * DOM 事件委托 + 窗口记录；不依赖框架，不 import layout/patch/node。
 */
import type { ViewerDoc } from "../../contract/viewer-data";
import {
  CASCADE, HOVER_CLOSE_MS, SUPPRESS_AFTER_DRAG_MS, anchorUser, followPosition, placeAvoiding,
  type Point, type Rect, type WinKind,
} from "./geometry";
import { type ColorMemo, takeWindowColor } from "./color";
import { type HitTarget, clickTarget, targetAt } from "./hit";
import { bindWindowEl, nudgeWindow, refreshGuideFor, relRect, screenOf, viewportRect } from "./dom";
import { createWindowElement, ensureGuide, ensureStyle, guideLine, injectSegmentHits, type WinLike } from "./view";

interface WinRec extends WinLike {
  el: HTMLElement; line: SVGLineElement; anchor: Point; anchorScreen: Point; closeTimer: number | null;
}
export interface WindowManagerOptions { root: HTMLElement; doc: ViewerDoc; svg: SVGSVGElement; now?: () => number; decorate?: (kind: string, targetId: string, segment: number | null, el: HTMLElement) => void; elementWindows?: boolean }
const keyOf = (t: HitTarget): string => `${t.kind}|${t.id}|${t.segment ?? ""}`;

export class WindowManager {
  private root: HTMLElement;
  private doc: ViewerDoc;
  private svg: SVGSVGElement;
  private guide: SVGSVGElement;
  private wins = new Map<string, WinRec>();
  private memo = new Map<string, ColorMemo>();
  private now: () => number;
  private hoverKey: string | null = null;
  private lastPointer: Point = { x: 28, y: 28 };
  private suppressUntil = 0;
  private zTop = 20;
  private seq = 0;
  private decorate?: WindowManagerOptions["decorate"]; private elementWindows = true;

  constructor(opts: WindowManagerOptions) {
    this.root = opts.root;
    this.doc = opts.doc;
    this.svg = opts.svg;
    this.now = opts.now ?? (() => Date.now()); this.decorate = opts.decorate; this.elementWindows = opts.elementWindows !== false;
    if (getComputedStyle(this.root).position === "static") this.root.style.position = "relative";
    ensureStyle();
    this.guide = ensureGuide(this.root);
    injectSegmentHits(this.svg, this.doc);
    this.root.addEventListener("pointerover", this.onOver);
    this.root.addEventListener("pointerout", this.onOut);
    document.addEventListener("click", this.onDocClick);
    document.addEventListener("keydown", this.onKey);
  }

  /** W5/W10：切图关闭所有窗（含钉住）并复位；重新注入段热区。 */
  setDoc(doc: ViewerDoc, svg: SVGSVGElement): void {
    this.closeAll();
    this.doc = doc;
    this.svg = svg;
    this.hoverKey = null;
    this.memo.clear();
    injectSegmentHits(svg, doc);
  }

  destroy(): void {
    this.closeAll();
    this.root.removeEventListener("pointerover", this.onOver);
    this.root.removeEventListener("pointerout", this.onOut);
    document.removeEventListener("click", this.onDocClick);
    document.removeEventListener("keydown", this.onKey);
    this.guide.remove();
  }

  /** W8：拖窗/画布平移期间抑制 hover/click；结束 260ms 后恢复。 */
  setPanning(active: boolean): void {
    this.suppressUntil = active ? Infinity : this.now() + SUPPRESS_AFTER_DRAG_MS;
  }

  /** 增强①：画布平移/缩放后窗口本体跟随锚点，引导线同步。 */
  refreshFollow(): void {
    for (const rec of this.wins.values()) {
      const next = screenOf(this.svg, this.root, rec.anchor);
      const pos = followPosition(
        { x: parseFloat(rec.el.style.left) || 0, y: parseFloat(rec.el.style.top) || 0 },
        rec.anchorScreen,
        next,
      );
      rec.anchorScreen = next;
      rec.el.style.left = `${pos.x}px`;
      rec.el.style.top = `${pos.y}px`;
      refreshGuideFor(this.svg, this.root, rec);
    }
  }

  get windowCount(): number {
    return this.wins.size;
  }

  getWindow(kind: WinKind, id: string, segment: number | null = null): WinRec | undefined {
    return this.wins.get(keyOf({ kind, id, segment }));
  }

  private onOver = (ev: Event): void => {
    if (this.suppressed()) return;
    const el = ev.target as Element | null;
    const winEl = el?.closest?.(".cvn-win") as HTMLElement | null;
    if (winEl) {
      const rec = this.findByEl(winEl);
      if (rec) this.cancelClose(rec);
      return;
    }
    const t = targetAt(ev.target);
    if (!t) return;
    const key = keyOf(t);
    const e = ev as MouseEvent;
    this.lastPointer = { x: e.clientX ?? this.lastPointer.x, y: e.clientY ?? this.lastPointer.y };
    if (this.hoverKey === key) {
      const rec = this.wins.get(key);
      if (rec) this.cancelClose(rec);
      return;
    }
    // W2：进入新对象立即收敛其它 hover 窗；clicked/钉住窗不动。
    this.closeAllHover();
    this.hoverKey = key;
    this.open(t, "hover");
  };

  private onOut = (ev: Event): void => {
    const t = targetAt(ev.target);
    if (!t) return;
    const key = keyOf(t);
    const rec = this.wins.get(key);
    if (!rec || rec.state !== "hover") return;
    const rel = (ev as MouseEvent).relatedTarget as Element | null;
    const relTarget = rel ? targetAt(rel) : null;
    if (rel && (rel.closest?.(".cvn-win") || (relTarget && keyOf(relTarget) === key))) return;
    if (this.hoverKey === key) this.hoverKey = null;
    this.scheduleClose(rec);
  };

  private onDocClick = (ev: Event): void => {
    if (this.suppressed()) return;
    const el = ev.target as Element | null;
    if (el?.closest?.(".cvn-win")) return;
    if (el?.closest?.("#views, header, a[download], #toast, .node, .edge, .seg-hit, .frame-hit, .contact-hit")) {
      const t = clickTarget(ev.target, Boolean((ev as MouseEvent).altKey));
      if (t) {
        this.lastPointer = { x: (ev as MouseEvent).clientX ?? 0, y: (ev as MouseEvent).clientY ?? 0 };
        this.open(t, "clicked");
        this.hoverKey = null;
        ev.stopPropagation();
      }
      return;
    }
    // W4：画布空白/画布外空白只关未钉住窗。
    for (const rec of [...this.wins.values()]) if (!rec.pinned) this.closeWin(rec);
  };

  private onKey = (ev: KeyboardEvent): void => {
    if (ev.key !== "Escape") return;
    for (const rec of [...this.wins.values()]) if (!rec.pinned) this.closeWin(rec);
  };

  private open(t: HitTarget, state: "hover" | "clicked"): WinRec | null {
    if (this.suppressed() || (t.kind === "element" && !this.elementWindows)) return null;
    const key = keyOf(t);
    const existing = this.wins.get(key);
    if (existing) {
      this.cancelClose(existing);
      existing.state = state;
      existing.el.setAttribute("data-state", state);
      this.bringFront(existing);
      return existing;
    }
    if (state === "hover") this.closeAllHover();
    const anchor = anchorUser(this.doc, t.kind, t.id, t.segment);
    if (!anchor) return null;
    const color = takeWindowColor(key, [...this.wins.values()].map((w) => w.color), this.memo, this.now());
    const fake: WinLike = {
      id: `w${++this.seq}`,
      kind: t.kind,
      targetId: t.id,
      segment: t.segment,
      state,
      pinned: false,
      color,
    };
    const el = createWindowElement(this.doc, fake, this.doc.view.segments[t.id]?.segmentCount ?? 0);
    this.root.appendChild(el);
    const rec: WinRec = {
      ...fake,
      el,
      line: guideLine(this.guide, fake),
      anchor,
      anchorScreen: screenOf(this.svg, this.root, anchor),
      closeTimer: null,
    };
    this.wins.set(key, rec);
    bindWindowEl(this.svg, this.root, rec, {
      close: () => this.closeWin(rec),
      togglePin: () => this.togglePin(rec),
      cancelClose: () => this.cancelClose(rec),
      scheduleClose: () => this.scheduleClose(rec),
      bringFront: () => this.bringFront(rec),
      setPanning: (active) => this.setPanning(active),
      onMove: () => nudgeWindow(this.root, this.svg, rec, rec.anchorScreen, rec.targetId, rec.kind),
      openWholeEdge: () => this.open({ kind: "relation", id: rec.targetId, segment: null }, "clicked"),
    });
    this.place(rec, state);
    this.bringFront(rec);
    this.decorate?.(rec.kind, rec.targetId, rec.segment, rec.el); return rec;
  }

  private place(rec: WinRec, state: "hover" | "clicked"): void {
    const viewport = viewportRect(this.root);
    const w = rec.el.offsetWidth || 360;
    const h = rec.el.offsetHeight || 180;
    const cascade = (this.wins.size % 8) * CASCADE;
    const desired = state === "hover"
      ? { x: this.lastPointer.x + 16 + cascade, y: this.lastPointer.y + 12 + cascade }
      : { x: rec.anchorScreen.x + 16 + cascade, y: rec.anchorScreen.y + 12 + cascade };
    const obstacles: Rect[] = [{ x: rec.anchorScreen.x - 24, y: rec.anchorScreen.y - 24, w: 48, h: 48 }];
    const targetEl = this.svg.querySelector(
      rec.kind === "element"
        ? `.node[data-id="${cssEscape(rec.targetId)}"]`
        : rec.kind === "frame"
          ? `.frame-hit[data-id="${cssEscape(rec.targetId)}"]`
          : `.edge[data-id="${cssEscape(rec.targetId)}"]`,
    );
    if (targetEl) obstacles.push(relRect(this.root, targetEl as SVGGraphicsElement));
    const pos = placeAvoiding(desired, w, h, viewport, obstacles);
    rec.el.style.left = `${pos.x}px`;
    rec.el.style.top = `${pos.y}px`;
    refreshGuideFor(this.svg, this.root, rec);
  }

  private togglePin(rec: WinRec): void {
    rec.pinned = !rec.pinned;
    const btn = rec.el.querySelector(".pin-btn") as HTMLElement;
    btn.classList.toggle("on", rec.pinned);
    btn.setAttribute("aria-pressed", String(rec.pinned));
    rec.el.setAttribute("data-pinned", String(rec.pinned));
    if (rec.pinned) {
      rec.state = "clicked";
      rec.el.setAttribute("data-state", "clicked");
      this.cancelClose(rec);
    }
  }

  private scheduleClose(rec: WinRec): void {
    if (rec.state !== "hover" || rec.pinned) return;
    this.cancelClose(rec);
    rec.closeTimer = window.setTimeout(() => {
      rec.closeTimer = null;
      this.closeWin(rec);
    }, HOVER_CLOSE_MS);
  }

  private cancelClose(rec: WinRec): void {
    if (rec.closeTimer != null) {
      window.clearTimeout(rec.closeTimer);
      rec.closeTimer = null;
    }
  }

  private closeAllHover(): void {
    for (const rec of [...this.wins.values()]) if (rec.state === "hover" && !rec.pinned) this.closeWin(rec);
  }

  closeWin(rec: WinRec): void {
    this.cancelClose(rec);
    rec.el.remove();
    rec.line.remove();
    this.wins.delete(keyOf({ kind: rec.kind, id: rec.targetId, segment: rec.segment }));
    this.memo.set(keyOf({ kind: rec.kind, id: rec.targetId, segment: rec.segment }), {
      color: rec.color,
      ts: this.now(),
    });
  }

  closeAll(): void {
    for (const rec of [...this.wins.values()]) this.closeWin(rec);
    this.hoverKey = null;
  }

  private findByEl(el: HTMLElement): WinRec | undefined {
    for (const rec of this.wins.values()) if (rec.el === el) return rec;
    return undefined;
  }

  private bringFront(rec: WinRec): void {
    this.zTop += 1;
    rec.el.style.zIndex = String(this.zTop);
  }

  private suppressed(): boolean {
    return this.now() < this.suppressUntil;
  }
}

function cssEscape(s: string): string {
  return s.replace(/["\\]/g, "\\$&");
}
