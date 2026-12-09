/**
 * M4c+d 运行时展示：CDV 双区 inspector、crossings 两向行、contact 邻接标记/语义行。
 * 只读 DATA 与静态 SVG；窗口内容通过 WindowManager.decorate 钩子追加。
 */
import type { ViewerDoc, ViewerRelation } from "../contract/viewer-data";

type Ext = Record<string, unknown>;

export interface DualZones {
  declared: boolean;
  intent: [string, string][];
  impl: [string, string][];
}

const esc = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function renderValue(v: unknown): string {
  if (v == null) return "—";
  if (Array.isArray(v)) {
    if (!v.length) return "—";
    return v.map((x) => (typeof x === "object" ? JSON.stringify(x) : String(x))).join("；");
  }
  if (typeof v === "object") return JSON.stringify(v);
  return String(v);
}

function entriesOf(obj: Ext): [string, string][] {
  return Object.entries(obj).map(([k, v]) => [k, renderValue(v)]);
}

/** 元素/关系字段来源（实体 + CDV 字段），供声明分区与回退共用。 */
function fieldMap(doc: ViewerDoc, kind: "element" | "relation", id: string): Ext {
  const base = kind === "element" ? doc.elements?.find((e) => e.id === id) : doc.relations?.find((r) => r.id === id);
  const fields = kind === "element" ? doc.cdv?.elements?.[id] : doc.cdv?.relations?.[id];
  const out: Ext = {};
  if (kind === "element") {
    const e = base as Ext | undefined;
    for (const k of ["kind", "name", "summary", "tech", "implStatus", "impl_status", "evidence", "parent"]) {
      if (e?.[k] !== undefined) out[k] = e[k];
    }
    if (e?.implStatus !== undefined) out.impl_status = e.implStatus;
    if (e?.impl_status !== undefined) out.implStatus = e.impl_status;
  } else {
    const r = base as Ext | undefined;
    for (const k of ["kind", "summary", "representation", "role", "implStatus", "impl_status", "evidence"]) {
      if (r?.[k] !== undefined) out[k] = r[k];
    }
    if (r?.implStatus !== undefined) out.impl_status = r.implStatus;
    if (r?.impl_status !== undefined) out.implStatus = r.impl_status;
  }
  if (fields?.props) out.props = fields.props;
  if (fields?.links) out.links = (fields.links as { kind: string; ref: string }[]).map((l) => `${l.kind}:${l.ref}`);
  if (fields?.constraints) out.constraints = fields.constraints;
  if (fields?.impl_status) out.impl_status = fields.impl_status;
  if (fields?.representation) out.representation = fields.representation;
  return out;
}

/** 声明的 projection.intent/impl 字段名 → 双区；无声明回退 name/summary/tech + impl_status/evidence。 */
export function dualZones(doc: ViewerDoc, kind: "element" | "relation", id: string): DualZones {
  const map = fieldMap(doc, kind, id);
  const decl = doc.projection?.[kind];
  const declared = Boolean(decl && (decl.intent?.length || decl.impl?.length));
  if (declared && decl) {
    return {
      declared: true,
      intent: (decl.intent ?? []).filter((k) => map[k] !== undefined).map((k) => [k, renderValue(map[k])]),
      impl: (decl.impl ?? []).filter((k) => map[k] !== undefined).map((k) => [k, renderValue(map[k])]),
    };
  }
  const intentKeys = kind === "element" ? ["name", "summary", "tech"] : ["kind", "summary", "representation", "role"];
  return {
    declared: false,
    intent: intentKeys.filter((k) => map[k] !== undefined).map((k) => [k, renderValue(map[k])]),
    impl: ["impl_status", "evidence"].filter((k) => map[k] !== undefined).map((k) => [k, renderValue(map[k])]),
  };
}

/** crossings 两向：关系 → 穿边界 frame 名；frame → 被穿越关系数。 */
export function crossingLines(doc: ViewerDoc, kind: "relation" | "frame", id: string): string[] {
  const list = doc.crossings ?? doc.view.crossings ?? [];
  if (!list.length) return [];
  if (kind === "relation") {
    const names = [...new Set(list.filter((c) => c.relation === id).map((c) => {
      const f = (doc.frames ?? []).find((x) => x.id === c.frame);
      return f?.name || c.frame;
    }))].sort();
    return names.length ? [`穿边界：${names.join("、")}`] : [];
  }
  const n = list.filter((c) => c.frame === id).length;
  return n > 0 ? [`被穿越：${n} 条关系`] : [];
}

export function contactOf(doc: ViewerDoc, id: string): ViewerRelation | undefined {
  return (doc.relations ?? []).find((r) => r.id === id && r.representation === "contact");
}

function svgEl(name: string, attrs: Record<string, string>): SVGElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  return el;
}

