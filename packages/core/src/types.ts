/**
 * Covenant 内核类型（Tier-0/2 文档模型）。
 * 字段的权威定义见 docs/design/format-spec-v0.md 与 schema/kernel.schema.json。
 */

export type Severity = "error" | "warning" | "info";
export type Level = "L0" | "L1" | "L2" | "L3" | "L4" | "L5" | "L6";

/** 校验产出的一条问题（结构见 format-spec §7） */
export interface Finding {
  code: string;
  level: Level;
  severity: Severity;
  message: string;
  elementId?: string;
  path?: string;
  fixHint?: string;
  autoFixable?: boolean;
}

export interface Link {
  kind: "code" | "adr" | "issue" | "doc" | "url" | "metric";
  ref: string;
}

export interface ElementConstraint {
  id: string;
  text: string;
  kind?: "metric" | "manual" | "test";
  ref?: string;
}

export interface Port {
  id: string;
  name?: string;
}

/** 实现状态：缺省 = implemented（见 format-spec §5.7） */
export type ImplStatus = "implemented" | "partial" | "planned" | "not_connected" | "unknown";

/** 结构化证据：不校验路径存在性；path 为仓库相对 POSIX 路径 */
export interface Evidence {
  kind: "doc" | "code";
  path: string;
  lines?: string;
}

export interface ElementDef {
  id: string;
  kind: string;
  name: string;
  summary: string;
  tech?: string;
  tags?: string[];
  props?: Record<string, unknown>;
  constraints?: ElementConstraint[];
  links?: Link[];
  parent?: string;
  ports?: Port[];
  impl_status?: ImplStatus;
  evidence?: Evidence[];
}

export interface RelationDef {
  id: string;
  kind: string;
  from: string;
  to: string;
  summary: string;
  props?: Record<string, unknown>;
  constraints?: ElementConstraint[];
  routing?: "orthogonal" | "bezier" | "straight";
  waypoints?: number[][];
  /** line=画线（缺省）；contact=空间接触，不画线（契约+校验，无自动吸附） */
  representation?: "line" | "contact";
  /** 开放角色引用；取值词表由命名空间 `relations[].roles` 声明 */
  role?: string;
  impl_status?: ImplStatus;
  evidence?: Evidence[];
}

export interface FrameDef {
  id: string;
  kind: string;
  name: string;
  members: string[];
  /** 父区域（frame→frame 嵌套；与 element.parent 语义不同） */
  parent?: string;
  /** 允许与本区域重叠的 frame id 列表（v0 仅声明，不做几何校验） */
  overlap?: string[];
  /** 泳道轴（仅 swimlane 有意义） */
  axis?: "horizontal" | "vertical";
  /** 泳道内成员排列顺序（必须 ⊆ members，且需同时声明 axis） */
  order?: string[];
}

/** 标签附着目标（原子 attach 协议；v0 仅 element/relation/frame） */
export type LabelAttachKind = "element" | "relation" | "frame";

export interface LabelAttach {
  kind: LabelAttachKind;
  id: string;
}

/** v0 最小 anchor 集；按 attach.kind 限定（见 docs/design/atom-model-v0.md §11） */
export type LabelAnchor = "inside-top" | "mid" | "title-bar";

/** 文档级标签（原子模型 Label）：attach=null 为独立标签（需 x/y） */
export interface LabelDef {
  id: string;
  text: string;
  attach: LabelAttach | null;
  anchor?: LabelAnchor;
  offset?: { dx: number; dy: number };
  x?: number;
  y?: number;
}

export interface Selector {
  elements?: string[];
  relations?: string[];
  frames?: string[];
  tags?: string[];
}

export interface LayoutDef {
  engine?: "elk" | "dagre" | "sequencer" | "none";
  direction?: "RIGHT" | "LEFT" | "DOWN" | "UP";
  spacing?: { rank?: number; node?: number };
  pins?: Record<string, [number, number]>;
}

export interface PresentDef {
  notation?: string;
  theme?: string;
  show_frame_labels?: boolean;
  /** 节点呈现：box（默认框）/ junction（接线点 + 点间线，交叉处画跳线弧） */
  node_style?: "box" | "junction";
  annotations?: { status?: string[]; severity?: string[] };
}

export interface ViewDef {
  id: string;
  title: string;
  profile?: string;
  include?: Selector;
  exclude?: Selector;
  layout?: LayoutDef;
  present?: PresentDef;
  canvas?: Record<string, unknown>;
}

export type AnnotationTarget =
  | { kind: "relation"; id: string; aspect?: string; segment?: number }
  | { kind: "element" | "frame" | "view" | "document"; id: string; aspect?: string }
  | { kind: "region"; view: string; rect: [number, number, number, number]; quote?: string };

export interface ThreadItem {
  author: string;
  at: string;
  text: string;
}

export interface AnnotationDef {
  id: string;
  target: AnnotationTarget;
  type: "risk" | "question" | "decision" | "todo" | "defect" | "smell" | "conflict";
  severity: "blocker" | "high" | "medium" | "low";
  title: string;
  body?: string;
  status: "open" | "ack" | "resolved" | "wontfix" | "superseded";
  author: string;
  created: string;
  updated?: string;
  links?: Link[];
  ai_hint?: string;
  thread?: ThreadItem[];
  resolution?: { by: string; at: string; ref?: string };
}

export interface DocConstraint {
  id: string;
  type: string;
  severity?: "error" | "warning" | "info";
  [key: string]: unknown;
}

export interface MetaDef {
  title: string;
  purpose: string;
  non_goals: string[];
  audience?: ("human" | "ai")[];
  status?: "draft" | "review" | "frozen" | "deprecated";
  rev?: number;
  owners?: string[];
  updated?: string;
  ai?: { summary?: string; budget_tokens?: number };
}

export interface CovenantDoc {
  covenant: string;
  id: string;
  profile: string;
  notation?: string;
  meta: MetaDef;
  imports?: { from: string; select?: string[] }[];
  elements?: ElementDef[];
  relations?: RelationDef[];
  frames?: FrameDef[];
  labels?: LabelDef[];
  views?: ViewDef[];
  annotations?: AnnotationDef[];
  links?: Link[];
  constraints?: DocConstraint[];
}

/** 解析结果：成功时 doc 存在，失败时只有 findings */
export interface ParseResult {
  doc?: CovenantDoc;
  findings: Finding[];
}
