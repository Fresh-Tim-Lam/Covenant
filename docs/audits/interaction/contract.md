# 交互剧本与快照契约（L5.5 / P1-10）

> **状态**：生效中（2026-12-09，随 P1-10 落地）。**适用**：任何交互/视觉改动交付前的真实浏览器验证。
> **关联**：[AGENTS.md](../../../AGENTS.md) §4 验收阶梯（L5.5/L6）、[snapshot-replay-design.md](../../design/snapshot-replay-design.md)、[atom-interaction-feasibility.md](atom-interaction-feasibility.md)。
> **机器实现**：`scripts/interaction/run.mjs`（运行器）、`scripts/interaction/snapshot.mjs`（快照库 + CLI）、`scripts/interaction/snapshot.test.mjs`（单测）。

---

## 1. L5.5 剧本契约

剧本是**输入**：一份 JSON 描述「用真实浏览器做什么 + 断言什么」，可重复执行。

```jsonc
{
  "name": "feature11-legend",          // 必填；决定产物目录名
  "desc": "G4 图例",
  "steps": [
    { "action": "goto", "url": "file:///.../dist/covenant.html", "desc": "打开看板" },
    { "action": "assertEval", "fn": "(()=>true)()", "expect": true, "desc": "断言" },
    { "action": "screenshot", "tag": "legend", "desc": "留证截图" }
  ]
}
```

- **运行**：`node scripts/interaction/run.mjs scripts/interaction/<剧本>.json`（真实 Edge，headless；每次逐步截图）。
- **产物**：`docs/audits/interaction/<剧本名>/report.json` + `NN-<tag>.png`。
- **支持动作**：`goto` / `click` / `fill` / `press` / `waitFor` / `assertExists` / `assertCount` / `assertText` / `assertClass` / `assertEval` / `download` / `mouseClickAtSelector` / `dispatchClick` / `mouseClickAtPathMid` / `mouseClickAtSelectorEdge` / `dblclickAtSelector` / `mouseMoveToSelector` / `inspectPoint*` / `evalStore` / `screenshot` / `wheelAt` / `keyDown` / `keyUp` / `mouseDrag`（F13/IC-1 新增真实输入原语；完整清单以 `run.mjs` 的 `switch` 为准）。
- **退出码**：全部步骤通过 0；任一失败 1。
- **铁律**：jsdom 不等价浏览器；交互改动必须 L5.5 绿 + L6 用户点检（Agent 不得替代）。剧本只证明"当时通过"，要**沉淀结果**用下一节快照。

## 2. 快照与回放（P1-10）

### 2.1 目录约定（不可变）

```
docs/audits/snapshots/<name>/
  snapshot.json     # 元数据：schema/name/createdAt/scenario/env(commit,distSha256)/counts/consoleErrors
  steps.json        # 输入：剧本动作序列（与剧本同构）
  results.json      # 输出：每步 pass/value/error/ms + screenshot 相对路径 + screenshotSha256
  screenshots/*.png # 逐步截图（从 docs/audits/interaction/<剧本>/ 复制）
  summary.md        # 人读摘要：通过率、环境、步骤表、已知差异
```

- `schema` 固定为 `covenant-snapshot/v1`；快照三要素 = **输入** steps + **输出** results/截图 + **环境** commit/distSha256。
- 快照**默认不可变**：同名目录已存在时 `createSnapshot` 抛 `exists`（`run.mjs` 退出码 2），只有人工 `--accept` 才允许覆盖。
- 快照名只允许 `[A-Za-z0-9._-]`，禁止路径穿越。

### 2.2 沉淀快照

```bash
# 剧本必须全绿才允许沉淀（失败时 run.mjs 拒绝写入并退出 1）
node scripts/interaction/run.mjs scripts/interaction/feature11-legend.json --snapshot f11
# → docs/audits/snapshots/f11/{snapshot.json,steps.json,results.json,summary.md,screenshots/}
```

- 采集环境：`commit`（`git rev-parse --short HEAD`，非 git 环境为 null）、`distSha256`（剧本首个 `file://` 步骤指向的本地产物；回退 `dist/covenant.html`）、browser/node/platform。
- `results.json` 中的 `value` 是**关键断言值**（`assertEval` 的返回值、`assertCount/assertExists` 的数量、`assertText` 的文本、`assertClass` 的 class），是回放比对的主判据。

### 2.3 回放与比对

```bash
node scripts/interaction/run.mjs scripts/interaction/feature11-legend.json --replay f11
# 也接受目录：--replay docs/audits/snapshots/f11
```

重跑剧本后与快照逐步骤比对，输出三态并映射退出码：

| 状态 | 含义 | 退出码 |
|---|---|---|
| `identical` | 步骤数、每步成败、记录断言值全部一致，截图文件齐全 | 0 |
| `changed` | 至少一处断言值/成败/错误文本/步数/页面 console error 不同（**不自动判失败**，人工审差异） | 1 |
| `broken` | 回放或快照本身不可用：剧本没跑绿、快照缺失/损坏、**expected 截图文件缺失** | 2 |

**比对判据（v0）**：

1. 步骤数一致；每步 `pass` 一致；`value` 一致（`JSON.stringify` 归一化，undefined 视为 null）；两步都失败时 `error` 文本一致；
2. 每步 **截图文件必须存在**（缺失 = `broken`）。截图 SHA256 写入 `results.json` 并在回放时比对，但**只记录不判失败**（`screenshotDiffs`）——实测同一交互在 headless Edge 两次运行的 PNG 编码不稳定，像素级比对留待 v1；
3. 回放出现页面 `consoleErrors` 视为 `changed`（`kind: "console-errors"`）；
4. `distSha256` 只作为环境证据记录；**dist 变化本身不改变状态**，行为是否变化由断言值决定（跨版本回归的语义）。

### 2.4 `--accept` 规则

```bash
node scripts/interaction/run.mjs <scenario>.json --replay <name> --accept
```

- 仅在 `--replay` 且状态为 `changed`/`broken` 后使用；**必须人工先看 diffs**（CLI 会打印 `step/kind/expected/actual`）；
- 作用：用本次回放结果**覆盖同名快照**（`overwrite: true`），随后应再跑一次 `--replay` 得到 `identical`；
- 禁止在 CI 中自动 `--accept`；`broken` 时 `--accept` 只更新结果，不修复环境/断言本身。

### 2.5 CLI

```bash
node scripts/interaction/snapshot.mjs list                      # 列出快照（createdAt 升序；损坏快照排最后并标 error）
node scripts/interaction/snapshot.mjs compare <name>            # 与最近一次剧本报告比对（docs/audits/interaction/<剧本>/report.json）
node scripts/interaction/snapshot.mjs compare <name> --report <path>   # 指定回放报告
```

`compare` 退出码与 `--replay` 一致（0/1/2）；`--root <dir>` 可临时指定快照根目录（测试用）。

### 2.6 边界（v0 不做）

- 单浏览器（Edge/Chromium），无跨浏览器矩阵；无视频/录屏；无像素差异阈值；无快照配额管理（超量需人工清理）；
- 快照只覆盖剧本写了的断言：**未写断言的行为变化不会被回放发现**——截图仅供人工复核；
- 剧本每次在新浏览器上下文运行（不继承上一次 localStorage），跨会话状态需在剧本里显式构造。
