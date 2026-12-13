# @covenant/command

## 职责
L3 命令与写回层（v0.2 P0-3 原型）：内存命令总线（undo/redo/批量事务）、graph v0.2 ↔ BoardScene 适配、自动写回（400ms 去抖 + 锁 + rev CAS + 原子写 + 备份 + 审计 + 冲突稿 + 崩溃恢复）。
边界：**唯一 `.cvn.yaml` 文档写盘口**（I3）；不实现渲染/布局/校验规则；不碰旧 `packages/patch`（agent patch 路径后续 `patch-gate/` 复用）。

## 依赖
- 内部：`@covenant/core`（graph v0.2 model / parseGraph / serializeGraph / Finding）；类型侧 `packages/board-engine/src/types.ts`（L1 `BoardScene`/`BoardNode`，**type-only**，运行时零依赖）。
- 被依赖：`packages/web`（画布写回，P0-4）、CLI/MCP（agent 写回，后续）。
- 分层：L3 可 import L2 与 L1 类型；L1/L2 不得反向 import 本包。

## 公共接口
- `CommandBus`（`src/bus.ts`）：`dispatch(command)`、`batch(commands)`、`undo()`、`redo()`、`toDoc()`、`scene`/`rev`/`canUndo`/`canRedo`。
- 命令工厂（`src/commands.ts`）：`addCommand`、`updateCommand`、`removeCommand`、`moveCommand`、`connectCommand`、`disconnectCommand`、`addLabelCommand`；每个 `Command` 带 `apply(scene)`、`invert()`。
- 适配（`src/adapter/graph-scene.ts`）：`fromDoc(graphDoc) → BoardSceneData`、`toDoc(scene, baseDoc) → GraphDoc`（往返保序、未知字段经 `graph` 载荷保真）。
- 写回（`src/writeback/writer.ts`）：`AutoSaver`（`open`/`submit`/`flush`/`retryNow`/`dispose`、`state`、`onState`/`onError`/`onConflict` 回调）；`recover`（`src/writeback/recover.ts`）启动恢复。
- 类型/状态：`src/types.ts`（`Actor`、`AutoSaveState`、`E_*` 错误码、`Command`、`WriteReceipt`）。

## 设计取舍
- **撤销/重做只在内存**（Q5）：总线保存场景快照 + 命令 `invert()`；不持久化 undo 历史。
- **写回事务顺序**（R2）：backup → tmp+fsync → rename（提交点）→ audit；audit 失败不回滚已提交文件，进重试队列并可见，启动补写审计。
- **故障注入可测**：所有 IO 经 `FsPort`（`src/writeback/fs.ts`），单测替换方法即可模拟 backup/tmp/rename/audit 失败与进程中断残留。
- **冲突不自动 merge**（Q10）：rev 或外部 sha 不匹配 → 写 `.conflict.<ts>.cvn.yaml` 冲突稿 + 回调通知，原文件不动。
- **单一写盘口（I3）**：只有 `src/writeback/**` 写 `.cvn.yaml`；`adapter` 是唯一 L1↔L2 耦合点。
- `src/commands.ts` 以单文件承载 P0 原型命令族，P1 按架构 §4 拆到 `commands/` 子目录（保持 ≤300 行/文件）。

## 约束
- 任何写回失败必须状态可见（`error` / `retry-queued` / `conflict`），禁止“写成功但审计失败”静默通过。
- 写入前必须备份；rename 前原文件不得被截断；tmp 必须 fsync 后再 rename。
- 本包不得 import `packages/web`、`packages/render`、DOM；`board-engine` 只引 `type`。
- 文档写入只允许在本包 `writeback/**`；其它包新增文档写点须走 I3 基线（`scripts/check-i3-write.mjs`）。
