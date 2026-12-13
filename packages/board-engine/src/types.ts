/** L1 核心类型：BoardScene 是引擎私有名义类型，不别名 graph v0.2。 */
export type NodeId = string;
export type Point = { x: number; y: number };
export type Rect = { x: number; y: number; width: number; height: number };
export type NodeType =
  | "composite_shape" | "text_shape" | "sticky_note" | "section" | "group"
  | "connector" | "paint" | "table" | "combined_fragment" | "image" | "svg"
  | "mind_map" | "life_line" | "activation" | string;
export interface TextSpec { text: string; font_size?: number; color?: string }
export interface StyleSpec { fill?: string; stroke?: string; strokeWidth?: number }
export interface ConnectorEnd {
  attached_object?: { id: NodeId; anchor?: number | Point } | null;
  position: Point;
  seg_ref?: { owner: NodeId; seg: number; u: number } | null;
}
export interface ConnectorSpec {
  start: ConnectorEnd;
  end: ConnectorEnd;
  style?: string;
  arrow_start?: boolean;
  arrow_end?: boolean;
}
export interface BoardNode {
  id: NodeId;
  type: NodeType;
  x: number; y: number; width: number; height: number;
  z_index?: number;
  parent_id?: NodeId | null;
  text?: TextSpec;
  style?: StyleSpec;
  locked?: boolean;
  children?: NodeId[];
  shape?: string;
  connector?: ConnectorSpec;
  paint?: { type: "highlight" | "marker"; lines: Point[]; width?: number; color?: string };
  table?: unknown;
  mind_map_root?: unknown;
  mind_map_node?: unknown;
  lifeline?: unknown;
  [key: string]: unknown;
}
export interface BoardSceneData {
  version: "board-engine/1";
  whiteboard?: { id?: string; title?: string; theme?: number };
  nodes: BoardNode[];
}
/** 名义类：不能与 GraphDoc 互相赋值。 */
export class BoardScene {
  readonly brand = "BoardScene" as const;
  readonly nodes: BoardNode[];
  readonly whiteboard?: BoardSceneData["whiteboard"];
  constructor(data: BoardSceneData) { this.nodes = data.nodes; this.whiteboard = data.whiteboard; }
}
export interface SceneChange { kind: "add" | "update" | "remove" | "replace"; ids: NodeId[] }
export interface SceneEvent { rev: number; changes: SceneChange[] }
export interface Theme {
  background: string; nodeFill: string; nodeStroke: string; text: string;
  connector: string; selection: string; preview: string;
}
export const DEFAULT_THEME: Theme = {
  background: "#ffffff", nodeFill: "#ffffff", nodeStroke: "#475569", text: "#0f172a",
  connector: "#64748b", selection: "#2563eb", preview: "#2563eb",
};
export interface SceneStore {
  readonly scene: BoardScene;
  readonly rev: number;
  get(id: NodeId): BoardNode | undefined;
  all(): readonly BoardNode[];
  add(node: BoardNode): BoardNode;
  update(id: NodeId, patch: Partial<BoardNode>): BoardNode | undefined;
  remove(id: NodeId): boolean;
  worldOf(node: BoardNode | NodeId): Point;
  parentOf(id: NodeId): BoardNode | undefined;
  childrenOf(id: NodeId): BoardNode[];
  descendants(id: NodeId): BoardNode[];
  subscribe(fn: (ev: SceneEvent) => void): () => void;
  transaction<T>(fn: () => T): T;
  snapshot(): BoardSceneData;
  restore(data: BoardSceneData): void;
}
export class EngineError extends Error {
  constructor(readonly code: string, message: string) { super(message); this.name = "EngineError"; }
}
