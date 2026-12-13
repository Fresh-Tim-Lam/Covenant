/**
 * graph v0.2 fast 校验的共享常量/工具/Ctx（L1/L2 分包用）。
 * 纯数据、无 IO；错误码见 graph-v0.2-spec §5。
 */
import type { Finding } from "@covenant/core";
import type { ContainerDef, EdgeDef, LabelDef, NodeDef } from "./model";
import { ARROW_STYLES } from "./model";

export const ID_RE = /^(n|ed|c|l|i|em|v|k)\.[a-z0-9][a-z0-9-]*$|^a\.[0-9A-Za-z-]{8,}$/;
export const U_TOL = 1e-6;

export const NODE_PRESETS = new Set(["plain", "text", "sticky", "media"]);
export const CONTAINER_PRESETS = new Set(["region", "group", "table", "lifeline", "fragment", "tree"]);
export const LIFELINE_TYPES = new Set([
  "boundary", "control", "entity", "data_base", "queue", "collection", "actor_lifeline", "object_lifeline",
]);
export const TREE_LAYOUTS = new Set([
  "right_left", "top_bottom", "left", "right", "balanced", "timeline_horizontal", "timeline_vertical",
]);
export const TREE_LINES = new Set(["curve", "right_angle", "round_angle"]);
export const ANCHORS = new Set(["inside-top", "mid", "title-bar", "cell", "above", "below"]);
export const ENDPOINT_KINDS = new Set(["node", "container", "edge", "free"]);
export const REPRESENTATIONS = new Set(["line", "contact"]);
export const IMPL_STATUSES = new Set(["implemented", "partial", "planned", "not_connected", "unknown"]);
export const ARROWS = new Set<string>(ARROW_STYLES);

export type Obj = Record<string, unknown>;
export const obj = (v: unknown): Obj | undefined =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : undefined;
export const isStr = (v: unknown): v is string => typeof v === "string";
export const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
export const isArr = Array.isArray;
export const isPos = (v: unknown): v is number => isNum(v) && v > 0;

/** u 量化 1e-6：微单位上允许浮点噪声（spec §2.2「容差 1e-6」） */
export const quantized = (u: number): boolean => {
  const scaled = u * 1e6;
  return Math.abs(scaled - Math.round(scaled)) <= U_TOL;
};

/** 校验上下文：统一 finding 构造与文件路径 */
export interface Ctx {
  file: string;
  findings: Finding[];
  add: (
    code: string,
    level: "L1" | "L2",
    severity: "error" | "warning",
    message: string,
    id?: string,
    fixHint?: string,
  ) => void;
}

/** graph 四原子数组（L1 收集后交给 L2 引用检查） */
export interface GraphBody {
  nodes: NodeDef[];
  edges: EdgeDef[];
  containers: ContainerDef[];
  labels: LabelDef[];
}

export const FIELDS = {
  node: new Set([
    "id", "kind", "preset", "at", "style", "text", "semantic", "attach", "content", "slot", "hidden",
  ]),
  edge: new Set(["id", "kind", "from", "to", "route", "arrow", "style", "text", "segmentTexts", "semantic", "locked"]),
  container: new Set([
    "id", "kind", "preset", "at", "members", "membership", "parent", "overlapWith", "layout",
    "table", "sequence", "tree", "policy", "style", "semantic",
  ]),
  label: new Set(["id", "text", "attach", "anchor", "offset", "x", "y", "style"]),
} as const;

export const makeCtx = (file: string): Ctx => {
  const findings: Finding[] = [];
  return {
    file,
    findings,
    add: (code, level, severity, message, id, fixHint) =>
      findings.push({ code, level, severity, message, path: file, elementId: id, fixHint }),
  };
};
