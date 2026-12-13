# graph/migrate — v0.1 → v0.2 迁移 PoC

## 职责
把 v0.1 `CovenantDoc`（element/relation/frame/label/views/annotations）迁移为 v0.2 `GraphDoc`，
并产出**迁移报告**（applied/skipped/comments/conflicts/warnings/remaps/lossless）。

## 依赖
- `./v01.ts`：主转换（四原子映射、ID remap `e./r./f.` → `n./ed./c.`）。
- `./geometry.ts`：逐视图坐标（pins 优先，无 pins 用确定性网格回退）与容器包围盒、selector 映射。
- `./report.ts`：报告结构（旧 id 只出现在 `remaps`/`conflicts`，不写回文档）。
- 上游：`@covenant/core` 的 v0.1 类型 + `parseDocument`；`../model` 的 v0.2 类型。

## 公共接口
- `migrateV01(text, { file? }) → { doc?, report, findings }`。
- `MigrationReport { from, to, lossless, applied[], skipped[], comments[{file,line,text}], conflicts[], warnings[], remaps{} }`。

## 设计取舍
- **不 import layout 包**（L2 铁律）：坐标只从旧 `views[].layout.pins` 取；无 pins 时用确定性网格近似，
  并在 `warnings` 记 `migrate/layout-fallback` / `layout-partial`。
- **多视图**：首视图坐标写 `node.at` / `container.at`；后续视图差异写 `views[].geometryOverrides`
  并逐条记 `conflicts`（view/id/kind/reason）。
- 注释：js-yaml 不保留，扫描原文本归档进 `comments[]`（file/line/text）。
- 不可无损项（engine/direction/spacing、视图 canvas 未知键、bezier 路由、旧 segment）进 `skipped`/`warnings`/`conflicts`。

## 约束
- 纯函数、无 IO；同输入同输出（序列化确定性依赖 `../serialize`）。
- 旧 id 只进报告（`remaps`），文档内不得残留 `e./r./f.` 引用。
