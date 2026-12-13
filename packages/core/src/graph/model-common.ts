/**
 * graph v0.2 公共原语（L2 纯数据）。
 * 权威定义：docs/design/graph-v0.2-spec.md §2。
 */
import type {
  DocConstraint,
  ElementConstraint,
  Evidence,
  ImplStatus,
  Link,
  MetaDef,
  Port,
} from "@covenant/core";

export type GraphVersion = "0.2";

/** 世界坐标（浮点、可负）；w/h ≥ 1；angle 度；z 整数 */
export interface At {
  x: number;
  y: number;
  w: number;
  h: number;
  angle?: number;
  z?: number;
  locked?: boolean;
}

export interface Style {
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  strokeStyle?: "solid" | "dashed" | "dotted";
  opacity?: number;
  cornerRadius?: number;
  fontSize?: number;
  fontWeight?: number | string;
  color?: string;
}

/** 显示文本覆盖；缺省由 semantic 派生 */
export interface TextOverride {
  text: string;
  align?: "left" | "center" | "right";
  valign?: "top" | "middle" | "bottom";
  fontSize?: number;
  fontWeight?: number | string;
  color?: string;
  maxLines?: number;
}

/** 设计精神载荷（node）；spec §2.1 semantic 子字段 */
export interface NodeSemantic {
  name: string;
  summary?: string;
  tech?: string;
  tags?: string[];
  props?: Record<string, unknown>;
  impl_status?: ImplStatus;
  evidence?: Evidence[];
  links?: Link[];
  constraints?: ElementConstraint[];
  roles?: string[];
  ports?: Port[];
  /** 语义父级（非几何归属） */
  parent?: string;
  collapsed?: boolean;
}

/** 设计精神载荷（edge） */
export interface EdgeSemantic {
  summary: string;
  representation?: "line" | "contact";
  role?: string;
  props?: Record<string, unknown>;
  constraints?: ElementConstraint[];
  impl_status?: ImplStatus;
  evidence?: Evidence[];
  links?: Link[];
}

export interface Viewport {
  x: number;
  y: number;
  zoom: number;
}

/** 视图选择器（v0.2 键；v0.1 的 elements/relations/frames 迁移时映射） */
export interface Selector {
  nodeIds?: string[];
  edgeIds?: string[];
  containerIds?: string[];
  labelIds?: string[];
  kinds?: string[];
  tags?: string[];
}

export interface Present {
  notation?: string;
  theme?: string;
  showContainerLabels?: boolean;
  nodeStyle?: "box" | "junction";
  annotations?: { status?: string[]; severity?: string[] };
}

export type AnnotationTarget =
  | {
      kind: "node" | "edge" | "container" | "label" | "view" | "document";
      id: string;
      aspect?: string;
      segment?: number;
      u?: number;
    }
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

export type { DocConstraint, ElementConstraint, Evidence, ImplStatus, Link, MetaDef, Port };
