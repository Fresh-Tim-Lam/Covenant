/**
 * 部署图：节点、制品落位、节点间链路。
 * 权威定义见 docs/design/profiles-catalog-v0.md §9。
 */
import type { ProfileDef, ProfileRuleFinding } from "./types";

export const DEPLOYMENT: ProfileDef = {
  ref: "deployment@1",
  elements: ["node", "artifact", "datastore", "external-system"],
  relations: {
    communicates: { from: ["node"], to: ["node"] },
    calls: { from: ["artifact"], to: ["artifact"] },
  },
  requiredProps: {
    node: ["env"],
    artifact: ["parent", "tech"],
    datastore: ["parent", "storage_kind"],
  },
  propEnums: { node: { env: ["dev", "stage", "prod"] } },
  rules: [
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const nodes = new Map(
        ctx.elements.filter((e) => e.kind === "node").map((e) => [e.id, e]),
      );
      for (const el of ctx.elements) {
        if (el.kind !== "artifact" && el.kind !== "datastore") continue;
        const parent = (el.parent ?? el.props?.parent) as string | undefined;
        if (parent && !nodes.has(parent)) {
          out.push({
            code: "deploy/parent",
            severity: "error",
            message: `${el.id} 的 parent "${parent}" 不是本图的 node`,
            elementId: el.id,
            fixHint: "把 parent 指向 node 的 id",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const envOf = new Map<string, string>();
      for (const el of ctx.elements) {
        if (el.kind !== "node") continue;
        envOf.set(el.id, String(el.props?.env ?? ""));
      }
      const parentOf = new Map<string, string>();
      for (const el of ctx.elements) {
        const p = (el.parent ?? el.props?.parent) as string | undefined;
        if (p) parentOf.set(el.id, p);
      }
      for (const r of ctx.relations) {
        if (r.kind !== "calls") continue;
        const from = parentOf.get(r.from.split(":")[0] ?? r.from);
        const to = parentOf.get(r.to.split(":")[0] ?? r.to);
        if (!from || !to) continue;
        const a = envOf.get(from);
        const b = envOf.get(to);
        if (a && b && a !== b) {
          out.push({
            code: "deploy/cross-env",
            severity: "warning",
            message: `${r.id} 跨环境直连（${a} → ${b}），通常应经过网关`,
            elementId: r.id,
            fixHint: "改为经网关/反向代理，或标注为受控链路",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const hasChild = new Set<string>();
      for (const el of ctx.elements) {
        const p = (el.parent ?? el.props?.parent) as string | undefined;
        if (p) hasChild.add(p);
      }
      for (const el of ctx.elements) {
        if (el.kind === "node" && !hasChild.has(el.id)) {
          out.push({
            code: "deploy/empty-node",
            severity: "warning",
            message: `${el.id} 节点下没有 artifact/datastore`,
            elementId: el.id,
            fixHint: "补制品落位，或删除空节点",
          });
        }
      }
      return out;
    },
  ],
};
