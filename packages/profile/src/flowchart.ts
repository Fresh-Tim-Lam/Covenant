/**
 * 流程图（ISO 5807）。direction 建议 DOWN；语义是"处理步骤 + 判断分支"。
 * 权威定义见 docs/design/profiles-catalog-v0.md §6。
 */
import type { ProfileDef, ProfileRuleFinding } from "./types";

export const FLOWCHART: ProfileDef = {
  ref: "flowchart@1",
  elements: ["start", "end", "process", "decision", "io", "predefined", "subprocess"],
  relations: {
    flow: {
      from: ["start", "process", "decision", "io", "predefined", "subprocess"],
      to: ["end", "process", "decision", "io", "predefined", "subprocess"],
    },
  },
  requiredProps: {
    decision: ["question"],
    predefined: ["ref"],
    subprocess: ["ref"],
  },
  propEnums: {},
  rules: [
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const starts = ctx.elements.filter((e) => e.kind === "start");
      if (starts.length !== 1) {
        out.push({
          code: "flow/start-count",
          severity: "error",
          message: `start 必须恰好 1 个（当前 ${starts.length}）`,
          fixHint: "保留唯一的入口节点",
        });
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const endIds = new Set(ctx.elements.filter((e) => e.kind === "end").map((e) => e.id));
      for (const r of ctx.relations) {
        if (r.kind !== "flow") continue;
        const from = r.from.split(":")[0] ?? r.from;
        if (endIds.has(from)) {
          out.push({
            code: "flow/end-outgoing",
            severity: "error",
            message: `${r.id}：end 节点不能有出边`,
            elementId: r.id,
            fixHint: "删除该出边，或把源节点改成 process",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const start = ctx.elements.find((e) => e.kind === "start");
      if (!start) return out; // start 数量问题由 flow/start-count 报
      const adj = new Map<string, string[]>();
      for (const e of ctx.elements) adj.set(e.id, []);
      for (const r of ctx.relations) {
        if (r.kind !== "flow") continue;
        const u = r.from.split(":")[0] ?? r.from;
        const v = r.to.split(":")[0] ?? r.to;
        adj.get(u)?.push(v);
      }
      const seen = new Set<string>([start.id]);
      const queue = [start.id];
      while (queue.length > 0) {
        const u = queue.shift()!;
        for (const v of adj.get(u) ?? []) {
          if (!seen.has(v)) {
            seen.add(v);
            queue.push(v);
          }
        }
      }
      for (const e of ctx.elements) {
        if (!seen.has(e.id)) {
          out.push({
            code: "flow/unreachable",
            severity: "error",
            message: `${e.id} 从 start 不可达`,
            elementId: e.id,
            fixHint: "补一条从可达节点出发的 flow",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const decisions = ctx.elements.filter((e) => e.kind === "decision");
      for (const d of decisions) {
        const outs = ctx.relations.filter(
          (r) => r.kind === "flow" && (r.from.split(":")[0] ?? r.from) === d.id,
        );
        if (outs.length < 2) {
          out.push({
            code: "flow/decision-branches",
            severity: "error",
            message: `${d.id}（decision）至少需要 2 条出边（当前 ${outs.length}）`,
            elementId: d.id,
            fixHint: "补上'是/否'两条分支",
          });
        }
        for (const r of outs) {
          const label = r.props?.label;
          if (typeof label !== "string" || label.trim() === "") {
            out.push({
              code: "flow/decision-label",
              severity: "error",
              message: `${r.id}：decision 的出边必须标注分支条件（props.label）`,
              elementId: r.id,
              fixHint: "加 props: { label: 是 } / { label: 否 }",
            });
          }
        }
      }
      return out;
    },
  ],
};
