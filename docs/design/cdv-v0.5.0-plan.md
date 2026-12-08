# CDV 交流底座 v0.5.0 计划（Covenant）

> **用途**：把 Chorus 需求《CDV-Covenant交流底座-需求草稿》落地为 Covenant 0.5.0 的分批实施计划与验收依据。
> **目标读者**：Lead、包 owner、验收者；Chorus 侧集成方。
> **状态**：生效中（2026-12-07）。需求来源：`D:\AAA_Project\Chorus\docs\working\CDV-Covenant交流底座-需求草稿.md`（v1）。
> **关联**：[ADR-0003](adr/0003-index-first-agent-development.md)（范式）、[format-spec-v0.md](format-spec-v0.md)（格式契约）、[CHANGELOG](../../CHANGELOG.md)。

---

## 1. 目标

在既有 `.cvn.yaml` 语义契约 + 确定性 CLI + 自包含 viewer 上，新增 **CDV（人-agent 交流底座）**：

```
人的设计意图（既有字段）  ⊕  源码/测试/evidence 实现投影  →  alignment 计算  →  viewer 并列投影  →  Chorus 任务桥接
```

**不写回**：alignment 不写入 `.cvn.yaml`，由 `covenant align` 计算、viewer 投影。
**不改**：Chorus 侧 `tool/covenant/` 保持原样，升级时整体替换。

## 2. Chorus 任务 schema 适配（落 B1 前已完成核查）

Chorus 正式 schema：`chorus/task-record/v1`（`src/tasks/task-store.ts`）：

```text
StoredTask: id / title / acceptance?: string / writeScopes: string[] / evidence: string[]
            / status: ready|in_progress|completed / revision / attempts / createdAt
            / ownerId? / claimedAt? / completedAt? / decisionRefs? / assigneeRole?
```

与需求示例 `chorus/annotation-task/v1` 的冲突与适配（**以 Chorus 为准**）：

| 需求示例字段 | Chorus 实际 | 适配结论 |
|---|---|---|
| `task_candidate.acceptance: string[]` | `acceptance?: string` | bridge 输出 `acceptance` 为**单个字符串**（多条用换行 `\n` 连接）；同时保留 `acceptance_items: string[]` 原样 |
| `ownerAgentId` | `ownerId` | bridge 输出 `ownerId`；为空时 `routing=UNROUTED_ATTENTION`、`ownerId` 省略 |
| `routing` | Chorus 无此概念 | 保留为 bridge 侧路由标记（`ROUTED` / `UNROUTED_ATTENTION`） |
| `id` | Chorus 创建时自生成 | bridge 不输出任务 `id`（只输出 annotation_id） |
| `writeScopes` | Chorus `string[]` | bridge 输出空数组（由 Chorus 创建时补） |

> 回写：需求文档 v1.1 需同步此差异（Chorus 仓库 `docs/working/` 下同名文件）。

## 3. 分批范围（B1 → B3）

### B1 契约与计算（已完成 2026-12-07）

| 内容 | 落点 |
|---|---|
| `annotation.type` 增 `conflict` | `schema/kernel.schema.json` + `packages/core/src/types.ts` |
| `annotation.target.region.quote` | schema + core types |
| alignment 计算 `covenant/alignment/v1` | 新文件 `packages/validate/src/alignment.ts` |
| `covenant align <dir> --json` | 新文件 `packages/cli/src/align.ts` |
| `covenant check --strict` 纳入 alignment | CLI check 输出扩展 |
| `covenant bridge chorus <dir> --out <file>` | 新文件 `packages/cli/src/bridge.ts` |
| CLI 行数治理 | `cmdAi` 移出至 `packages/cli/src/ai-command.ts`（index.ts 净减） |

**B1 验收**：D1（strict 含 alignment）· D2（align JSON schema）· D6（conflict）· D7（quote）· D9（bridge JSONL）· D11（CLI 兼容）· 单测。

### B2 viewer 投影（已完成 2026-12-07）

