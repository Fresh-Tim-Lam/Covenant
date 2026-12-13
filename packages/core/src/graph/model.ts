/**
 * graph v0.2 文档主体模型（L2 纯数据）。
 * spec §1 顶层结构 / §2.1 nodes / §2.2 edges / §2.4 labels / §2.5 canvas /
 * §2.6 views / §2.7 annotations / §2.8 links+constraints。
 */
import type { DocConstraint, Link, MetaDef } from "@covenant/core";
import type {
  AnnotationDef,
  At,
  EdgeSemantic,
  NodeSemantic,
  Present,
  Selector,
  Style,
  TextOverride,
  Viewport,
} from "./model-common";
import type { ContainerDef } from "./model-containers";

/** node 结构能力 preset（缺省 plain；与容器 preset 互斥） */
export type NodePreset = "plain" | "text" | "sticky" | "media";

/** edge/tree/message 端点（union；spec §2.2） */
export type Endpoint =
  | { kind: "node"; id: string; side?: "top" | "right" | "bottom" | "left"; position?: number }
  | { kind: "container"; id: string; side?: "top" | "right" | "bottom" | "left" }
  | { kind: "edge"; id: string; u: number }
  | { kind: "free"; x: number; y: number };

/** board-v1 14 箭头枚举（P2 与 board-engine 对齐；默认 end=triangle） */
export const ARROW_STYLES = [
  "none",
  "triangle",
  "triangle_arrow",
  "open_arrow",
  "line_arrow",
  "diamond",
  "hollow_diamond",
  "circle",
  "hollow_circle",
  "square",
  "hollow_square",
  "bar",
  "double_arrow",
  "speed_arrow",
] as const;

export type ArrowStyle = (typeof ARROW_STYLES)[number];

export interface ArrowDef {
  start?: ArrowStyle;
  end?: ArrowStyle;
}

/** 派生不落盘：points/junction/crossing 由引擎计算；仅手工 waypoints 持久化 */
export interface RouteDef {
  shape: "orthogonal" | "straight" | "polyline";
  waypoints?: [number, number][];
  avoid?: "auto" | "off";
}

export interface SegmentTextDef {
  /** 起始弧长（0–1），量化 1e-6 */
  u: number;
  text: string;
}

export interface NodeAttach {
  kind: "node" | "container" | "edge";
  id: string;
  /** 仅 kind=edge 可用：宿主弧长 0–1 */
  u?: number;
}

export interface NodeSlot {
  container: string;
  /** 1-based，与 table.cells 一致 */
  row: number;
  col: number;
}

export interface NodeContent {
  /** canvas.embeds 的 id（em.*） */
  embed: string;
}

/** 节点（点/形状/文本/媒体）：spec §2.1 */
export interface NodeDef {
  id: string;
  kind: string;
  preset?: NodePreset;
  at: At;
  style?: Style;
  text?: TextOverride;
  semantic: NodeSemantic;
  attach?: NodeAttach;
  content?: NodeContent;
  slot?: NodeSlot;
  hidden?: boolean;
}

/** 边（线/树边/时序消息）：spec §2.2 */
export interface EdgeDef {
  id: string;
  kind: string;
  from: Endpoint;
  to: Endpoint;
  route?: RouteDef;
  arrow?: ArrowDef;
  style?: Style;
  /** 整线标签覆盖；缺省 semantic.summary */
  text?: TextOverride;
  segmentTexts?: SegmentTextDef[];
  semantic: EdgeSemantic;
  locked?: boolean;
}

export interface LabelAttach {
  kind: "node" | "edge" | "container";
  id: string;
  /** 仅 kind=edge：宿主弧长 0–1（1e-6） */
  u?: number;
}

/** 标签 anchor 枚举（spec §2.4；与 attach.kind 相容由校验保证） */
export type LabelAnchor = "inside-top" | "mid" | "title-bar" | "cell" | "above" | "below";

/** 标签：spec §2.4 */
export interface LabelDef {
  id: string;
  text: string;
  attach: LabelAttach | null;
  anchor?: LabelAnchor;
  offset?: { dx: number; dy: number };
  x?: number;
  y?: number;
  style?: Style;
}

/** 画笔/高亮：spec §2.5 */
export interface InkDef {
  id: string;
  type: "highlight" | "marker";
  color: string;
  width: number;
  lines: [number, number][][];
  z?: number;
}

export type EmbedKind = "image" | "svg";
export interface EmbedSource {
  type: "data" | "url";
  value: string;
}
export interface EmbedDef {
  id: string;
  kind: EmbedKind;
  src: EmbedSource;
  natural: { w: number; h: number };
  fit: "contain" | "cover" | "fill" | "none";
  alt?: string;
}

export interface CanvasDef {
  viewport?: Viewport;
  ink?: InkDef[];
  embeds?: EmbedDef[];
}

/** 视图级几何覆盖（仅迁移期；新文档 warning） */
export interface GeometryOverrides {
  nodes?: Record<string, { x: number; y: number }>;
  containers?: Record<string, { x: number; y: number }>;
}

/** 视图=过滤+表现（不是第二套坐标）：spec §2.6 */
export interface ViewDef {
  id: string;
  title: string;
  profile?: string;
  include?: Selector;
  exclude?: Selector;
  present?: Present;
  canvas?: { viewport?: Viewport };
  geometryOverrides?: GeometryOverrides;
}

export interface GraphBody {
  nodes: NodeDef[];
  edges: EdgeDef[];
  containers: ContainerDef[];
  labels: LabelDef[];
}

export interface ImportRef {
  from: string;
  select?: string[];
}

/** graph v0.2 文档根：spec §1 */
export interface GraphDoc {
  covenant: "0.2";
  id: string;
  profile: string;
  notation?: string;
  meta: MetaDef;
  graph: GraphBody;
  canvas?: CanvasDef;
  views?: ViewDef[];
  annotations?: AnnotationDef[];
  links?: Link[];
  constraints?: DocConstraint[];
  imports?: ImportRef[];
}

export type {
  AnnotationDef,
  At,
  EdgeSemantic,
  NodeSemantic,
  Present,
  Selector,
  Style,
  TextOverride,
  Viewport,
};
export type { ContainerDef };
