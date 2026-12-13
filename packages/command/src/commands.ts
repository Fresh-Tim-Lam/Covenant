/**
 * 命令工厂（P0 原型单文件；P1 按架构 §4 拆 commands/ 子目录）。
 *
 * 每个命令只改 BoardSceneData（L1 纯数据），不碰文档/序列化；`invert()` 用于 undo。
 * 约定：apply 不得修改入参 scene；命令一次性使用（apply 捕获撤销快照）。
 */
import type { BoardNode, BoardSceneData } from "../../board-engine/src/types.js";
import type { Command, CommandContext } from "./types.js";

let seq = 0;
const nextId = (kind: string): string => `cmd-${kind}-${(seq += 1)}`;

const cloneScene = (scene: BoardSceneData): BoardSceneData => ({
  ...scene,
  whiteboard: scene.whiteboard ? { ...scene.whiteboard } : undefined,
  nodes: structuredClone(scene.nodes),
});

const indexOf = (nodes: BoardNode[], id: string): number => nodes.findIndex((n) => n.id === id);

/** 自身 + 所有后代 id（parent_id 链；depth 防御用 visited） */
export function descendantsOf(nodes: BoardNode[], ids: readonly string[]): Set<string> {
  const doomed = new Set(ids);
  let grew = true;
  while (grew) {
    grew = false;
    for (const node of nodes) {
      if (node.parent_id && doomed.has(node.parent_id) && !doomed.has(node.id)) {
        doomed.add(node.id);
        grew = true;
      }
    }
  }
  return doomed;
}

/** 连接线是否引用被删节点（BoardNode connector 或 graph edge 载荷） */
function connectorTouches(node: BoardNode, ids: Set<string>): boolean {
  if (node.type !== "connector") return false;
  const attached = [node.connector?.start, node.connector?.end]
    .map((end) => end?.attached_object?.id)
    .filter((id): id is string => typeof id === "string");
  if (attached.some((id) => ids.has(id))) return true;
  const edge = (node as { graph?: { kind?: string; edge?: { from?: { id?: string }; to?: { id?: string } } } }).graph;
  if (edge?.kind === "edge" && edge.edge) {
    return [edge.edge.from?.id, edge.edge.to?.id].some((id) => typeof id === "string" && ids.has(id));
  }
  return false;
}

function make(kind: string, ctx: CommandContext, summary: string, apply: Command["apply"], invert: () => Command): Command {
  return { id: nextId(kind), kind, docId: ctx.docId, baseRev: ctx.baseRev, actor: ctx.actor, summary, apply, invert };
}

/** add：追加节点（重复 id 由总线/调用方保证；这里保持简单） */
export function addCommand(node: BoardNode, ctx: CommandContext): Command {
  let snapshot: BoardNode | undefined;
  return make("add", ctx, `add ${node.id}`, (scene) => {
    const next = cloneScene(scene);
    snapshot = structuredClone(node);
    next.nodes.push(snapshot);
    return next;
  }, () => removeCommand(node.id, ctx));
}

/** update：浅合并字段；值 undefined 表示删除该字段（invert 依赖该语义） */
export function updateCommand(id: string, patch: Partial<BoardNode>, ctx: CommandContext): Command {
  let previous: Partial<BoardNode> | undefined;
  return make("update", ctx, `update ${id}`, (scene) => {
    const next = cloneScene(scene);
    const target = next.nodes.find((n) => n.id === id);
    if (!target) return next;
    previous = {};
    for (const key of Object.keys(patch) as (keyof BoardNode)[]) {
      (previous as Record<string, unknown>)[key as string] = (target as Record<string, unknown>)[key as string];
      const value = patch[key];
      if (value === undefined) delete (target as Record<string, unknown>)[key as string];
      else (target as Record<string, unknown>)[key as string] = value;
    }
    return next;
  }, () => updateCommand(id, previous ?? {}, ctx));
}

/** remove：删除节点 + 后代 + 引用它的连接线；可撤销（按原位置回填） */
export function removeCommand(id: string, ctx: CommandContext): Command {
  let removed: { index: number; node: BoardNode }[] = [];
  return make("remove", ctx, `remove ${id}`, (scene) => {
    const next = cloneScene(scene);
    const doomed = descendantsOf(next.nodes, [id]);
    removed = [];
    next.nodes = next.nodes.filter((node, index) => {
      const drop = doomed.has(node.id) || connectorTouches(node, doomed);
      if (drop) removed.push({ index, node: structuredClone(node) });
      return !drop;
    });
    return next;
  }, () => restoreNodes(removed, ctx, `undo remove ${id}`));
}

