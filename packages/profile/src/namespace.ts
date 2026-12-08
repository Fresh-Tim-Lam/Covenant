/**
 * namespace loader（B 批起步）barrel。
 *
 * 对外入口保持本模块：`parseNamespace` / `mergeNamespaces` / `lookupKind` / `resolveAlias`
 * 与全部声明类型；实现按职责分文件（types / parse / merge），以满足文件粒度 ≤300 行。
 * 格式权威：schema/namespace.schema.json；身份/解析规则：docs/audits/declaration/namespace-identity.md。
 * 兼容：无 namespace 文件时调用方不调用本模块 → 行为=现状（内置 ProfileDef）。
 */
export * from "./namespace-types";
export * from "./namespace-parse";
export * from "./namespace-merge";
