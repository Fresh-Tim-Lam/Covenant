# 快照沉淀与回放（P1-10）设计 v0

> **状态**：设计稿（2026-12-09），待实现。**不改变现有行为**（只新增记录与回放工具）。
> **关联**：[namespace-spec-review.md](../audits/spec-review/namespace-spec-review.md) P1-10、[contract.md](../audits/interaction/contract.md)（L5.5 契约）、[atom-interaction-feasibility.md](../audits/interaction/atom-interaction-feasibility.md)。

## 1. 问题

- 每轮交互改动靠 **L5.5 剧本**（动作+断言）验证，但剧本只证明"当时通过"，**不沉淀结果**：同一剧本在新版本重跑时，无法知道"行为是否与上次一致"；
- 用户 L6 点检的结论只存在于对话里，**不可回放**、不可作为回归基线；
- 评审 P1-10 要求"快照沉淀 + 回放测试"。

## 2. 快照内容（一次 L5.5/人工点检的产物）

```
docs/audits/snapshots/<name>/
  snapshot.json     # 元数据：创建时间、剧本、commit、dist 哈希、文档集合哈希
  steps.json        # 动作序列（与剧本同构：action/selector/assert/expect）
  results.json      # 每步结果：pass/fail、截图路径、关键断言值
  screenshots/*.png # 逐步截图（现有剧本已产）
  summary.md        # 人读摘要：通过率、关键交互、已知差异
```

**快照三要素**：①输入（剧本/点检步骤）；②输出（结果/截图/数据哈希）；③环境（commit + dist sha256 + 浏览器版本——决定可复现性）。

## 3. 回放（replay）

```
node scripts/interaction/run.mjs --replay docs/audits/snapshots/<name>/
```

- 按 `steps.json` 重放动作；
- 每步与 `results.json` 比对：断言值、截图哈希（像素比对用 `compare_web_screenshots` 或本地像素 diff，阈值可配）；
- 输出：`identical / changed(steps) / broken`；**changed 不自动判失败**——人工审差异（可能是新功能导致），审后更新快照（`--accept`）。
- 用途：①用户点检留证；②跨版本回归（CI 可跑 `--replay` 全部快照）；③差异报告（哪个交互变了）。

## 4. 与现有 L5.5 剧本的关系

| 物 | 关系 |
|---|---|
| 剧本（`scripts/interaction/feature*.json`） | **输入**：动作+断言；可重复跑 |
| 快照（`docs/audits/snapshots/*`） | **输出证据**：结果+截图+哈希；不可变（除 `--accept`） |
| 回放 | 剧本重跑 + 与快照比对 |

**规则**：L5.5 剧本通过后，Lead 可以一键 `--snapshot <name>` 沉淀；用户 L6 同意的结果也应沉淀（用户点检 = 人工回放）。

## 5. 边界（v0 不做）

- 跨浏览器（只 Edge/Chromium 一种）；
- 视频/录屏；
- 自动接受差异（必须人工 `--accept`）；
- 快照存储配额管理（超过阈值提示清理）。

## 6. 测试策略

- 单测：snapshot 写入/读取结构；replay 比对纯函数（identical/changed/broken）；
- 集成：用现有 F11 剧本跑一次 `--snapshot` → `--replay` → identical；
- 回归：`--accept` 后再 replay → identical。

## 7. 实施顺序

1. `scripts/interaction/snapshot.mjs`（纯函数：写/读/比对，≤300 行）；
2. `run.mjs` 加 `--snapshot`/`--replay`/`--accept` 参数；
3. 测试 + 用 F11/F7 各跑一次沉淀；
4. 文档（contract.md 增加快照一节）。
