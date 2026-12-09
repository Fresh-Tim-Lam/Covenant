/** 飞书式放置：列表选 kind → 十字光标/ghost → 画布点击落点 → 单条 pending（add + pins）。 */
import type { ViewerDoc } from "../contract/viewer-data";
import type { CanvasController } from "./canvas";
import { pointerToken } from "./canvas-utils";
import type { PatchOp } from "./editor/commands";

export interface PlacingOptions {
  root: HTMLElement;
  canvas: CanvasController;
  getActive: () => { doc: ViewerDoc; svg: SVGSVGElement } | null;
  stage: (label: string, ops: PatchOp[]) => void;
  onCreate?: (id: string) => void;
}
const NODE_W = 190;
const NODE_H = 74;
const SHAPES: Record<string, string> = {
  circle: "○", person: "●", cylinder: "▤", hexagon: "⬡", diamond: "◆", stadium: "▬", parallelogram: "▱", "rounded-box": "▢", box: "▭",
};

export class PlacingController {
  active: string | null = null;
  private root: HTMLElement;
  private canvas: CanvasController;
  private getActive: PlacingOptions["getActive"];
  private stage: PlacingOptions["stage"];
  private onCreate?: PlacingOptions["onCreate"];
  private ghost: HTMLElement;
  private status: HTMLElement | null;
  private count = 0;
  private created = new Set<string>();

  constructor(opts: PlacingOptions) {
    this.root = opts.root;
    this.canvas = opts.canvas;
    this.getActive = opts.getActive;
    this.stage = opts.stage;
    this.onCreate = opts.onCreate;
    this.status = document.getElementById("app-status");
    this.ghost = document.createElement("div");
    this.ghost.id = "cvn-ghost";
    this.root.appendChild(this.ghost);
    this.root.addEventListener("pointerdown", this.onDown, true);
    this.root.addEventListener("pointermove", this.onMove);
    this.root.addEventListener("contextmenu", this.onContext);
    document.addEventListener("keydown", this.onKey);
  }

  start(kind: string): void {
    const a = this.getActive();
    if (!a?.doc.catalog?.byKind[kind]) return;
    this.active = kind;
    this.root.classList.add("cnv-placing");
    this.ghost.classList.add("on");
    this.ghost.innerHTML = `<span style="display:grid;place-items:center;width:${NODE_W}px;height:${NODE_H}px;color:var(--color-accent);font-size:20px">${SHAPES[a.doc.catalog.byKind[kind]!.shape ?? "box"] ?? "▭"}</span>`;
    this.say(`放置模式：点击画布放置 ${kind}，Esc 退出`);
  }

  stop(): void {
    const was = this.active;
    this.active = null;
    this.root.classList.remove("cnv-placing");
    this.ghost.classList.remove("on");
    if (was) this.say("浏览模式");
  }

  destroy(): void {
    this.stop();
    this.ghost.remove();
    this.root.removeEventListener("pointerdown", this.onDown, true);
    this.root.removeEventListener("pointermove", this.onMove);
    this.root.removeEventListener("contextmenu", this.onContext);
    document.removeEventListener("keydown", this.onKey);
  }

  /** 测试/键盘：在 root 本地坐标放置。 */
  placeAt(sx: number, sy: number): string | null {
    const a = this.getActive();
    const kind = this.active;
    if (!a || !kind) return null;
    const spec = a.doc.catalog?.byKind[kind];
    if (!spec) return null;
    const world = this.canvas.screenToWorld(sx, sy);
    const id = this.newId(kind);
    const name = `${kind}-${++this.count}`;
    const props = spec.defaults ?? {};
    const target = { kind, id, name, summary: "", props };
    const path = `/views/${pointerToken(a.doc.viewId ?? "v.main")}/layout/pins/${pointerToken(id)}`;
    this.stage(`放置 ${kind} ${name}`, [
      { op: "add", path: "/elements/-", value: target },
      { op: "replace", path, value: [world.x - NODE_W / 2, world.y - NODE_H / 2] },
    ]);
    this.draft(a.svg, id, kind, world, name);
    this.created.add(id);
    this.say(`已放置 ${name}（连续放置中，Esc 退出）`);
    this.onCreate?.(id);
    return id;
  }

  private newId(kind: string): string {
    const a = this.getActive();
    const used = new Set([...(a?.doc.elements ?? []).map((e) => e.id), ...this.created]);
    for (let n = 1; ; n++) {
      const id = `e.${kind}-${n}`;
      if (!used.has(id)) return id;
    }
  }

  private draft(svg: SVGSVGElement, id: string, kind: string, world: { x: number; y: number }, name: string): void {
    const NS = "http://www.w3.org/2000/svg";
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "cvn-draft");
    g.setAttribute("data-id", id);
    g.setAttribute("data-kind", kind);
    const x = world.x - NODE_W / 2;
    const y = world.y - NODE_H / 2;
    const rect = document.createElementNS(NS, "rect");
    rect.setAttribute("x", String(x));
    rect.setAttribute("y", String(y));
    rect.setAttribute("width", String(NODE_W));
    rect.setAttribute("height", String(NODE_H));
    rect.setAttribute("rx", "8");
    rect.setAttribute("fill", "#ffffff");
    rect.setAttribute("stroke", "#2563eb");
    rect.setAttribute("stroke-width", "1.5");
    rect.setAttribute("stroke-dasharray", "6 3");
    const text = document.createElementNS(NS, "text");
    text.setAttribute("x", String(x + 12));
    text.setAttribute("y", String(y + 24));
    text.setAttribute("font-size", "13");
    text.setAttribute("font-weight", "600");
    text.setAttribute("fill", "#0f172a");
    text.textContent = name;
    g.append(rect, text);
    svg.appendChild(g);
  }

  private onDown = (ev: PointerEvent): void => {
    if (!this.active || ev.button !== 0) return;
    const el = ev.target as Element;
    if (el.closest?.( "#cvn-node-toolbar, #cvn-popover, #cvn-defs, #cvn-canvas-bar, .cvn-editor-bar")) return;
    ev.preventDefault();
    ev.stopPropagation();
    const r = this.root.getBoundingClientRect();
    const id = this.placeAt(ev.clientX - r.left, ev.clientY - r.top);
    if (ev.shiftKey && id) this.stop();
  };
  private onMove = (ev: PointerEvent): void => {
    if (!this.active) return;
    const r = this.root.getBoundingClientRect();
    Object.assign(this.ghost.style, { left: `${ev.clientX - r.left - NODE_W / 2}px`, top: `${ev.clientY - r.top - NODE_H / 2}px` });
  };
  private onContext = (ev: Event): void => {
    if (!this.active) return;
    ev.preventDefault();
    this.stop();
  };
  private onKey = (ev: KeyboardEvent): void => {
    if (ev.key === "Escape" && this.active) this.stop();
  };
  private say(text: string): void {
    if (!this.status) return;
    this.status.setAttribute("aria-live", "polite");
    this.status.textContent = text;
  }
}
