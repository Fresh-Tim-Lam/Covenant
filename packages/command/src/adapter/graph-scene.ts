/**
 * graph v0.2（L2）↔ BoardScene（L1）适配 —— 唯一跨层耦合点（架构 §4 adapter/）。
 *
 * 设计：
 *   - L1 的 BoardScene 是**扁平的 nodes 数组**（connector / container / label 都是 node）；
 *   - 适配时把原始 graph 载荷放到 BoardNode.graph = {kind, node|edge|container|label}，
 *     几何/文本/父容器等可编辑字段映射到 BoardNode 的普通字段；
 *   - 反序列化时用载荷 + BoardNode 几何/文本重建 GraphDef，未知字段原样保留（往返保真）；
 *   - 无载荷的引擎原生节点（用户新建）按 BoardNode.type 兜底合成 graph 定义。
 *
 * 本文件只 import L2 model 与 L1 类型（type-only），不碰文件系统/序列化执行。
 */
import type {
  ContainerDef,
  EdgeDef,
  Endpoint,
  GraphDoc,
  LabelDef,
  NodeDef,
  Style,
} from "../../../core/src/graph/index.js";
import type { BoardNode, BoardSceneData, NodeType } from "../../../board-engine/src/types.js";

type GraphPayload =
  | { kind: "node"; node: NodeDef }
  | { kind: "edge"; edge: EdgeDef }
  | { kind: "container"; container: ContainerDef }
  | { kind: "label"; label: LabelDef };

interface Carried {
  graph?: GraphPayload;
}

const clone = <T>(value: T): T => structuredClone(value);

const CENTER = (at: { x: number; y: number; w: number; h: number }): { x: number; y: number } => ({
  x: at.x + at.w / 2,
  y: at.y + at.h / 2,
});

const styleToBoard = (style?: Style): BoardNode["style"] =>
  style
    ? {
        ...(style.fill !== undefined ? { fill: style.fill } : {}),
        ...(style.stroke !== undefined ? { stroke: style.stroke } : {}),
        ...(style.strokeWidth !== undefined ? { strokeWidth: style.strokeWidth } : {}),
      }
    : undefined;

const styleToGraph = (style?: BoardNode["style"], fallback?: Style): Style | undefined => {
  if (!style) return fallback ? clone(fallback) : undefined;
  return {
    ...(fallback ? clone(fallback) : {}),
    ...(style.fill !== undefined ? { fill: style.fill } : {}),
    ...(style.stroke !== undefined ? { stroke: style.stroke } : {}),
    ...(style.strokeWidth !== undefined ? { strokeWidth: style.strokeWidth } : {}),
  };
};

/** graph node preset/kind → L1 结构类型（R9：kind ≠ 结构） */
export function nodeTypeOf(node: NodeDef): NodeType {
  if (node.preset === "text") return "text_shape";
  if (node.preset === "sticky") return "sticky_note";
  if (node.preset === "media") return "image";
  return "composite_shape";
}

/** L1 结构类型 → graph node preset（无载荷兜底） */
function presetOf(type: NodeType | string): NodeDef["preset"] {
  if (type === "text_shape") return "text";
  if (type === "sticky_note") return "sticky";
  if (type === "image" || type === "svg") return "media";
  return "plain";
}

const CONTAINER_TYPES: Record<string, NodeType> = {
  region: "section",
  group: "group",
  table: "table",
  lifeline: "life_line",
  fragment: "combined_fragment",
  tree: "mind_map",
};

const CONTAINER_PRESETS: Record<string, ContainerDef["preset"]> = {
  section: "region",
  group: "group",
  table: "table",
  life_line: "lifeline",
  combined_fragment: "fragment",
  mind_map: "tree",
};

