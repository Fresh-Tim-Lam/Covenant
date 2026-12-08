/**
 * CDV 投影字段（构建期）：把「设计意图 + 实现投影」所需原始字段投影进 HTML 内嵌数据。
 *
 * viewer 运行时按与 validate/alignment.ts 同源的规则计算 alignment（B3 可抽共享）；
 * 视图级 x-layer / x-include-closed 走 schema 的 x-* 扩展位。
 */
import type { CovenantDoc, ViewDef } from "@covenant/core";
// catalog 由 profile 包 barrel 再导出（task-1 已补 `export * from "./catalog"`）
import { buildCatalog, shapeForKind, type ElementSpecCatalog } from "@covenant/profile";

export interface CdvNodeFields {
  props?: Record<string, unknown>;
  constraints?: unknown[];
  links?: { kind: string; ref: string }[];
  /** relation.representation（contact = 不画线，viewer 窗口展示接触语义） */
  representation?: "line" | "contact";
}

export interface CdvViewFields {
  /** 层级（L0 / L0.5 / L1…），来自 view["x-layer"] 或 present["x-layer"] */
  layer: string | null;
  /** 历史视图：true 时显示已关闭（有 closeReason）的关系 */
  includeClosed: boolean;
  elements: Record<string, CdvNodeFields>;
  relations: Record<string, CdvNodeFields>;
}

type Ext = Record<string, unknown>;

function pick(node: {
  props?: Record<string, unknown>;
  constraints?: unknown[];
  links?: { kind: string; ref: string }[];
  representation?: "line" | "contact";
}): CdvNodeFields {
  const out: CdvNodeFields = {};
  if (node.props && Object.keys(node.props).length) out.props = node.props;
  if (node.constraints && node.constraints.length) out.constraints = node.constraints;
  if (node.links && node.links.length) out.links = node.links;
  if (node.representation) out.representation = node.representation;
  return out;
}

export function projectCdvFields(d: CovenantDoc, viewDef?: ViewDef): CdvViewFields {
  const view = (viewDef ?? {}) as Ext;
  const present = (view.present ?? {}) as Ext;
  return {
    layer: (view["x-layer"] as string | undefined) ?? (present["x-layer"] as string | undefined) ?? null,
    includeClosed: !!(view["x-include-closed"] ?? present["x-include-closed"]),
    elements: Object.fromEntries((d.elements ?? []).map((e) => [e.id, pick(e)])),
    relations: Object.fromEntries((d.relations ?? []).map((r) => [r.id, pick(r)])),
  };
}

/** frame 只读几何（构建期投影）：边界公式与 packages/render/src/index.ts 的 frameBox 同源。 */
export interface ProjectedFrame {
  id: string;
  kind: string;
  name: string;
  members: string[];
  x: number;
  y: number;
  w: number;
  h: number;
}

interface LayoutRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function projectFrames(
  d: CovenantDoc,
  layout: { nodes: Record<string, LayoutRect> },
): Record<string, ProjectedFrame> {
  const out: Record<string, ProjectedFrame> = {};
  for (const frame of d.frames ?? []) {
    const rects = (frame.members ?? []).map((m) => layout.nodes[m]).filter((r): r is LayoutRect => !!r);
    if (!rects.length) continue;
    const pad = 18;
    const x = Math.min(...rects.map((r) => r.x)) - pad;
    const y = Math.min(...rects.map((r) => r.y)) - pad - 14;
    const x2 = Math.max(...rects.map((r) => r.x + r.w)) + pad;
    const y2 = Math.max(...rects.map((r) => r.y + r.h)) + pad;
    out[frame.id] = {
      id: frame.id,
      kind: frame.kind,
      name: frame.name,
      members: [...(frame.members ?? [])],
      x,
      y,
      w: x2 - x,
      h: y2 - y,
    };
  }
  return out;
}

/** 元素工厂 catalog 的构建期投影（P0-4）：viewer 创建表单/工具栏的唯一 kind/defaults 来源。 */
export interface ProjectedFactory {
  profileRef: string;
  kinds: string[];
  byKind: ElementSpecCatalog["byKind"];
}

export function projectFactory(d: CovenantDoc): ProjectedFactory {
  const catalog = buildCatalog(d.profile);
  return { profileRef: d.profile, kinds: catalog.kinds, byKind: catalog.byKind };
}

/** namespace projection 段的 render 侧投影（task-43；由 CLI build 从 namespace 文件读取后传入）。 */
export interface ProjectionSpec {
  intent?: string[];
  impl?: string[];
  level?: Record<string, string>;
}

export type Projections = Record<string, ProjectionSpec>;

/**
 * 按文档实际出现的 element/relation kind 过滤后注入 DATA.docs[*].projection。
 * 未传 projections（无 namespace 声明）→ undefined，JSON 序列化时省略，行为=现状。
 */
export function projectDocProjections(
  d: CovenantDoc,
  projections?: Projections,
): Record<string, ProjectionSpec> | undefined {
  if (!projections) return undefined;
  const kinds = new Set<string>([
    ...(d.elements ?? []).map((e) => e.kind),
    ...(d.relations ?? []).map((r) => r.kind),
  ]);
  const out: Record<string, ProjectionSpec> = {};
  for (const [kind, spec] of Object.entries(projections)) {
    if (!kinds.has(kind)) continue;
    const level = spec.level
      ? Object.fromEntries(Object.entries(spec.level).filter(([k]) => kinds.has(k)))
      : undefined;
    out[kind] = {
      ...(spec.intent ? { intent: [...spec.intent] } : {}),
      ...(spec.impl ? { impl: [...spec.impl] } : {}),
      ...(level && Object.keys(level).length ? { level } : {}),
    };
  }
  return Object.keys(out).length ? out : undefined;
}