| 内容 | 对应交付 |
|---|---|
| Inspector 双区（Design Intent / Implementation Projection） | D4 |
| alignment 徽章（节点/边） | D5 |
| 层级切换（L0–L4） | D3 |
| `protocol-channel@1` duration 线型 + closeReason 隐藏 | D8（viewer 部分） |

**B2 验收**：D3/D4/D5/D8 + DOM 测试 + golden。

## 3.1 B3 启动门禁（用户指令，2026-12-08）

**B3 不得自动启动**。前置条件：

1. B2 技术交付已收下（html.ts 持平 1948、门禁与 L5.5 通过）——**已满足**（commit `436600e`）；
2. **用户本人 L6 点检通过**，并明确回复「**CDV B2 L6 OK，开 B3**」——**未满足**，B3 保持未启动。

> L6 人验不可由 Agent 代替（AGENTS.md §4 铁律）。用户确认前，不派 B3 任务、不建 profile pack、不动六层视图示例。

### B3 profiles 与示例

> **⚠️ 2026-12-08 范围修订（superseded by [namespace-model-v0.md](namespace-model-v0.md) §10）**：原"5 个预置 profile pack"改为 **命名空间引擎 + 3 个示例命名空间（c4-context@1/sequence@1/er@1）+ 六层视图示例**。B3 仍受 §3.1 用户 L6 门禁约束，未启动。

| 内容 | 对应交付 |
|---|---|
| 5 个 profile pack：`life-shell@1` / `agent-framework@1` / `protocol-channel@1` / `team-org@1` / `attention@1` | D8 |
| 六层视图示例（6 个 view 的 `.cvn.yaml`） | D10 |
| `docs/cdv-guide.md` | 文档 |
| 集成测试（golden viewer / CLI / bridge / alignment） | D12 |

**B3 验收**：D8/D10/D12 + `covenant check` 0 error + golden 零 diff。

## 4. 验收总表（D1–D12）

| 编号 | 验收 | 批次 |
|---|---|---|
| D1 | `covenant check <dir> --strict` 通过（含 alignment 输出） | B1 |
| D2 | `covenant align <dir> --json` 输出 `covenant/alignment/v1` | B1 |
| D3 | `covenant build` 的 viewer 含层级切换 | B2 |
| D4 | inspector 含 Design Intent / Implementation Projection 两区 | B2 |
| D5 | viewer 显示 alignment 徽章 | B2 |
| D6 | `annotation.type` 支持 `conflict` | B1 |
| D7 | `annotation.target.region` 支持 `quote` | B1 |
| D8 | `protocol-channel@1` 支持 `duration` / `closeReason` | B2+B3 |
| D9 | `covenant bridge chorus` 输出 `chorus/annotation-task/v1` JSONL | B1 |
| D10 | 六层视图可用 | B3 |
| D11 | 现有 CLI 命令集合保持可运行 | B1 起持续 |
| D12 | 测试含 golden viewer / CLI / bridge / alignment | B3 |

## 5. 风险与约束

| 风险 | 处理 |
|---|---|
| `cli/index.ts`（1034 行）与 `validate/index.ts`（515 行）是冻结存量，只许减不许增 | 新逻辑全部放新文件；`index.ts` 移出 `cmdAi` 换行数余量；`validate/index.ts` 不动，alignment 由 CLI 直接从子路径导入（`@covenant/validate/alignment`，需 exports 注册） |
| golden 图变化 | B1 不改渲染，golden 应零 diff；B2 徽章/双区属 viewer 运行时，静态 SVG 不变；若必须变，先人工比对再更新基准 |
| 需求示例与 Chorus schema 冲突 | 已按 §2 适配（以 Chorus 为准），回写需求文档 v1.1 |
| 版本号 | 0.5.0（用户授权） |

## 6. 完成定义

- B1/B2/B3 全部 D1–D12 绿；
- `pnpm verify` 全绿（index/adr/modules/granularity/doctor + tests）；
- `pnpm golden` 零 diff（或人工比对后更新）；
- CHANGELOG `[0.5.0]` 落盘；
- kit 打包 `dist/covenant-kit-0.5.0` 可整体替换 Chorus `tool/covenant/`。
