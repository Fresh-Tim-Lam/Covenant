/**
 * M4b 批注：静态 SVG 上的角标 + 点击查看 + 新增批注（add /annotations/-，走编辑器 pending）。
 * 只读 DATA；新增只进 pending，不直接改图/回写。
 */
import type { ViewerAnnotation, ViewerDoc } from "../contract/viewer-data";
import { PendingStore, type PatchOp } from "./editor/commands";

const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const svgNs = "http://www.w3.org/2000/svg";
const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export interface AnnotationOptions {
  root?: HTMLElement;
  /** 主编辑器的 pending 入口；缺省用本模块内 PendingStore（测试/独立使用） */
  stage?: (label: string, ops: PatchOp[]) => void;
}

function targetKey(t: ViewerAnnotation["target"]): string {
  if (t.kind === "document") return "document|";
  if (t.kind === "region") return "region|";
  if (!t.id) return "";
  const seg = t.kind === "relation" && t.segment != null ? String(t.segment) : "";
  return `${t.kind}|${t.id}|${seg}`;
}

function segmentMid(points: [number, number][], seg: number): { x: number; y: number } | null {
  const a = points[seg];
  const b = points[seg + 1];
  return a && b ? { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 } : null;
}

export class AnnotationController {
  readonly store = new PendingStore();
  private root: HTMLElement;
  private stage?: (label: string, ops: PatchOp[]) => void;
  private doc: ViewerDoc | null = null;
  private svg: SVGSVGElement | null = null;
  private button: HTMLButtonElement;
  private dialog: HTMLElement | null = null;
  private dialogTitle = "";

  constructor(opts: AnnotationOptions = {}) {
    this.root = opts.root ?? document.body;
    this.stage = opts.stage;
    this.ensureStyle();
    this.button = document.createElement("button");
    this.button.type = "button";
    this.button.id = "cvn-ann-add";
    this.button.textContent = "新增批注";
    this.button.addEventListener("click", () => this.openForm());
    this.root.appendChild(this.button);
  }

  get dialogOpen(): boolean {
    return this.dialog !== null;
  }
  get badgeCount(): number {
    return this.svg?.querySelectorAll("#cvn-badges circle").length ?? 0;
  }

  /** 切图刷新：移除旧角标组，按新 doc.annotationCounts 重绘；无批注时零残留。 */
  setDoc(doc: ViewerDoc | null, svg: SVGSVGElement | null): void {
    this.svg?.querySelector("#cvn-badges")?.remove();
    this.doc = doc;
    this.svg = svg;
    if (!doc || !svg) return;
    const counts = doc.annotationCounts ?? this.deriveCounts(doc);
    const entries = Object.entries(counts).filter(([key, n]) => n > 0 && (key.startsWith("element|") || key.startsWith("relation|") || key.startsWith("frame|")));
    if (!entries.length) return;
    const g = document.createElementNS(svgNs, "g");
    g.setAttribute("id", "cvn-badges");
    for (const [key, count] of entries) {
      const [kind, id, seg] = key.split("|");
      const pos = this.badgePos(kind, id!, seg ?? "");
      if (!pos) continue;
      const circle = document.createElementNS(svgNs, "circle");
      circle.setAttribute("cx", String(pos.x));
      circle.setAttribute("cy", String(pos.y));
      circle.setAttribute("r", "10");
      circle.setAttribute("fill", "#dc2626");
      circle.setAttribute("stroke", "#fff");
      circle.setAttribute("stroke-width", "1.5");
      circle.setAttribute("data-kind", kind!);
      circle.setAttribute("data-id", id!);
      circle.setAttribute("data-count", String(count));
      if (seg) circle.setAttribute("data-seg", seg);
      circle.style.cursor = "pointer";
      circle.addEventListener("click", () => this.openView(kind!, id!, seg ?? ""));
      const text = document.createElementNS(svgNs, "text");
      text.setAttribute("x", String(pos.x));
      text.setAttribute("y", String(pos.y + 3.6));
      text.setAttribute("text-anchor", "middle");
      text.setAttribute("font-size", "10.5");
      text.setAttribute("font-weight", "700");
      text.setAttribute("fill", "#fff");
      text.textContent = String(count);
      g.appendChild(circle);
      g.appendChild(text);
    }
    if (g.childNodes.length) svg.appendChild(g);
  }

