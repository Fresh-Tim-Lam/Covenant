# adapter/ — graph v0.2 ↔ BoardScene 适配

## F 职责
把 L2 `GraphDoc` 转成 L1 `BoardSceneData`（`fromDoc`），并反向用场景 + base 文档重建 `GraphDoc`（`toDoc`）。这是 L3 内**唯一**允许同时接触 L1/L2 的模块（架构 §4）。

## R 关系
- 依赖：`packages/core/src/graph`（model/parse/serialize 的类型与纯函数）、`packages/board-engine/src/types.ts`（**type-only**）。
- 被依赖：`src/bus.ts`（场景 ↔ 文档出口）、`src/writeback/writer.ts`（写回前序列化）。
- 禁止：import `packages/web` / `packages/render` / DOM；运行时不 import board-engine（只 type）。

## A 动作
`fromDoc(doc)` 输出场景（graph 载荷放入 `BoardNode.graph`，几何/文本/父容器映射到普通字段）；`toDoc(scene, baseDoc)` 按载荷重建 nodes/edges/containers/labels，无载荷的原生节点按 `BoardNode.type` 兜底。

## S 约束
- 往返保真：`toDoc(fromDoc(doc), doc)` 对已有文档应保持数组顺序与未知字段（有 contract 测试）。
- 容器 `at` 缺失时不得因派生 bbox 而写入 `at`；label 附着位置（anchor/offset）由载荷保留。
- 不在此文件做校验/序列化；错误由调用方（bus/writer）转成 `E_*`。
