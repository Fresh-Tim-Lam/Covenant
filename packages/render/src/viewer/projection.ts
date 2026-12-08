/**
 * CDV 投影字段（构建期）：把「设计意图 + 实现投影」所需原始字段投影进 HTML 内嵌数据。
 *
 * viewer 运行时按与 validate/alignment.ts 同源的规则计算 alignment（B3 可抽共享）；
 * 视图级 x-layer / x-include-closed 走 schema 的 x-* 扩展位。
 */
import type { CovenantDoc, ViewDef } from "@covenant/core";
// catalog 由 profile 包 barrel 再导出（task-1 已补 `export * from "./catalog"`）
import { buildCatalog, type ElementSpecCatalog } from "@covenant/profile";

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
