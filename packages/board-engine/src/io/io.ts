/** L1 只定义 scene ↔ graph v0.2 的接口签名；adapter 实现归 L3。 */
import type { BoardSceneData } from "../types.js";
export const GRAPH_VERSION = "0.2" as const;
export interface GraphNodeV02 { id: string; kind: string; frame: { x: number; y: number; w: number; h: number }; parent?: string | null; [key: string]: unknown }
export interface GraphEdgeV02 { id: string; from: string; to: string; [key: string]: unknown }
export interface BoardGraphV02 { covenant: typeof GRAPH_VERSION; nodes: GraphNodeV02[]; edges: GraphEdgeV02[]; [key: string]: unknown }
export interface SceneAdapter {
  toGraph(scene: BoardSceneData): BoardGraphV02;
  fromGraph(graph: BoardGraphV02): BoardSceneData;
}
export interface SceneIO {
  snapshot(scene: BoardSceneData): string;
  restore(text: string): BoardSceneData;
}
export function assertGraphVersion(graph: { covenant?: string }): asserts graph is BoardGraphV02 {
  if (graph.covenant !== GRAPH_VERSION) throw new Error(`expected graph v${GRAPH_VERSION}, got ${String(graph.covenant)}`);
}
export function emptyGraph(): BoardGraphV02 { return { covenant: GRAPH_VERSION, nodes: [], edges: [] }; }
