/**
 * `covenant/viewer-data/v2` 数据契约（M1a 骨架）。
 *
 * 边界：只含类型/常量/纯守卫函数；不 import DOM、Node、@covenant/layout 或
 * @covenant/patch（浏览器 bundle 必须保持零运行时依赖）。
 * 版本号唯一事实源：@covenant/core 的 COVENANT_VERSION（A9 禁硬编码）。
 * 设计：docs/design/frontend-architecture-v1.md §2（字段全可选兼容旧数据）。
 */

import { COVENANT_VERSION } from "@covenant/core/version";

export const VIEWER_DATA_VERSION = "covenant/viewer-data/v2" as const;
export type ViewerDataVersion = typeof VIEWER_DATA_VERSION;

export interface ViewerGenerator {
  name: string;
  version: string;
}

export interface ViewerMeta {
  title: string;
  docs: number;
  annotations: number;
}

export interface ViewerRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ViewerPoint {
  x: number;
  y: number;
}

export interface ViewerSegmentGeometry {
  points: [number, number][];
  segmentCount: number;
}

export interface ViewerFrameGeometry {
  rect: ViewerRect;
  titleRect?: ViewerRect;
}

export interface ViewerLabelGeometry {
  rect: ViewerRect;
}

export interface ViewerCrossing {
  relation: string;
  frame: string;
}

export interface ViewerLegendEntry {
  kind: string;
  type: "element" | "relation";
  shape?: string;
  dash?: string;
  label?: string;
}

export interface ViewerAnchor {
  x: number;
  y: number;
}

export interface ViewerGeometry {
  size: { width: number; height: number };
  layout: { nodes: Record<string, ViewerRect> };
  /** IC-1 世界坐标（pins 优先，否则布局结果） */
  positions?: Record<string, [number, number]>;
  pins?: Record<string, [number, number]>;
  contentBounds?: ViewerRect;
  viewport?: { x: number; y: number; zoom: number };
  canvasMode?: "free" | "layout";
  anchors: { elements: Record<string, ViewerAnchor>; relations: Record<string, ViewerAnchor> };
  centers: { elements: Record<string, ViewerAnchor>; relations: Record<string, ViewerAnchor> };
  segments: Record<string, ViewerSegmentGeometry>;
  frames: Record<string, ViewerFrameGeometry>;
  crossings?: ViewerCrossing[];
  legend?: ViewerLegendEntry[];
  labels?: Record<string, ViewerLabelGeometry>;
}

export interface ViewerEvidence {
  kind: string;
  path: string;
  lines?: string;
}

export interface ViewerElement {
  id: string;
  kind: string;
  name: string;
  summary?: string;
  tech?: string;
  tags?: string[];
  props?: Record<string, unknown>;
  implStatus?: string;
  implStatusExplicit?: boolean;
  evidence?: ViewerEvidence[];
  shape?: string;
  parent?: string | null;
}

export interface ViewerRelation {
  id: string;
  kind: string;
  from: string;
  to: string;
  summary?: string;
  representation?: "line" | "contact";
  role?: string;
  implStatus?: string;
  implStatusExplicit?: boolean;
  evidence?: ViewerEvidence[];
}

export interface ViewerFrame {
  id: string;
  kind: string;
  name: string;
  members: string[];
  parent?: string | null;
  overlap?: string[];
  axis?: "horizontal" | "vertical";
  order?: string[];
}

export interface ViewerLabel {
  id: string;
  text: string;
  attach?: { kind: string; id: string } | null;
  anchor?: string;
  x?: number;
  y?: number;
}

export interface ViewerAnnotationTarget {
  kind: "document" | "element" | "relation" | "frame" | "label" | "view" | "region";
  id?: string;
  segment?: number | null;
}

export interface ViewerAnnotation {
  id: string;
  target: ViewerAnnotationTarget;
  type: string;
  severity: string;
  title: string;
  body?: string;
  status: string;
  author?: string;
  /** 创建时间（M4b；旧数据可缺省） */
  at?: string;
  aiHint?: string;
}

export interface ViewerCdvFields {
  props?: Record<string, unknown>;
  constraints?: unknown[];
  links?: { kind: string; ref: string }[];
  impl_status?: string;
  representation?: "line" | "contact";
}

export interface ViewerCdv {
  layer?: string | null;
  includeClosed?: boolean;
  elements: Record<string, ViewerCdvFields>;
  relations: Record<string, ViewerCdvFields>;
}

export interface ViewerCatalogSpec {
  shape?: string;
  required?: string[];
  /** 与 required 同义，声明驱动表单的必填 props */
  requiredProps?: string[];
  /** kind -> prop -> 允许值（声明驱动下拉） */
  propEnums?: Record<string, string[]>;
  /** 向后兼容别名 */
  enums?: Record<string, unknown>;
  defaults?: Record<string, unknown>;
  constraints?: string[];
  layer?: string | null;
  projection?: { intent?: string[]; impl?: string[] } | null;
}

export interface ViewerCatalog {
  profileRef: string;
  namespaces?: string[];
  kinds: string[];
  relationKinds?: string[];
  byKind: Record<string, ViewerCatalogSpec>;
}

export interface ViewerWriteback {
  docPath: string;
  baseRev: number;
  baseHash?: string;
  serve?: { patch?: string; edit?: string };
}

export interface ViewerDoc {
  key: string;
  docId: string;
  viewId: string | null;
  title: string;
  /** 侧栏显示名（旧版口径：doc title + " · " + view title） */
  label?: string;
  group?: string;
  purpose?: string;
  nonGoals?: string[];
  rev?: number;
  profile?: string;
  sourcePath?: string;
  capabilities?: string[];
  /** 构建期静态 SVG（M1b：shell 直接内嵌；浏览器不重新渲染） */
  svg?: string;
  /** 图例条目（M4a；与 view.legend 双写兼容，空/缺省 = 不渲染容器） */
  legend?: ViewerLegendEntry[];
  view: ViewerGeometry;
  elements: ViewerElement[];
  relations: ViewerRelation[];
  frames?: ViewerFrame[];
  labels?: ViewerLabel[];
  annotations?: ViewerAnnotation[];
  /** 角标计数：`kind|id|segment`（document 为 `document|`），只统计 open/ack（M4b） */
  annotationCounts?: Record<string, number>;
  /** 命名空间投影声明（M4c）：kind -> intent/impl 字段名；缺省回退现有字段 */
  projection?: Record<string, { intent?: string[]; impl?: string[] }>;
  /** 跨边界记录（M4c；与 view.crossings 双写兼容） */
  crossings?: ViewerCrossing[];
  catalog?: ViewerCatalog;
  cdv?: ViewerCdv;
  writeback?: ViewerWriteback;
}

export interface ViewerData {
  version: ViewerDataVersion;
  generator: ViewerGenerator;
  hash?: string;
  meta: ViewerMeta;
  docs: ViewerDoc[];
}

/** 浏览器/Node 共用的最小守卫：版本 + docs 数组；字段级兼容由消费方按需回退。 */
export function isViewerData(value: unknown): value is ViewerData {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<ViewerData>;
  return v.version === VIEWER_DATA_VERSION && Array.isArray(v.docs);
}

export function emptyViewerData(title = "Covenant"): ViewerData {
  return {
    version: VIEWER_DATA_VERSION,
    generator: { name: "covenant", version: COVENANT_VERSION },
    meta: { title, docs: 0, annotations: 0 },
    docs: [],
  };
}
