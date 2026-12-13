# P0 版本计划：移植引擎与格式重构（v0.2）

> **状态**：已批准（2026-12-13，甲方确认设计后开工）。
> **完整规划**：`todo/plan.md` §「P0：移植引擎与格式重构（v0.2）」（L219 起，含旧计划审计）。
> **依据**：`docs/guides/porting-plan-v1.md`（已生效，Q1-Q13 全裁决）、`docs/design/porting-architecture-v1.md`（G2 批准）、`docs/design/graph-v0.2-spec.md`（G2 批准）。本文件只作版本级任务的 plan_ref 与执行索引，不重复完整规划。

## 范围与顺序（本版本）

| 子任务 | 内容 | owner | 写域 | 依赖 |
|---|---|---|---|---|
| P0-5 | I3 写盘基线 `i3-write-baseline.json` + 写盘扫描脚本（C2，先于 P0-1） | tools-owner | `packages/command`, `scripts` | 无（首件） |
| P0-1 | graph v0.2 数据层骨架：model/parse/serialize/migrate PoC/validate-fast + 校验错误码 + 迁移报告 comments[] | core-owner | `packages/core/src/graph` | P0-5 后并行 |
| P0-2 | 引擎包骨架：10 基础模块 TS 移植（canvas/geometry/render-core/selection/undo 等，按设计 L1 清单）+ complex 4 骨架 stub | diagram-owner | `packages/board-engine` | P0-5 后并行 |
| P0-3 | 命令层 + 自动写回原型：command bus、内存 undo、sidecar、原子写（backup→tmp/fsync→rename→audit）、备份 20、冲突稿、故障注入最小集（C3） | tools-owner | `packages/command` | P0-1 |
| P0-4 | 纵切 demo：旧图 → 迁移 → 画板操作 → 写回新格式 → 再打开（明示"编辑需本地 sidecar、查看/导出态零请求" C4） | diagram-owner + Lead | `packages/board-engine`, `packages/web`, `packages/command` | P0-1/P0-2/P0-3 |

粗估 16–20.5 人日，3 线并行墙钟约 8–10 天。

## 验收门（每任务）

- G0 范围锁定 → G1 设计（已由 v1/架构/graph spec 覆盖）→ G2 复审（已批准）→ **G3 实现** → G4 自检（门禁）→ **G5 独立复验（scenario-tester，真实浏览器/Node 双判据，禁自证）** → G6 甲方/Lead 抽检 → G7 收口（提交、记录、缺口表更新）。
- 通用门禁：`pnpm index --write` → `pnpm typecheck` → `pnpm test`（基线 767）→ `pnpm verify`。
- 分层不变量：I1（L1 不 import 语义层）、I2（L2 纯数据）、I3（文档写盘唯一走 L3）、I4（原子写四同事务）、I5（旧 render/html 冻结至 P4）。

## P0 前置条件（C1–C5）

| # | 条件 | 落法 |
|---|---|---|
| C1 | 注释处置 | 甲方裁决：图文件不支持注释；**不加 `yaml@2`**（继续 js-yaml）；迁移清理注释并归档 `migrate --report comments[]`；新文档含注释报 `graph/comment-not-allowed` |
| C2 | I3 写盘基线 | P0-5 首件：`i3-write-baseline.json` + 扫描脚本，后续 PR 只减不增 |
| C3 | 故障注入最小集 | P0-3 写回原型跑 backup/tmp/rename/audit/断电五类最小注入并出证据 |
| C4 | demo 口径 | P0-4 明示"编辑需本地 sidecar；查看/导出态单文件零外部请求" |
| C5 | 迁移 fixture | P2 迁移验收用 ≥2 个真实多视图文档 fixture |

## 版本出口

- 纵切 demo 可演示：旧 `.cvn.yaml` → 迁移到 v0.2 → 画板操作 → 自动写回 v0.2 → 重新打开一致。
- I1–I5 检查脚本可跑且通过；C1–C5 全部落证据。
- 旧 viewer 仍冻结；`dist/covenant.html` 与 golden 不回归。

## 关联记录

- 甲方裁决：`todo/decisions.md` D-064（Q1-Q13）、D-065（C1-C5 + 注释处置）。
- 待定：`todo/open-questions.md` Q17（注释清理方式）、Q18（Q9 写入冻结时点=甲方已裁 P2 验收当周）、Q19（patch 兼容范围）。
- 缺口跟踪：`docs/guides/supervision-gap-register.md`（新缺口按 G13+ 开号）。
