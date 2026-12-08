/**
 * C4 家族剖面：c4-context@1（结构概览）/ c4-container@1（容器）/ c4-component@1（组件）。
 * 权威定义见 docs/design/profiles-catalog-v0.md §3。
 */
import type { ProfileDef, ProfileRuleFinding } from "./types";
import { findCycle } from "./cycle";

export const C4_CONTAINER: ProfileDef = {
  ref: "c4-container@1",
  elements: ["person", "container", "datastore", "queue", "external-system"],
  relations: {
    calls: { from: ["person", "container"], to: ["container", "external-system"] },
    reads: { from: ["container"], to: ["datastore"] },
    writes: { from: ["container"], to: ["datastore", "queue"] },
    publishes: { from: ["container"], to: ["queue"] },
    subscribes: { from: ["container"], to: ["queue"] },
  },
  requiredProps: {
    container: ["tech"],
    datastore: ["tech", "storage_kind"],
    queue: ["tech"],
  },
  propEnums: {
    datastore: { storage_kind: ["rdbms", "kv", "object", "search", "file"] },
  },
};

/** C4 上下文图：只表达"系统是什么、外部有谁、谁用它"，不表达技术栈。 */
export const C4_CONTEXT: ProfileDef = {
  ref: "c4-context@1",
  elements: ["person", "software-system", "external-system"],
  relations: {
    uses: {
      from: ["person", "software-system", "external-system"],
      to: ["software-system", "external-system"],
    },
  },
  requiredProps: { "software-system": ["scope"] },
  propEnums: { "software-system": { scope: ["in"] } },
  rules: [
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const systems = ctx.elements.filter((e) => e.kind === "software-system");
      if (systems.length !== 1) {
        out.push({
          code: "context/system-count",
          severity: "error",
          message: `software-system 必须恰好 1 个（当前 ${systems.length}）`,
          fixHint: "上下文图只描述一个系统边界",
        });
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      for (const el of ctx.elements) {
        if (el.kind !== "external-system") continue;
        const used = ctx.relations.some(
          (r) => (r.from.split(":")[0] ?? r.from) === el.id || (r.to.split(":")[0] ?? r.to) === el.id,
        );
        if (!used) {
          out.push({
            code: "context/external-unreferenced",
            severity: "warning",
            message: `${el.id} 是外部系统，但没有任何关系`,
            elementId: el.id,
            fixHint: "补一条 uses，或删除该外部系统",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      for (const el of ctx.elements) {
        if (el.kind === "software-system" && el.tech) {
          out.push({
            code: "context/no-tech",
            severity: "warning",
            message: `${el.id} 是上下文级系统，不应标注技术栈（tech）`,
            elementId: el.id,
            fixHint: "把技术细节移到 c4-container 图",
          });
        }
      }
      return out;
    },
  ],
};

/** C4 组件图：单个容器内部的组件与接口。 */
export const C4_COMPONENT: ProfileDef = {
  ref: "c4-component@1",
  elements: ["component", "interface", "container-ref"],
  relations: {
    calls: { from: ["component"], to: ["component", "interface", "container-ref"] },
    implements: { from: ["component"], to: ["interface"] },
    "depends-on": {
      from: ["component", "interface", "container-ref"],
      to: ["component", "interface", "container-ref"],
    },
  },
  requiredProps: { component: ["parent"], "container-ref": ["ref"] },
  propEnums: {},
  rules: [
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const cycle = findCycle(
        ctx.relations
          .filter((r) => r.kind === "depends-on")
          .map((r) => ({ from: r.from.split(":")[0] ?? r.from, to: r.to.split(":")[0] ?? r.to })),
      );
      if (cycle) {
        out.push({
          code: "component/cycle",
          severity: "error",
          message: `depends-on 存在环：${cycle.join(" → ")}`,
          fixHint: "拆掉环上的弱依赖，或改用接口倒置",
        });
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const hit = new Set<string>();
      for (const r of ctx.relations) {
        hit.add(r.from.split(":")[0] ?? r.from);
        hit.add(r.to.split(":")[0] ?? r.to);
      }
      for (const el of ctx.elements) {
        if (el.kind === "component" && !hit.has(el.id)) {
          out.push({
            code: "component/orphan",
            severity: "warning",
            message: `${el.id} 组件没有任何关系`,
            elementId: el.id,
            fixHint: "补上调用/实现关系，或删除该组件",
          });
        }
      }
      return out;
    },
  ],
};