const isEmptyContainerType = (type: string): boolean => type in CONTAINER_PRESETS;
function endpointPoint(endpoint: Endpoint, byNode: Map<string, NodeDef>, byContainer: Map<string, ContainerDef>): { x: number; y: number } {
  if (endpoint.kind === "free") return { x: endpoint.x, y: endpoint.y };
  if (endpoint.kind === "node") {
    const node = byNode.get(endpoint.id);
    return node ? CENTER(node.at) : { x: 0, y: 0 };
  }
  if (endpoint.kind === "container") {
    const container = byContainer.get(endpoint.id);
    if (container?.at) return CENTER({ x: container.at.x, y: container.at.y, w: container.at.w, h: container.at.h });
    return { x: 0, y: 0 };
  }
  return { x: 0, y: 0 };
}
function nodeToBoard(node: NodeDef, parentId: string | null): BoardNode {
  return {
    id: node.id,
    type: nodeTypeOf(node),
    x: node.at.x,
    y: node.at.y,
    width: Math.max(1, node.at.w),
    height: Math.max(1, node.at.h),
    z_index: node.at.z,
    parent_id: parentId,
    locked: node.at.locked,
    text: { text: node.text?.text ?? node.semantic.name },
    style: styleToBoard(node.style),
    graph: { kind: "node", node: clone(node) },
  };
}
function edgeToBoard(edge: EdgeDef, byNode: Map<string, NodeDef>, byContainer: Map<string, ContainerDef>): BoardNode {
  const start = endpointPoint(edge.from, byNode, byContainer);
  const end = endpointPoint(edge.to, byNode, byContainer);
  return {
    id: edge.id,
    type: "connector",
    x: start.x,
    y: start.y,
    width: Math.max(1, Math.abs(end.x - start.x)),
    height: Math.max(1, Math.abs(end.y - start.y)),
    connector: {
      start: { attached_object: edge.from.kind === "node" ? { id: edge.from.id } : null, position: start },
      end: { attached_object: edge.to.kind === "node" ? { id: edge.to.id } : null, position: end },
    },
    graph: { kind: "edge", edge: clone(edge) },
  };
}
function containerToBoard(container: ContainerDef, byNode: Map<string, NodeDef>, parentId: string | null): BoardNode {
  const members = (container.members ?? []).map((id) => byNode.get(id)).filter((n): n is NodeDef => Boolean(n));
  const box = container.at
    ? { x: container.at.x, y: container.at.y, w: container.at.w, h: container.at.h }
    : members.length
      ? {
          x: Math.min(...members.map((n) => n.at.x)) - 8,
          y: Math.min(...members.map((n) => n.at.y)) - 8,
          w: Math.max(...members.map((n) => n.at.x + n.at.w)) - Math.min(...members.map((n) => n.at.x)) + 16,
          h: Math.max(...members.map((n) => n.at.y + n.at.h)) - Math.min(...members.map((n) => n.at.y)) + 16,
        }
      : { x: 0, y: 0, w: 1, h: 1 };
  return {
    id: container.id,
    type: CONTAINER_TYPES[container.preset] ?? "group",
    x: box.x,
    y: box.y,
    width: Math.max(1, box.w),
    height: Math.max(1, box.h),
    parent_id: container.parent ?? parentId,
    children: [...(container.members ?? [])],
    text: { text: container.semantic?.name ?? container.id },
    style: styleToBoard(container.style),
    graph: { kind: "container", container: clone(container) },
  };
}
function labelToBoard(label: LabelDef, byNode: Map<string, NodeDef>, byContainer: Map<string, ContainerDef>): BoardNode {
  let at = { x: label.x ?? 0, y: label.y ?? 0 };
  if (label.attach) {
    const anchor = endpointPoint(
      label.attach.kind === "node" ? { kind: "node", id: label.attach.id } : { kind: "container", id: label.attach.id },
      byNode,
      byContainer,
    );
    at = { x: anchor.x, y: anchor.y };
  }
  if (label.offset) at = { x: at.x + label.offset.dx, y: at.y + label.offset.dy };
  return {
    id: label.id,
    type: "text_shape",
    x: at.x,
    y: at.y,
    width: Math.max(1, label.text.length * 8),
    height: 20,
    text: { text: label.text },
    style: styleToBoard(label.style),
    graph: { kind: "label", label: clone(label) },
  };
}

/** graph v0.2 文档 → L1 场景（不含 doc 级字段；docFromScene 需要 baseDoc 保留） */
export function fromDoc(doc: GraphDoc): BoardSceneData {
  const byNode = new Map(doc.graph.nodes.map((node) => [node.id, node]));
  const byContainer = new Map(doc.graph.containers.map((container) => [container.id, container]));
  const parentOf = new Map<string, string>();
  for (const container of doc.graph.containers) {
    for (const member of container.members ?? []) if (!parentOf.has(member)) parentOf.set(member, container.id);
  }
  const nodes: BoardNode[] = [];
  for (const node of doc.graph.nodes) nodes.push(nodeToBoard(node, parentOf.get(node.id) ?? null));
  for (const edge of doc.graph.edges) nodes.push(edgeToBoard(edge, byNode, byContainer));
  for (const container of doc.graph.containers) {
    nodes.push(containerToBoard(container, byNode, container.parent ?? parentOf.get(container.id) ?? null));
  }
  for (const label of doc.graph.labels) nodes.push(labelToBoard(label, byNode, byContainer));
  return { version: "board-engine/1", whiteboard: { id: doc.id, title: doc.meta.title }, nodes };
}

