# @covenant/board-engine（L1 交互引擎）

L1 纯 TS 交互引擎：承接 board-reference 的 10 个基础模块与 4 个复杂容器骨架；`BoardScene` 是 L1 名义类型，不 alias graph v0.2。

## 职责

- 提供画板引擎核心：BoardScene 存储（增删改查、worldOf 父链相对坐标、事务/快照）、几何原语与正交路由、SVG 渲染核心、唯一预览入口、连线工具状态机（idle/armed/pending/hand）、选择/框选/移动/缩放、undo 栈、视口控制。
- 提供 table/sequence/mindmap/payload 四个复杂容器的**类型与骨架**（行为在 P3 实现）。
- 只定义 BoardScene ↔ graph v0.2 的接口签名（`io`）；实际适配器在 L3 `packages/command/src/adapter`。

## 依赖

- 仅依赖自身与 L0（DOM/SVG 类型由调用方注入）。
- **不** import `@covenant/{core,graph,profile,validate,patch,command,web,cli,mcp}`（I1 不变量）。
- 不依赖 Node API、`fs`、`localStorage`；不访问全局 `document`（渲染接收注入的 `SVGSVGElement`）。

## 公共接口

- `createScene`：BoardScene store（add/update/remove/worldOf/children/transaction/snapshot）。
- `createViewport`：pan/zoomAt/toWorld/toScreen/fit。
- `createSelection` / `createUndoStack`：选择与撤销栈。
- `createConnectorTool`：连线状态机 + `resolveAnchor` / `pickSnap` / `commit` / `cancel`。
- `createPreview`：唯一预览入口 `mark(kind,targetId)`，统一 `data-kind` / `data-target-id`。
- `createRenderer`：显式图层（sections/fragments/branches/connectors/nodes/overlay）。
- `buildPath` / `anchorPoint` / `polylineLength` / `polylinePointAt`：几何与路由。
- `createEngine`：组装视口/选择/渲染/连线/撤销并暴露 draw/destroy。
- `normalizeImage` / `normalizeSvg` / `tableStub` / `sequenceStub` / `mindmapStub`：复杂容器骨架。

## 设计取舍

- **名义类型而非 alias**：BoardScene 与 GraphDoc 分离（R1），避免 L1 反向依赖 L2 语义层；适配器放 L3。
- **注入式 DOM**：引擎不持有全局 `document`，便于 Node 测试与未来多实例。
- **布局是唯一坐标写入路径**（复杂容器）：mindmap 等结构由布局投影决定，拖动改父/改序而非自由坐标。
- **预览唯一入口**：`.snap-mark/.snap-halo` 只由 `preview.mark` 产生，armed/pending/hand 三路径复用，防"看起来统一其实没统一"复发。
- **复杂容器骨架先于行为**：P0 只留类型/stub，P3 按设计实现。

## 约束

- 无全局单例/IIFE；ES module 子路径导出（tree-shake 友好）。
- 不写盘、不持久化；序列化只在 L2（`packages/core/src/graph`）。
- 引擎不 import 任何 Covenant 语义/上层包（I1）；不 import L3（I2 反向）。
- 复杂容器行为 P3 实现，本层只有骨架，不得在 L1 写业务语义。

## 目录

- `src/types.ts` / `events.ts` / `engine.ts` / `index.ts`
- `src/scene`：BoardScene store / normalize / worldOf / parent 链
- `src/geometry`：几何与正交路由
- `src/interaction`：视口、选择、undo
- `src/render`：SVG 渲染核心与唯一预览入口
- `src/connector`：连线工具状态机
- `src/complex`：四个复杂容器类型 stub
- `src/io`：graph v0.2 接口签名
- `tests`：vitest 纯函数/DOM 测试