  destroy(): void {
    this.close();
    this.svg?.querySelector("#cvn-badges")?.remove();
    this.button.remove();
    document.getElementById("cvn-ann-style")?.remove();
  }

  private deriveCounts(doc: ViewerDoc): Record<string, number> {
    const out: Record<string, number> = {};
    for (const a of doc.annotations ?? []) {
      if (a.status !== "open" && a.status !== "ack") continue;
      const key = targetKey(a.target);
      if (key) out[key] = (out[key] ?? 0) + 1;
    }
    return out;
  }

  private badgePos(kind: string, id: string, seg: string): { x: number; y: number } | null {
    const view = this.doc?.view;
    if (!view) return null;
    if (kind === "element") {
      const a = view.anchors.elements[id];
      if (a) return a;
      const n = view.layout.nodes[id];
      return n ? { x: n.x + n.w - 12, y: n.y + 12 } : null;
    }
    if (kind === "relation") {
      if (seg !== "") {
        const points = view.segments[id]?.points;
        return points ? segmentMid(points, Number(seg)) : null;
      }
      return view.anchors.relations[id] ?? null;
    }
    if (kind === "frame") {
      const r = view.frames[id]?.rect;
      return r ? { x: r.x + r.w, y: r.y + 8 } : null;
    }
    return null;
  }

  private openView(kind: string, id: string, seg: string): void {
    const anns = (this.doc?.annotations ?? []).filter((a) => targetKey(a.target) === `${kind}|${id}|${seg}`);
    const list = anns.length
      ? anns
          .map(
            (a) =>
              `<article class="cvn-ann-card"><h4>${esc(a.title)}</h4><p>${esc(a.body ?? "")}</p>` +
              `<div class="cvn-ann-meta">状态 ${esc(a.status)} · 作者 ${esc(a.author ?? "—")} · ${esc(a.at ?? "")}</div></article>`,
          )
          .join("")
      : `<p>${esc(kind)} ${esc(id)} 的批注</p>`;
    this.openDialog(`批注 · ${kind} ${id}`, list, false);
  }

  openForm(target?: { kind: "element"; id: string }): void {
    if (!this.doc) return;
    const targets = [
      `<option value="document|">document</option>`,
      ...(this.doc.elements ?? []).map((e) => `<option value="element|${esc(e.id)}">element · ${esc(e.name || e.id)}</option>`),
      ...(this.doc.relations ?? []).map((r) => `<option value="relation|${esc(r.id)}">relation · ${esc(r.id)}</option>`),
      ...(this.doc.frames ?? []).map((f) => `<option value="frame|${esc(f.id)}">frame · ${esc(f.name || f.id)}</option>`),
    ].join("");
    this.openDialog(
      "新增批注",
      `<label class="cvn-ann-field">title *<input name="title" type="text"></label>` +
        `<label class="cvn-ann-field">body<textarea name="body" rows="3"></textarea></label>` +
        `<label class="cvn-ann-field">target<select name="target">${targets}</select></label>` +
        `<label class="cvn-ann-field">status<select name="status"><option>open</option><option>ack</option><option>resolved</option></select></label>` +
        `<div class="cvn-ann-error"></div>`,
      true,
    );
    if (target && this.dialog) (this.dialog.querySelector('[name="target"]') as HTMLSelectElement).value = `element|${target.id}`;
  }

  private openDialog(title: string, bodyHtml: string, form: boolean): void {
    this.close();
    this.dialogTitle = title;
    const el = document.createElement("div");
    el.id = "cvn-ann-dialog";
    el.innerHTML =
      `<div class="cvn-ann-panel" role="dialog" aria-label="${esc(title)}"><header><strong>${esc(title)}</strong>` +
      `<button type="button" class="cvn-ann-close">×</button></header><div class="cvn-ann-body">${bodyHtml}</div>` +
      (form ? `<footer><button type="button" class="cvn-ann-save">保存补丁</button></footer>` : "") +
      `</div>`;
    this.dialog = el;
    this.root.appendChild(el);
    el.querySelector(".cvn-ann-close")!.addEventListener("click", () => this.close());
    if (form) el.querySelector(".cvn-ann-save")!.addEventListener("click", () => this.save());
  }

