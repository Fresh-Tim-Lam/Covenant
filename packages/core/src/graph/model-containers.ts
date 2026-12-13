/**
 * graph v0.2 容器（Region）与复杂节点 preset 结构（L2 纯数据）。
 * spec §2.3：container preset（region/group/table/lifeline/fragment/tree）+ preset 负载。
 */
import type {
  ElementConstraint,
  Evidence,
  ImplStatus,
  Link,
} from "@covenant/core";
import type { At, Style, TextOverride } from "./model-common";

/** 容器结构 preset（与 node preset 互斥：R9 kind≠结构） */
export type ContainerPreset = "region" | "group" | "table" | "lifeline" | "fragment" | "tree";

/** 归属策略：exclusive=成员唯一归属（缺省）；overlap=允许多归属（boundary 通常 overlap） */
export type Membership = "exclusive" | "overlap";

/** lifeline 8 类型（spec §2.3） */
export type LifelineType =
  | "boundary"
  | "control"
  | "entity"
  | "data_base"
  | "queue"
  | "collection"
  | "actor_lifeline"
  | "object_lifeline";

/** mindmap/tree 7 布局（spec §2.3 tree.layout；具体名称 P2 由 profile.layoutPresets 声明） */
export type TreeLayout =
  | "right_left"
  | "top_bottom"
  | "left"
  | "right"
  | "balanced"
  | "timeline_horizontal"
  | "timeline_vertical";

export type TreeLineStyle = "curve" | "right_angle" | "round_angle";

export interface TableCellDef {
  /** 1-based，与 cells 坐标一致 */
  row: number;
  col: number;
  rowSpan?: number;
  colSpan?: number;
  text?: TextOverride;
  style?: Style;
}

/** table（含 table_uml/table_er/combined_fragment 变体；variant 表达品类） */
export interface TableDef {
  title?: string;
  rowSizes: number[];
  colSizes: number[];
  cells: TableCellDef[];
  variant?: string;
}

/** lifeline 负载；activation 是 node preset plain + attach{kine:container}，无专属字段 */
export interface SequenceDef {
  type: LifelineType;
  size: number;
}

/** tree（思维导图）负载；children 派生不落盘，树边 = edges.kind=tree */
export interface TreeDef {
  /** 根节点 id（n.*） */
  root: string;
  layout: TreeLayout;
  lineStyle?: TreeLineStyle;
}

/** 泳道轴序（仅 region 有意义） */
export interface ContainerLayoutDef {
  axis: "horizontal" | "vertical";
  order?: string[];
}

export interface ContainerPolicyDef {
  ownership?: "first" | "later";
}

export interface ContainerSemantic {
  name: string;
  summary?: string;
  tags?: string[];
  props?: Record<string, unknown>;
  impl_status?: ImplStatus;
  evidence?: Evidence[];
  links?: Link[];
  constraints?: ElementConstraint[];
}

/** 容器（Region）：spec §2.3 */
export interface ContainerDef {
  id: string;
  kind: string;
  preset: ContainerPreset;
  /** region 可由成员包围盒派生；显式时优先 */
  at?: At;
  members?: string[];
  membership?: Membership;
  /** 嵌套父容器（必须同时出现在父 members；防环/深度≤5） */
  parent?: string;
  /** 允许重叠的容器 id（v0.1 frame.overlap 迁移） */
  overlapWith?: string[];
  layout?: ContainerLayoutDef;
  /** 仅 preset=table|fragment */
  table?: TableDef;
  /** 仅 preset=lifeline */
  sequence?: SequenceDef;
  /** 仅 preset=tree */
  tree?: TreeDef;
  policy?: ContainerPolicyDef;
  style?: Style;
  semantic?: ContainerSemantic;
}
