/**
 * M2 悬浮窗 DOM 片段：窗口壳、内容占位、引导线、段热区注入。
 * 只做 DOM 创建/更新，不管理状态（状态在 manager.ts）。
 */
import type { ViewerDoc } from "../../contract/viewer-data";
import { WIN_W, type Point } from "./geometry";

export interface WinLike {
  id: string;
  kind: "element" | "relation" | "segment" | "frame";
  targetId: string;
  segment: number | null;
  state: "hover" | "clicked";
  pinned: boolean;
  color: string;
}

export function ensureStyle(): void {
  if (document.getElementById("cvn-win-style")) return;
  const st = document.createElement("style");
  st.id = "cvn-win-style";
  st.textContent = [
    ".cvn-win{position:absolute;z-index:20;width:360px;max-height:calc(100% - 24px);display:flex;flex-direction:column;background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 8px 28px rgba(15,23,42,.16);font-size:12px;color:#0f172a;overflow:hidden}",
    ".cvn-win .insp-head{display:flex;align-items:center;gap:6px;height:38px;padding:0 8px;border-bottom:1px solid #e2e8f0;cursor:move;user-select:none;flex:none}",
    ".cvn-win .win-dot{width:8px;height:8px;border-radius:50%;flex:none}",
    ".cvn-win .hint{flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#475569}",
    ".cvn-win .insp-actions{display:flex;gap:4px}",
    ".cvn-win .insp-actions button{border:0;background:transparent;cursor:pointer;font:inherit;padding:2px 4px;border-radius:4px;color:#64748b}",
    ".cvn-win .insp-actions button.on{background:#dbeafe;color:#1d4ed8}",
    ".cvn-win .insp-body{padding:8px 10px;overflow:auto;min-height:0}",
    ".cvn-win .insp-body h3{margin:0 0 6px;font-size:13px}",
    ".cvn-win .insp-body p{margin:4px 0;color:#475569}",
    ".cvn-win .insp-body .kv{color:#64748b}",
    "#cvn-guides{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:30;overflow:visible}",
  ].join("");
  document.head.appendChild(st);
}

export function contentTitle(doc: ViewerDoc, kind: WinLike["kind"], id: string, segment: number | null, n: number): string {
  if (kind === "frame") {
    const f = (doc.frames ?? []).find((x) => x.id === id);
    return `区域 · ${f?.name ?? id}`;
  }
  if (kind === "element") {
    const e = (doc.elements ?? []).find((x) => x.id === id);
    return `元素 · ${e?.name ?? id}`;
  }
  const r = (doc.relations ?? []).find((x) => x.id === id);
  if (kind === "segment") return `关系段 · ${r?.kind ?? id} · 段 ${segment ?? 0}/${n}`;
  return `关系 · ${r?.kind ?? id}`;
}

export function contentBody(doc: ViewerDoc, kind: WinLike["kind"], id: string, segment: number | null): string {
  if (kind === "frame") {
    const f = (doc.frames ?? []).find((x) => x.id === id);
    return `<h3>${esc(f?.kind ?? "")}</h3><p>${esc((f?.members ?? []).join("、") || "（无成员）")}</p><div class="kv">位置：区域角标</div>`;
  }
  if (kind === "element") {
    const e = (doc.elements ?? []).find((x) => x.id === id);
    return `<h3>${esc(e?.kind ?? "")}</h3><p>${esc(e?.summary ?? "（无摘要）")}</p><div class="kv">位置：元素中心</div>`;
  }
  const r = (doc.relations ?? []).find((x) => x.id === id);
  const whole = kind === "segment" ? '<button type="button" class="open-whole-edge">查看整条关系</button>' : "";
  return `<h3>${esc(r?.kind ?? "")}</h3><p>${esc(r?.summary ?? "（无摘要）")}</p><div class="kv">位置：${kind === "segment" ? `段 ${segment ?? 0} 中点` : "整边弧长中点"}</div>${whole}`;
}

function esc(s: string): string {
  return String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

export function createWindowElement(doc: ViewerDoc, w: WinLike, totalSegments: number): HTMLElement {
  const el = document.createElement("div");
  el.className = "cvn-win";
  el.setAttribute("data-win", w.id);
  el.setAttribute("data-kind", w.kind);
  el.setAttribute("data-target", w.targetId);
  if (w.segment != null) el.setAttribute("data-segment", String(w.segment));
  el.setAttribute("data-state", w.state);
  el.setAttribute("data-color", w.color);
  el.style.width = `${WIN_W}px`;
  el.innerHTML =
    `<div class="insp-head"><span class="win-dot" style="background:${w.color}"></span>` +
    `<span class="hint">${esc(contentTitle(doc, w.kind, w.targetId, w.segment, totalSegments))}</span>` +
    `<span class="insp-actions"><button type="button" class="pin-btn" aria-pressed="false" title="钉住">📌</button>` +
    `<button type="button" class="insp-close" title="关闭">×</button></span></div>` +
    `<div class="insp-body">${contentBody(doc, w.kind, w.targetId, w.segment)}</div>`;
  return el;
}

export function ensureGuide(root: HTMLElement): SVGSVGElement {
  const old = root.querySelector<SVGSVGElement>("#cvn-guides");
  if (old) return old;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.id = "cvn-guides";
  svg.setAttribute("aria-hidden", "true");
  root.appendChild(svg);
  return svg;
}

export function guideLine(guide: SVGSVGElement, w: WinLike): SVGLineElement {
  let line = guide.querySelector<SVGLineElement>(`line[data-win="${w.id}"]`);
  if (line) return line;
  line = document.createElementNS("http://www.w3.org/2000/svg", "line");
  line.setAttribute("data-win", w.id);
  line.setAttribute("stroke", w.color);
  line.setAttribute("stroke-width", "1.2");
  line.setAttribute("stroke-dasharray", "4 3");
  line.setAttribute("pointer-events", "none");
  guide.appendChild(line);
  return line;
}

export function updateGuide(line: SVGLineElement, from: Point, to: Point): void {
  line.setAttribute("x1", String(from.x));
  line.setAttribute("y1", String(from.y));
  line.setAttribute("x2", String(to.x));
  line.setAttribute("y2", String(to.y));
}

/** W11：给静态 SVG 的 line 关系注入段热区（data-id/data-segment；透明 stroke 10）。 */
export function injectSegmentHits(svg: SVGSVGElement, doc: ViewerDoc): void {
  for (const [id, seg] of Object.entries(doc.view.segments)) {
    const group = svg.querySelector(`.edge[data-id="${cssEscape(id)}"]`);
    if (!group) continue;
    for (let k = 0; k + 1 < seg.points.length; k++) {
      if (group.querySelector(`.seg-hit[data-segment="${k}"]`)) continue;
      const a = seg.points[k]!, b = seg.points[k + 1]!;
      const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
      path.setAttribute("class", "seg-hit");
      path.setAttribute("data-id", id);
      path.setAttribute("data-segment", String(k));
      path.setAttribute("d", `M${a[0]},${a[1]} L${b[0]},${b[1]}`);
      path.setAttribute("fill", "none");
      path.setAttribute("stroke", "transparent");
      path.setAttribute("stroke-width", "10");
      path.setAttribute("pointer-events", "stroke");
      group.appendChild(path);
    }
  }
}

function cssEscape(s: string): string {
  return s.replace(/["\\]/g, "\\$&");
}