  private save(): void {
    if (!this.doc || !this.dialog) return;
    const title = (this.dialog.querySelector('[name="title"]') as HTMLInputElement).value.trim();
    const body = (this.dialog.querySelector('[name="body"]') as HTMLTextAreaElement).value.trim();
    const [kind, id] = (this.dialog.querySelector('[name="target"]') as HTMLSelectElement).value.split("|");
    const status = (this.dialog.querySelector('[name="status"]') as HTMLSelectElement).value;
    const err = this.dialog.querySelector(".cvn-ann-error") as HTMLElement;
    if (!title) {
      err.textContent = "title 必填";
      return;
    }
    const target: ViewerAnnotation["target"] = kind === "document" ? { kind: "document", id: this.doc.docId } : { kind: kind as "element" | "relation" | "frame", id };
    const value = {
      id: this.newId(),
      target,
      type: "risk",
      severity: "medium",
      title,
      body,
      status,
      author: "human:local",
      created: new Date().toISOString(),
    };
    const label = `新增批注 ${title}`;
    const ops: PatchOp[] = [{ op: "add", path: "/annotations/-", value }];
    if (this.stage) this.stage(label, ops);
    else this.store.add(label, ops);
    this.close();
  }

  private newId(): string {
    const existing = new Set((this.doc?.annotations ?? []).map((a) => a.id));
    for (;;) {
      let id = "a.";
      for (let i = 0; i < 26; i++) id += CROCKFORD[Math.floor(Math.random() * CROCKFORD.length)];
      if (!existing.has(id)) return id;
    }
  }

  private close(): void {
    this.dialog?.remove();
    this.dialog = null;
    void this.dialogTitle;
  }

  private ensureStyle(): void {
    if (document.getElementById("cvn-ann-style")) return;
    const st = document.createElement("style");
    st.id = "cvn-ann-style";
    st.textContent =
      "#cvn-ann-add{position:fixed;left:14px;bottom:14px;z-index:70;border:1px solid #cbd5e1;background:#fff;border-radius:6px;padding:6px 10px;font:12px system-ui;cursor:pointer;box-shadow:0 4px 16px rgba(15,23,42,.12)}" +
      "#cvn-ann-dialog{position:fixed;inset:0;background:rgba(15,23,42,.25);z-index:210;display:flex;align-items:flex-start;justify-content:center;padding-top:8vh}" +
      ".cvn-ann-panel{width:440px;max-height:80vh;overflow:auto;background:#fff;border-radius:10px;box-shadow:0 16px 48px rgba(15,23,42,.3);font:13px system-ui;color:#0f172a}" +
      ".cvn-ann-panel header{display:flex;justify-content:space-between;align-items:center;padding:10px 12px;border-bottom:1px solid #e2e8f0}" +
      ".cvn-ann-panel header button{border:0;background:none;font-size:18px;cursor:pointer}" +
      ".cvn-ann-body{padding:10px 12px;display:grid;gap:8px}" +
      ".cvn-ann-field{display:grid;gap:3px;font-size:12px;color:#475569}" +
      ".cvn-ann-field input,.cvn-ann-field textarea,.cvn-ann-field select{width:100%;box-sizing:border-box;padding:4px 6px;border:1px solid #cbd5e1;border-radius:5px;font:inherit}" +
      ".cvn-ann-error{color:#dc2626;min-height:14px}" +
      ".cvn-ann-card{border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px}" +
      ".cvn-ann-card h4{margin:0 0 4px;font-size:13px}.cvn-ann-meta{color:#64748b;font-size:11px}" +
      ".cvn-ann-panel footer{padding:10px 12px;border-top:1px solid #e2e8f0;text-align:right}" +
      ".cvn-ann-panel footer button{border:1px solid #2563eb;background:#2563eb;color:#fff;border-radius:5px;padding:4px 10px;cursor:pointer}";
    document.head.appendChild(st);
  }
}
