/**
 * 剖面模型类型（Tier-1）。权威定义见 docs/design/profiles-catalog-v0.md。
 * 从 921 行 index.ts 拆分而来（AGENTS L12 / E1 教训）。
 */
import type { CovenantDoc, ElementDef, RelationDef } from "@covenant/core";

export interface RelationRule {
  from: string[];
  to: string[];
}

export interface ProfileRuleCtx {
  doc: CovenantDoc;
  elements: ElementDef[];
  relations: RelationDef[];
}

export interface ProfileRuleFinding {
  code: string;
  severity: "error" | "warning";
  message: string;
  elementId?: string;
  fixHint?: string;
}

export type ProfileRule = (ctx: ProfileRuleCtx) => ProfileRuleFinding[];

export interface ProfileDef {
  /** 剖面引用，形如 c4-container@1 */
  ref: string;
  /** 允许的元素 kind */
  elements: string[];
  /** 允许的关系 kind 及其关系矩阵 */
  relations: Record<string, RelationRule>;
  /** 各元素 kind 的必填属性（可位于顶层字段或 props 中） */
  requiredProps: Record<string, string[]>;
  /** 属性枚举约束：kind -> prop -> 允许值 */
  propEnums: Record<string, Record<string, string[]>>;
  /** 剖面专有的可判定规则（catalog 里的"内置规则"） */
  rules?: ProfileRule[];
}
