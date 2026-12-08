/**
 * 状态机：状态、事件、非法迁移。
 * 权威定义见 docs/design/profiles-catalog-v0.md §8。
 */
import type { ProfileDef, ProfileRuleFinding } from "./types";

export const STATE: ProfileDef = {
  ref: "state@1",
  elements: ["initial", "final", "state", "choice", "composite"],
  relations: {
    transition: {
      from: ["initial", "state", "choice", "composite"],
      to: ["state", "choice", "composite", "final"],
    },
  },
  requiredProps: {},
  propEnums: {},
  rules: [
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const topInitials = ctx.elements.filter((e) => e.kind === "initial" && !e.parent);
      if (topInitials.length !== 1) {
        out.push({
          code: "state/initial-count",
          severity: "error",
          message: `顶层 initial 必须恰好 1 个（当前 ${topInitials.length}）`,
          fixHint: "保留唯一的入口状态",
        });
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const kindOf = new Map(ctx.elements.map((e) => [e.id, e.kind]));
      for (const r of ctx.relations) {
        if (r.kind !== "transition") continue;
        const from = r.from.split(":")[0] ?? r.from;
        if (kindOf.get(from) === "final") {
          out.push({
            code: "state/final-outgoing",
            severity: "error",
            message: `${r.id}：final 状态不能有出边`,
            elementId: r.id,
            fixHint: "删除该迁移，或把源状态改成 state",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const initial = ctx.elements.find((e) => e.kind === "initial" && !e.parent);
      if (!initial) return out;
      const edges = ctx.relations
        .filter((r) => r.kind === "transition")
        .map((r) => ({
          from: r.from.split(":")[0] ?? r.from,
          to: r.to.split(":")[0] ?? r.to,
        }));
      const adj = new Map<string, string[]>();
      const rev = new Map<string, string[]>();
      for (const e of edges) {
        if (!adj.has(e.from)) adj.set(e.from, []);
        adj.get(e.from)!.push(e.to);
        if (!rev.has(e.to)) rev.set(e.to, []);
        rev.get(e.to)!.push(e.from);
      }
      const walk = (start: string, graph: Map<string, string[]>): Set<string> => {
        const seen = new Set([start]);
        const queue = [start];
        while (queue.length > 0) {
          const u = queue.shift()!;
          for (const v of graph.get(u) ?? []) {
            if (!seen.has(v)) {
              seen.add(v);
              queue.push(v);
            }
          }
        }
        return seen;
      };
      const forwards = walk(initial.id, adj);
      const finals = ctx.elements.filter((e) => e.kind === "final").map((e) => e.id);
      const backward = new Set<string>();
      for (const f of finals) {
        for (const id of walk(f, rev)) backward.add(id);
      }
      for (const el of ctx.elements) {
        if (el.kind !== "state" && el.kind !== "choice" && el.kind !== "composite") continue;
        if (!forwards.has(el.id)) {
          out.push({
            code: "state/unreachable",
            severity: "warning",
            message: `${el.id} 从 initial 不可达`,
            elementId: el.id,
          });
        }
        if (!backward.has(el.id)) {
          out.push({
            code: "state/no-final-path",
            severity: "warning",
            message: `${el.id} 无法到达任何 final`,
            elementId: el.id,
            fixHint: "补一条通往 final 的迁移",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const groups = new Map<string, Set<string>>();
      for (const r of ctx.relations) {
        if (r.kind !== "transition") continue;
        const trigger = String(r.props?.trigger ?? "");
        const guard = String(r.props?.guard ?? "");
        const key = `${r.from.split(":")[0] ?? r.from}|${trigger}|${guard}`;
        if (!groups.has(key)) groups.set(key, new Set());
        groups.get(key)!.add(r.to.split(":")[0] ?? r.to);
      }
      for (const [key, targets] of groups) {
        if (targets.size > 1) {
          out.push({
            code: "state/transition-conflict",
            severity: "error",
            message: `同一 (from, trigger, guard) 有 ${targets.size} 个不同目标：${key}`,
            fixHint: "补 guard 区分，或合并为一条迁移",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const children = new Map<string, string[]>();
      for (const el of ctx.elements) {
        if (!el.parent) continue;
        if (!children.has(el.parent)) children.set(el.parent, []);
        children.get(el.parent)!.push(el.id);
      }
      const kindOf = new Map(ctx.elements.map((e) => [e.id, e.kind]));
      for (const el of ctx.elements) {
        if (el.kind !== "composite") continue;
        const kids = children.get(el.id) ?? [];
        if (kids.length === 0) continue;
        const hasInitial = kids.some((id) => kindOf.get(id) === "initial");
        if (!hasInitial) {
          out.push({
            code: "state/composite-initial",
            severity: "error",
            message: `${el.id}（composite）缺少 initial 子状态`,
            elementId: el.id,
            fixHint: "为组合状态加一个 initial 子状态",
          });
        }
      }
      return out;
    },
  ],
};