/** 运行时 contact 标记：静态 SVG 已有 contact-mark 时跳过；否则在两节点中点画双短刻线。 */
function injectContactMarkers(doc: ViewerDoc, svg: SVGSVGElement): void {
  svg.querySelector("#cvn-contact-marks")?.remove();
  const contacts = (doc.relations ?? []).filter((r) => r.representation === "contact");
  if (!contacts.length) return;
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  g.setAttribute("id", "cvn-contact-marks");
  for (const rel of contacts) {
    if (svg.querySelector(`.edge[data-id="${rel.id}"] .contact-mark`)) continue;
    const seg = doc.view.segments[rel.id]?.points;
    const from = doc.view.layout.nodes[rel.from];
    const to = doc.view.layout.nodes[rel.to];
    let a: [number, number] | undefined = seg?.[0];
    let b: [number, number] | undefined = seg?.[seg.length - 1];
    if (!a && from) a = [from.x + from.w / 2, from.y + from.h / 2];
    if (!b && to) b = [to.x + to.w / 2, to.y + to.h / 2];
    if (!a || !b) continue;
    const mx = (a[0] + b[0]) / 2;
    const my = (a[1] + b[1]) / 2;
    const d =
      Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1])
        ? `M${mx - 3},${my - 4} V${my + 4} M${mx + 3},${my - 4} V${my + 4}`
        : `M${mx - 4},${my - 3} H${mx + 4} M${mx - 4},${my + 3} H${mx + 4}`;
    const path = svgEl("path", {
      class: "cvn-contact-mark contact-mark",
      "data-id": rel.id,
      d,
      fill: "none",
      stroke: "#7c3aed",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "pointer-events": "none",
    });
    g.appendChild(path);
  }
  if (g.childNodes.length) svg.appendChild(g);
}

function injectFrameHits(doc: ViewerDoc, svg: SVGSVGElement): void {
  svg.querySelector("#cvn-frame-hits")?.remove();
  const frames = Object.entries(doc.view.frames ?? {});
  if (!frames.length) return;
  const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
  g.setAttribute("id", "cvn-frame-hits");
  for (const [id, f] of frames) {
    g.appendChild(
      svgEl("rect", {
        class: "frame-hit",
        "data-id": id,
        x: String(f.rect.x),
        y: String(f.rect.y),
        width: String(f.rect.w),
        height: String(f.rect.h),
        fill: "none",
        stroke: "transparent",
        "stroke-width": "10",
        "pointer-events": "stroke",
      }),
    );
  }
  if (g.childNodes.length) svg.appendChild(g);
}

export class CdvController {
  private doc: ViewerDoc | null = null;
  private svg: SVGSVGElement | null = null;

  setDoc(doc: ViewerDoc | null, svg: SVGSVGElement | null): void {
    this.svg?.querySelector("#cvn-contact-marks")?.remove();
    this.svg?.querySelector("#cvn-frame-hits")?.remove();
    this.doc = doc;
    this.svg = svg;
    if (doc && svg) {
      injectContactMarkers(doc, svg);
      injectFrameHits(doc, svg);
    }
  }

  destroy(): void {
    this.svg?.querySelector("#cvn-contact-marks")?.remove();
    this.svg?.querySelector("#cvn-frame-hits")?.remove();
    this.doc = null;
    this.svg = null;
  }

  /** 窗口打开后追加 CDV 双区 / crossings / contact 行；无数据仅 CDV 回退区。 */
  decorateWindow(kind: string, id: string, _segment: number | null, el: HTMLElement): void {
    const doc = this.doc;
    if (!doc || !el || el.getAttribute("data-cdv-decorated")) return;
    const body = el.querySelector<HTMLElement>(".insp-body");
    if (!body) return;
    const parts: string[] = [];
    if (kind === "element" || kind === "relation") {
      const zones = dualZones(doc, kind, id);
      const rows = (xs: [string, string][]): string =>
        xs.length ? `<ul>${xs.map(([k, v]) => `<li><b>${esc(k)}</b> ${esc(v)}</li>`).join("")}</ul>` : `<p>（无）</p>`;
      parts.push(
        `<div class="cvn-cdv"><section class="cdv-sec cdv-intent" data-zone="intent"><h5>设计意图 Design Intent</h5>${rows(zones.intent)}</section>` +
          `<section class="cdv-sec cdv-impl" data-zone="impl"><h5>实现投影 Implementation Projection</h5>${rows(zones.impl)}</section></div>`,
      );
    }
    if (kind === "relation" || kind === "frame") {
      for (const line of crossingLines(doc, kind, id)) {
        parts.push(`<div class="kv crossing-row">${esc(line)}</div>`);
      }
    }
    if (kind === "relation") {
      const contact = contactOf(doc, id);
      if (contact) {
        parts.push(`<div class="kv contact-semantic"><b>接触</b>contact · ${esc(contact.summary || "空间接触（不画线）")}</div>`);
      }
    }
    if (parts.length) {
      el.setAttribute("data-cdv-decorated", "1");
      body.insertAdjacentHTML("beforeend", parts.join(""));
    }
  }
}
