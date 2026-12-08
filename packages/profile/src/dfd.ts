/**
 * DFD（数据流图）。记法变体 demarco/gane-sarson 由文档 notation 字段标注。
 * 权威定义见 docs/design/profiles-catalog-v0.md §4。
 */
import type { ProfileDef } from "./types";

/**
 * DFD（M1 只做 check，不渲染）。记法变体 demarco/gane-sarson 由文档 notation 字段标注。
 * 注意：process → process 直连按 profiles-catalog 属"警告规则"（需分层），
 * 本 M1 版本在矩阵中放行，警告规则留待 M2 实现（已在 catalog 标注）。
 */
export const DFD: ProfileDef = {
  ref: "dfd@1",
  elements: ["external-entity", "process", "data-store"],
  relations: {
    flow: {
      from: ["external-entity", "process", "data-store"],
      to: ["external-entity", "process", "data-store"],
    },
    "bidir-flow": { from: ["process"], to: ["external-entity"] },
  },
  requiredProps: {
    process: ["number"],
    "data-store": ["storage_kind"],
  },
  propEnums: {
    "data-store": { storage_kind: ["rdbms", "kv", "object", "search", "file"] },
  },
};
