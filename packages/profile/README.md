# @covenant/profile

## 职责
Tier-1 词表层：11 个内置剖面（c4 家族 / dfd / er / flowchart / sequence / state / deployment / graph / mixed）的词表、关系矩阵与专有规则；元素工厂 catalog 投影；namespace.yaml（元素/图命名空间）声明 loader。

## 依赖
- 内部：`@covenant/core`（类型 + L0 YAML 解析口径）
- 被依赖：`@covenant/validate`（L3 剖面校验）、`@covenant/render`（构建期 catalog 投影）、`@covenant/cli`

## 公共接口
- 剖面：`getProfile(ref)` / `listProfiles()` / `majorOf(ref)`；11 个 `ProfileDef` 常量与类型（`ProfileDef`/`ProfileRule` 等）
- catalog（元素工厂，P0-4）：`buildCatalog(profileRef)` / `catalogForDocKinds(profileRef)` / `shapeForKind(kind, profileRef)` / `ELEMENT_SHAPES`
- namespace（B 批起步）：`parseNamespace(text)` / `mergeNamespaces(decls)` / `lookupKind(merged, kind, aliases?)` / `resolveAlias(aliases, name)`；格式权威 `schema/namespace.schema.json`，身份规则 `docs/audits/declaration/namespace-identity.md`

## 设计取舍
- 一剖面一模块化定义，规则写成纯函数，便于单测与复用；`index.ts` 只做 barrel。
- 规则只返回 finding，不修改文档；严重度/修复建议由规则给出。
- namespace loader 纯函数、无 IO：解析复用内核 `parseDocument`（CORE_SCHEMA + 禁锚点，错误码 parse/*），语义错误统一 `ns/*`；**无 namespace 文件时不被调用，行为=现状**（回退内置 ProfileDef）。
- catalog/namespace 为新增再导出，不改变既有 `ProfileDef` 契约与公开 API。

## 约束
- 新增剖面必须同时补：示例文档、黄金图（或渲染测试）、FRAS 条目。
- 不得在剖面里写文档级 I/O。
- namespace 段/错误码变更须同步 `schema/namespace.schema.json` 与 loader 测试（六段正反例）。
