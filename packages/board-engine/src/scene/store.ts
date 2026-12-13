import { BoardScene, type BoardNode, type BoardSceneData, type Point, type SceneChange, type SceneEvent, type SceneStore, type NodeId } from "../types.js";

function normalizeScene(input: BoardSceneData): BoardSceneData {
  const seen = new Set<NodeId>();
  const nodes = input.nodes.filter((n) => {
    if (!n || typeof n.id !== "string" || seen.has(n.id)) return false;
    seen.add(n.id);
    n.x = Number.isFinite(n.x) ? n.x : 0; n.y = Number.isFinite(n.y) ? n.y : 0;
    n.width = Math.max(1, Number.isFinite(n.width) ? n.width : 1);
    n.height = Math.max(1, Number.isFinite(n.height) ? n.height : 1);
    n.z_index = Number.isFinite(n.z_index) ? n.z_index : 0;
    n.parent_id = n.parent_id ?? null;
    return true;
  });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const n of nodes) {
    if (!n.parent_id || !byId.has(n.parent_id)) { n.parent_id = null; continue; }
    const chain = new Set<NodeId>([n.id]); let cur: BoardNode | undefined = n;
    while (cur?.parent_id) {
      if (chain.has(cur.parent_id)) { n.parent_id = null; break; }
      chain.add(cur.parent_id); cur = byId.get(cur.parent_id);
      if (!cur) { n.parent_id = null; break; }
    }
  }
  return { version: "board-engine/1", whiteboard: input.whiteboard, nodes };
}

export function createScene(initial?: BoardSceneData): SceneStore {
  let data = normalizeScene(initial ?? { version: "board-engine/1", nodes: [] });
  let scene = new BoardScene(data);
  let rev = 0;
  const listeners = new Set<(ev: SceneEvent) => void>();
  let pending: SceneChange[] = [];
  let depth = 0;
  const byId = () => new Map(scene.nodes.map((n) => [n.id, n]));
  const flush = () => { if (!depth && pending.length) { const changes = pending; pending = []; const ev = { rev, changes }; listeners.forEach((fn) => fn(ev)); } };
  const commit = (changes: SceneChange[]) => { rev += 1; pending.push(...changes); if (!depth) flush(); return scene; };
  const store: SceneStore = {
    get scene() { return scene; },
    get rev() { return rev; },
    get: (id) => byId().get(id),
    all: () => scene.nodes,
    add(node) {
      if (byId().has(node.id)) throw new Error(`duplicate node id: ${node.id}`);
      scene.nodes.push(node); commit([{ kind: "add", ids: [node.id] }]); return node;
    },
    update(id, patch) {
      const n = byId().get(id); if (!n) return undefined;
      Object.assign(n, patch); commit([{ kind: "update", ids: [id] }]); return n;
    },
    remove(id) {
      const n = byId().get(id); if (!n) return false;
      const doomed = new Set<NodeId>([id]);
      let grew = true;
      while (grew) { grew = false; for (const x of scene.nodes) if (x.parent_id && doomed.has(x.parent_id) && !doomed.has(x.id)) { doomed.add(x.id); grew = true; } }
      for (let i = scene.nodes.length - 1; i >= 0; i -= 1) if (doomed.has(scene.nodes[i]!.id)) scene.nodes.splice(i, 1);
      commit([{ kind: "remove", ids: [...doomed] }]); return true;
    },
    worldOf(node) {
      let cur = typeof node === "string" ? byId().get(node) : node;
      let x = 0, y = 0; const seen = new Set<NodeId>();
      while (cur && !seen.has(cur.id)) { seen.add(cur.id); x += cur.x; y += cur.y; cur = cur.parent_id ? byId().get(cur.parent_id) : undefined; }
      return { x, y };
    },
    parentOf(id) { const n = byId().get(id); return n?.parent_id ? byId().get(n.parent_id) : undefined; },
    childrenOf(id) { return scene.nodes.filter((n) => n.parent_id === id).sort((a, b) => (a.z_index ?? 0) - (b.z_index ?? 0)); },
    descendants(id) { const out: BoardNode[] = []; const walk = (pid: NodeId) => { for (const c of store.childrenOf(pid)) { out.push(c); walk(c.id); } }; walk(id); return out; },
    subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); },
    transaction<T>(fn: () => T): T { depth += 1; try { return fn(); } finally { depth -= 1; flush(); } },
    snapshot: () => JSON.parse(JSON.stringify({ version: "board-engine/1", whiteboard: scene.whiteboard, nodes: scene.nodes })) as BoardSceneData,
    restore(next) { data = normalizeScene(next); scene = new BoardScene(data); rev += 1; pending.push({ kind: "replace", ids: scene.nodes.map((n) => n.id) }); if (!depth) flush(); },
  };
  return store;
}
export { normalizeScene };
export function worldPoint(store: SceneStore, id: NodeId): Point { const n = store.get(id); return n ? store.worldOf(n) : { x: 0, y: 0 }; }
