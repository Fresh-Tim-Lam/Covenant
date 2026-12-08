/**
 * 有向环检测（c4-component 的 depends-on 与 graph 的 imports 共用）。
 * 拆到独立文件以避免 c4/graph → kernel（注册表）→ c4/graph 的循环依赖。
 */

/** 找一条有向环（返回环上节点），无环返回 null */
export function findCycle(edges: { from: string; to: string }[]): string[] | null {
  const adj = new Map<string, string[]>();
  const nodes = new Set<string>();
  for (const e of edges) {
    nodes.add(e.from);
    nodes.add(e.to);
    if (!adj.has(e.from)) adj.set(e.from, []);
    adj.get(e.from)!.push(e.to);
  }
  const color = new Map<string, 0 | 1 | 2>();
  for (const n of nodes) color.set(n, 0);
  const stack: string[] = [];

  const dfs = (u: string): string[] | null => {
    color.set(u, 1);
    stack.push(u);
    for (const v of adj.get(u) ?? []) {
      if (color.get(v) === 1) {
        const i = stack.indexOf(v);
        return stack.slice(i).concat(v);
      }
      if (color.get(v) === 0) {
        const found = dfs(v);
        if (found) return found;
      }
    }
    stack.pop();
    color.set(u, 2);
    return null;
  };
  for (const n of nodes) {
    if (color.get(n) === 0) {
      const found = dfs(n);
      if (found) return found;
    }
  }
  return null;
}