/** move：平移节点及其后代（几何更新）；undo 捕获原位置 */
export function moveCommand(id: string, delta: { dx: number; dy: number }, ctx: CommandContext): Command {
  let before: Record<string, { x: number; y: number }> = {};
  return make("move", ctx, `move ${id}`, (scene) => {
    const next = cloneScene(scene);
    const moving = descendantsOf(next.nodes, [id]);
    before = {};
    for (const node of next.nodes) {
      if (!moving.has(node.id)) continue;
      before[node.id] = { x: node.x, y: node.y };
      node.x += delta.dx;
      node.y += delta.dy;
    }
    return next;
  }, () => positionsCommand(before, ctx, `undo move ${id}`));
}

/** 内部：按 id 设置坐标（invert 再捕获当前值） */
function positionsCommand(
  positions: Record<string, { x: number; y: number }>,
  ctx: CommandContext,
  summary: string,
): Command {
  let before: Record<string, { x: number; y: number }> = {};
  return make("position", ctx, summary, (scene) => {
    const next = cloneScene(scene);
    before = {};
    for (const node of next.nodes) {
      const at = positions[node.id];
      if (!at) continue;
      before[node.id] = { x: node.x, y: node.y };
      node.x = at.x;
      node.y = at.y;
    }
    return next;
  }, () => positionsCommand(before, ctx, `undo ${summary}`));
}

/** 内部：按原索引回填被删节点 */
function restoreNodes(
  entries: { index: number; node: BoardNode }[],
  ctx: CommandContext,
  summary: string,
): Command {
  let restored: { index: number; node: BoardNode }[] = [];
  return make("restore", ctx, summary, (scene) => {
    const next = cloneScene(scene);
    const ids = new Set(entries.map((e) => e.node.id));
    next.nodes = next.nodes.filter((n) => !ids.has(n.id));
    restored = [];
    const ordered = [...entries].sort((a, b) => a.index - b.index);
    for (const entry of ordered) {
      const at = Math.min(Math.max(entry.index, 0), next.nodes.length);
      const node = structuredClone(entry.node);
      next.nodes.splice(at, 0, node);
      restored.push({ index: at, node });
    }
    return next;
  }, () => removeCommand(entries[0]?.node.id ?? "", ctx));
}

/** 连接：新增 connector 节点（graph 载荷边：node→node） */
export function connectCommand(
  input: { id: string; from: string; to: string; kind?: string; summary?: string },
  ctx: CommandContext,
): Command {
  const center = (node: BoardNode): { x: number; y: number } => ({
    x: node.x + node.width / 2,
    y: node.y + node.height / 2,
  });
  let connector: BoardNode | undefined;
  return make("connect", ctx, `connect ${input.from} -> ${input.to}`, (scene) => {
    const next = cloneScene(scene);
    const from = next.nodes.find((n) => n.id === input.from);
    const to = next.nodes.find((n) => n.id === input.to);
    const start = from ? center(from) : { x: 0, y: 0 };
    const end = to ? center(to) : { x: 0, y: 0 };
    connector = {
      id: input.id,
      type: "connector",
      x: start.x,
      y: start.y,
      width: Math.max(1, Math.abs(end.x - start.x)),
      height: Math.max(1, Math.abs(end.y - start.y)),
      connector: {
        start: { attached_object: from ? { id: from.id } : null, position: start },
        end: { attached_object: to ? { id: to.id } : null, position: end },
      },
      graph: {
        kind: "edge",
        edge: {
          id: input.id,
          kind: input.kind ?? "connector",
          from: { kind: "node", id: input.from },
          to: { kind: "node", id: input.to },
          semantic: { summary: input.summary ?? "" },
        },
      },
    };
    next.nodes.push(connector);
    return next;
  }, () => removeCommand(input.id, ctx));
}

/** 断开：删除连接线节点（可撤销） */
export function disconnectCommand(id: string, ctx: CommandContext): Command {
  let removed: { index: number; node: BoardNode } | undefined;
  return make("disconnect", ctx, `disconnect ${id}`, (scene) => {
    const next = cloneScene(scene);
    const index = indexOf(next.nodes, id);
    if (index >= 0) {
      removed = { index, node: structuredClone(next.nodes[index]!) };
      next.nodes.splice(index, 1);
    }
    return next;
  }, () => restoreNodes(removed ? [removed] : [], ctx, `undo disconnect ${id}`));
}

/** 标签：新增独立标签节点（text_shape + graph label 载荷；附着标签由调用方给坐标） */
export function addLabelCommand(
  input: { id: string; text: string; x: number; y: number; attach?: { kind: string; id: string } | null },
  ctx: CommandContext,
): Command {
  const node: BoardNode = {
    id: input.id,
    type: "text_shape",
    x: input.x,
    y: input.y,
    width: Math.max(1, input.text.length * 8),
    height: 20,
    text: { text: input.text },
    graph: {
      kind: "label",
      label: { id: input.id, text: input.text, attach: (input.attach ?? null) as never, x: input.x, y: input.y },
    },
  };
  return addCommand(node, ctx);
}
