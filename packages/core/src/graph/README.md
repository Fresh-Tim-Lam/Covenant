# packages/core/src/graph — graph v0.2 数据层（L2）

## 职责
graph v0.2 文档（`covenant: "0.2"`）的**纯数据类型 + 解析/序列化 + fast 校验 + v0.1→v0.2 迁移 PoC**。
不含 DOM/IO/布局/路由/渲染（派生值不落盘）；不 import engine/render/layout/profile/validate。

## 依赖
- 上游：`@covenant/core`（`Finding`/`Link`/`Evidence` 等基础类型）、`js-yaml`（已有 core 依赖，CORE_SCHEMA）。
- 下游（P2 接线，本目录不改 package.json）：`@covenant/core/graph` subpath、`packages/command`（写回）、CLI/MCP、web。
- 依据：docs/design/graph-v0.2-spec.md、docs/design/porting-architecture-v1.md（L2 纯数据 / I2）。

## 公共接口（目录 barrel：index.ts）
- `model.ts` / `model-common.ts` / `model-containers.ts`：`GraphDoc`、`NodeDef`、`EdgeDef`、`ContainerDef`、`LabelDef`、`CanvasDef`、`ViewDef`、`Endpoint` 等类型。
- `parse.ts`：`parseGraph(text, file?) → {doc?, findings}`（L0：CORE_SCHEMA + 禁锚点；v0.2 禁注释 `graph/comment-not-allowed`）。
- `serialize.ts`：`serializeGraph(doc) → string`（确定性：键排序 + 固定格式；parse→serialize→parse 稳定）。
- `validate-fast.ts`：`validateGraphFast(doc, opts?) → Finding[]`（L1 字段/枚举/pattern + L2 引用/唯一/环/`u` 1e-6/自由端点 warning；不跑 profile 全量 L3）。
- `migrate/`：`migrateV01(text, {file?}) → {doc?, report, findings}`；报告 `{applied, skipped, comments, conflicts, warnings, remaps, lossless}`。

## 设计取舍
- 一文件一职责：model 三件套按"公共原语 / 容器 preset / 文档主体"分文件，均 ≤300 行（AGENTS L12）。
- 迁移的几何：L2 不能 import layout 包，故按 `views[].layout.pins`（旧布局产物）取坐标；无 pins 时用**确定性网格回退**并记 `warnings`，多视图差异写 `geometryOverrides` + `conflicts`。
- 注释：js-yaml 不保留注释（C1 已裁决不引入 `yaml@2`）；v0.2 新文档含注释报 `graph/comment-not-allowed`，迁移把注释归档进 `report.comments[]`。
- 校验为"fast"子集：不做 profile 词表/关系矩阵（上层 L3）；table/sequence/tree 只做字段结构与基本不变量（完整 T1–T8 留 P2）。

## 约束
- 纯数据/纯函数：无 `node:fs`、无 DOM、无时间/随机；同输入同输出。
- 派生值（points/junction/crossing/children/行列数）不写入文档。
- 不修改本目录之外的文件（package.json subpath 导出与 CLI 接线由 Lead 统一做）。
