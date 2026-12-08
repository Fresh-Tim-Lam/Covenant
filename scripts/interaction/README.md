# scripts/interaction — 交互剧本（L5.5）与快照回放（P1-10）

> **语义契约（L12）**：本文件夹是"真实浏览器交互验证"的唯一执行单元；剧本是输入，报告是当时证据，快照是跨版本回归基线。

## F（职责）

- `run.mjs`：交互剧本运行器。驱动本机 Edge（headless），逐步执行动作/断言并截图，产出 `report.json`。
- `snapshot.mjs`：快照纯函数库（`createSnapshot` / `loadSnapshot` / `compareSnapshot` / `listSnapshots`）+ CLI（`list` / `compare`）。
- `snapshot.test.mjs`：`snapshot.mjs` 的 `node:test` 单测（不启动浏览器）。
- `feature*.json`：具体剧本（输入）。

## R（关系）

- 上游：`docs/design/snapshot-replay-design.md`、`docs/audits/interaction/contract.md`（契约）。
- 下游产物：`docs/audits/interaction/<剧本名>/`（报告+截图）、`docs/audits/snapshots/<name>/`（快照）。
- 依赖：`playwright-core` + 本机 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`；只读 `dist/`（**不构建 dist**）。

## A（命令）

```bash
# L5.5：跑剧本（真实浏览器，逐步截图）
node scripts/interaction/run.mjs scripts/interaction/feature11-legend.json

# 沉淀快照（剧本必须全绿；同名快照不可变）
node scripts/interaction/run.mjs scripts/interaction/feature11-legend.json --snapshot f11

# 回放比对（0 identical / 1 changed / 2 broken）
node scripts/interaction/run.mjs scripts/interaction/feature11-legend.json --replay f11

# 人工审差异后接受为基线
node scripts/interaction/run.mjs scripts/interaction/feature11-legend.json --replay f11 --accept

# 快照管理
node scripts/interaction/snapshot.mjs list
node scripts/interaction/snapshot.mjs compare f11
```

## S（约束）

- jsdom ≠ 浏览器：交互/视觉改动必须 L5.5 绿 + L6 用户点检（Agent 不得替代）。
- 快照默认不可变；`--accept` 必须人工先看 diffs，禁止 CI 自动接受。
- 快照目录、比对判据、`--accept` 规则详见 [contract.md](../../docs/audits/interaction/contract.md)「2. 快照与回放」。
