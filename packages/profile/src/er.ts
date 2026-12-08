/**
 * ER（数据模型）。两种记法 chen / crowfoot 由文档 notation 标注；
 * v0 统一用"边 + cardinality"表达联系（Chen 的菱形在渲染层呈现，语义仍是边）。
 * 权威定义见 docs/design/profiles-catalog-v0.md §5。
 */
import type { ProfileDef, ProfileRuleFinding } from "./types";

export const ER: ProfileDef = {
  ref: "er@1",
  elements: ["entity", "attribute"],
  relations: {
    "has-attr": { from: ["entity"], to: ["attribute"] },
    relates: { from: ["entity"], to: ["entity"] },
  },
  requiredProps: {
    entity: ["pk"],
    attribute: ["parent", "type"],
  },
  propEnums: {},
  rules: [
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const byId = new Map(ctx.elements.map((e) => [e.id, e]));
      for (const el of ctx.elements) {
        if (el.kind !== "attribute") continue;
        const pid = typeof el.props?.parent === "string" ? el.props.parent : "";
        const owner = byId.get(pid);
        if (!owner) {
          out.push({
            code: "er/attribute-parent",
            severity: "error",
            message: `${el.id} 的 parent 未指向本图元素`,
            elementId: el.id,
            fixHint: "把 parent 设为 entity 的 id",
          });
        } else if (owner.kind !== "entity") {
          out.push({
            code: "er/attribute-parent",
            severity: "error",
            message: `${el.id} 的 parent 是 ${owner.kind}，必须是 entity`,
            elementId: el.id,
            fixHint: `把 ${el.id}.parent 指向 entity，而不是 ${owner.id}`,
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const seen = new Map<string, Set<string>>();
      for (const el of ctx.elements) {
        if (el.kind !== "attribute") continue;
        const pid = String(el.props?.parent ?? "");
        if (!seen.has(pid)) seen.set(pid, new Set());
        if (seen.get(pid)!.has(el.name)) {
          out.push({
            code: "er/duplicate-attribute",
            severity: "error",
            message: `实体 ${pid} 下属性名重复：${el.name}`,
            elementId: el.id,
            fixHint: "同一 entity 下属性名必须唯一",
          });
        }
        seen.get(pid)!.add(el.name);
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      for (const r of ctx.relations) {
        if (r.kind !== "relates") continue;
        const card = r.props?.cardinality as { from?: string; to?: string } | undefined;
        if (card?.from === "N" && card?.to === "N" && r.props?.associative !== true) {
          out.push({
            code: "er/cardinality-consistency",
            severity: "warning",
            message: `${r.id} 是 N:N，建议标记 associative: true（关联实体）`,
            elementId: r.id,
            fixHint: "加 props.associative: true，或拆分为关联实体",
          });
        }
      }
      return out;
    },
  ],
};