/** 场景中所有"graph 节点"的 id 集合（用于容器成员回填） */
function graphIds(scene: BoardSceneData): Set<string> {
  const ids = new Set<string>();
  for (const node of scene.nodes) {
    const payload = (node as Carried).graph;
    if (payload?.kind === "node" || payload?.kind === "container") ids.add(node.id);
  }
  return ids;
}
function nodeFromBoard(board: BoardNode, payload: NodeDef): NodeDef {
  const node = clone(payload);
  node.at = {
    ...node.at,
    x: board.x,
    y: board.y,
    w: Math.max(1, board.width),
    h: Math.max(1, board.height),
    ...(board.z_index !== undefined ? { z: board.z_index } : {}),
    ...(board.locked !== undefined ? { locked: board.locked } : {}),
  };
  const boardText = board.text?.text;
  const payloadText = payload.text?.text;
  if (boardText !== undefined && boardText !== payloadText) node.semantic = { ...node.semantic, name: boardText };
  node.style = styleToGraph(board.style, payload.style);
  return node;
}
function containerFromBoard(board: BoardNode, payload: ContainerDef, scene: BoardSceneData): ContainerDef {
  const container = clone(payload);
  container.members = (board.children ?? container.members ?? []).filter((id) => graphIds(scene).has(id));
  if (payload.at) container.at = { ...payload.at, x: board.x, y: board.y, w: Math.max(1, board.width), h: Math.max(1, board.height) };
  container.style = styleToGraph(board.style, payload.style);
  return container;
}
function fallbackNode(board: BoardNode): NodeDef {
  const preset = presetOf(board.type);
  return {
    id: board.id,
    kind: board.type,
    ...(preset !== "plain" ? { preset } : {}),
    at: { x: board.x, y: board.y, w: Math.max(1, board.width), h: Math.max(1, board.height), ...(board.z_index ? { z: board.z_index } : {}) },
    semantic: { name: board.text?.text ?? board.id },
    ...(board.style ? { style: styleToGraph(board.style) } : {}),
  };
}
function fallbackEdge(board: BoardNode): EdgeDef {
  return {
    id: board.id,
    kind: "connector",
    from: { kind: "free", x: board.x, y: board.y },
    to: { kind: "free", x: board.x + board.width, y: board.y + board.height },
    semantic: { summary: board.text?.text ?? "" },
  };
}
function fallbackContainer(board: BoardNode): ContainerDef {
  return {
    id: board.id,
    kind: board.type,
    preset: CONTAINER_PRESETS[board.type] ?? "group",
    at: { x: board.x, y: board.y, w: Math.max(1, board.width), h: Math.max(1, board.height) },
    members: [...(board.children ?? [])],
    semantic: { name: board.text?.text ?? board.id },
  };
}

/** L1 场景 → graph v0.2 文档（保留 baseDoc 的 meta/canvas/views/annotations 等 doc 级字段） */
export function toDoc(scene: BoardSceneData, baseDoc: GraphDoc): GraphDoc {
  const nodes: NodeDef[] = [];
  const edges: EdgeDef[] = [];
  const containers: ContainerDef[] = [];
  const labels: LabelDef[] = [];
  for (const board of scene.nodes) {
    const payload = (board as Carried).graph;
    if (payload?.kind === "node") nodes.push(nodeFromBoard(board, payload.node));
    else if (payload?.kind === "edge") edges.push(clone(payload.edge));
    else if (payload?.kind === "container") containers.push(containerFromBoard(board, payload.container, scene));
    else if (payload?.kind === "label") {
      const label = clone(payload.label);
      if (!label.attach) {
        label.x = board.x;
        label.y = board.y;
      }
      label.text = board.text?.text ?? label.text;
      labels.push(label);
    } else if (board.type === "connector") edges.push(fallbackEdge(board));
    else if (isEmptyContainerType(board.type)) containers.push(fallbackContainer(board));
    else nodes.push(fallbackNode(board));
  }
  return { ...baseDoc, graph: { nodes, edges, containers, labels } };
}