/** G5：line 关系段与 frame 边界相交的派生记录（投影层；语义规则留声明）。 */
export interface CrossingFrame {
  relation: string;
  frame: string;
}

export interface CrossingFrameGeo {
  x: number;
  y: number;
  w: number;
  h: number;
}

function cross(ax: number, ay: number, bx: number, by: number): number {
  return ax * by - ay * bx;
}

/** 线段相交（含端点/共线叠合），用于线穿 frame 边界。 */
function segmentsCross(
  ax: number,
  ay: number,
  bx: number,
  by: number,
  cx: number,
  cy: number,
  dx: number,
  dy: number,
): boolean {
  const d1 = cross(bx - ax, by - ay, cx - ax, cy - ay);
  const d2 = cross(bx - ax, by - ay, dx - ax, dy - ay);
  const d3 = cross(dx - cx, dy - cy, ax - cx, ay - cy);
  const d4 = cross(dx - cx, dy - cy, bx - cx, by - cy);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
  const on = (px: number, py: number, qx: number, qy: number, rx: number, ry: number): boolean =>
    Math.abs(cross(qx - px, qy - py, rx - px, ry - py)) < 1e-9 &&
    rx >= Math.min(px, qx) - 1e-9 && rx <= Math.max(px, qx) + 1e-9 &&
    ry >= Math.min(py, qy) - 1e-9 && ry <= Math.max(py, qy) + 1e-9;
  return on(ax, ay, bx, by, cx, cy) || on(ax, ay, bx, by, dx, dy) || on(cx, cy, dx, dy, ax, ay) || on(cx, cy, dx, dy, bx, by);
}

function segmentHitsFrame(a: [number, number], b: [number, number], f: CrossingFrameGeo): boolean {
  const x2 = f.x + f.w, y2 = f.y + f.h;
  const edges: [number, number, number, number][] = [
    [f.x, f.y, x2, f.y],
    [x2, f.y, x2, y2],
    [x2, y2, f.x, y2],
    [f.x, y2, f.x, f.y],
  ];
  for (const [cx, cy, dx, dy] of edges) {
    if (segmentsCross(a[0], a[1], b[0], b[1], cx, cy, dx, dy)) return true;
  }
  return false;
}

/**
 * 构建期派生：每条 line 关系（contact 跳过）逐段检查是否与 frame 边界相交；
 * 同一 relation→frame 只记一次，按 relation/frame 稳定排序。
 */
export function projectCrossings(
  d: CovenantDoc,
  segments: Record<string, { points: [number, number][] }>,
  layout: { nodes: Record<string, CrossingFrameGeo> },
): CrossingFrame[] | undefined {
  const frames = projectFrames(d, layout);
  const frameIds = Object.keys(frames).sort();
  if (!frameIds.length) return undefined;
  const contact = new Set((d.relations ?? []).filter((r) => r.representation === "contact").map((r) => r.id));
  const out: CrossingFrame[] = [];
  for (const rel of d.relations ?? []) {
    if (contact.has(rel.id)) continue;
    const geo = segments[rel.id];
    if (!geo || geo.points.length < 2) continue;
    for (const fid of frameIds) {
      const f = frames[fid]!;
      let hit = false;
      for (let k = 0; k + 1 < geo.points.length && !hit; k++) {
        hit = segmentHitsFrame(geo.points[k]!, geo.points[k + 1]!, f);
      }
      if (hit) out.push({ relation: rel.id, frame: fid });
    }
  }
  out.sort((a, b) => (a.relation < b.relation ? -1 : a.relation > b.relation ? 1 : a.frame < b.frame ? -1 : a.frame > b.frame ? 1 : 0));
  return out.length ? out : undefined;
}

/** G4 图例条目（机制派生：按文档出现 kind；语义/文案由声明扩展）。 */
export interface LegendEntry {
  kind: string;
  type: "element" | "relation";
  shape?: string;
  dash?: string;
  label?: string;
}

const ELEMENT_DASH: Record<string, string> = {
  datastore: "6 3",
  "data-store": "6 3",
  "external-system": "6 3",
  "external-entity": "6 3",
  "container-ref": "6 3",
  external: "6 3",
};

const STATUS_DASH: Record<string, string> = {
  partial: "7 4",
  planned: "2 3",
  not_connected: "5 5",
  unknown: "2 3",
};

/** 构建期按当前文档实际出现的 kind 生成图例；无元素时省略该键。 */
export function projectLegend(d: CovenantDoc): LegendEntry[] | undefined {
  const elements = d.elements ?? [];
  if (!elements.length) return undefined;
  const known = buildCatalog(d.profile).kinds.length > 0;
  const elementKinds = [...new Set(elements.map((e) => e.kind))].sort();
  const rels = d.relations ?? [];
  const relKinds = [...new Set(rels.map((r) => r.kind))].sort();
  const entries: LegendEntry[] = [];
  for (const kind of elementKinds) {
    entries.push({
      kind,
      type: "element",
      ...(known ? { shape: shapeForKind(kind, d.profile) } : {}),
      ...(known && ELEMENT_DASH[kind] ? { dash: ELEMENT_DASH[kind] } : {}),
      label: kind,
    });
  }
  for (const kind of relKinds) {
    const group = rels.filter((r) => r.kind === kind);
    const allContact = group.every((r) => r.representation === "contact");
    let dash = "";
    if (known && allContact) dash = "contact";
    else if (known) {
      const st = group.find((r) => (r.impl_status ?? "implemented") !== "implemented")?.impl_status;
      dash = (st && STATUS_DASH[st]) || "";
    }
    entries.push({ kind, type: "relation", dash, label: kind });
  }
  return entries.length ? entries : undefined;
}
