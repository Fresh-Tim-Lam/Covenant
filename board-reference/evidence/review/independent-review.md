# 独立评审报告：飞书画板参照实现（第五批复验：点击-点击连线状态机）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → 一批 PASS(8/8) → 二批 FAIL(D5) → 三批 PASS(12/12) → 四批 PASS(16/16) → **本批 PASS(17/17)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（状态机逐态实测符合要求，S1–S12 无回归，无阻塞缺陷）

- 独立取证（两次，未覆盖他人证据）：
  - `board-reference/evidence/review/retake5-2026-12-09/report.json` + `S1..S17/`
  - `board-reference/evidence/review/retake5-2026-12-09-b/report.json` + `S1..S17/`
- 两次均 **17/17 passed / 299 步**，与开发者声明一致；`pageErrors=0`，无 `-failure.png`。S1–S12 全过。

## 二、状态机逐态真实事件验证（探针 `probe-batch4.mjs`，结果 `probe-batch4-result.json`）

| 状态/动作 | 实测 | 结论 |
|---|---|---|
| idle 点画布空白 | 节点 10→10、连线 2→2、`route-preview` 前后均不存在、`d` 均 null、`pending=false`、`state=idle`；**零变化** | **无视，符合** |
| idle 点元素任意位置 → pending | `state=pending`、预览出现；鼠标移到 (340,310) 与 (430,170) 时 `d` 从 `M290,248…L…` 变为 `M290,170…L…`，均含 ≥3 个 L 折点 | **实时跟随，符合** |
| pending 移到目标元素 | `snap-halo` 与 `snap-mark` 均 true | **高亮，符合** |
| **pending 点空白取消（特别核实）** | 连线 2→2 不生成、预览消失；**`BR.connectorTool.state()` 实测为 `idle`**（不是仍 pending）；同时 `BR.canvas.state.connectorTool` 仍为 `true`——即"取消但连线工具仍激活，可继续连线"。随后再点 shape_a 能重新进入 pending | **符合用户原意"点击画布取消"**；状态已回 idle，不存在"取消后仍 pending"的问题。工具仍激活是"可继续连线"的设计，非缺陷 |
| pending 点另一元素 → 完成 | 连线 2→3，锚点 start=shape_a / end=shape_b，`state=idle`、`pending=false`、`connectorTool=false`、mode=select；完成后再点空白仍零变化 | **符合** |
| pending Esc / 点自身 | 两种路径均 `pending→idle`、连线数不变（3→3）、预览消失 | **符合** |
| 工具栏连线按钮 | 选中 shape_a 后点按钮 → `pending=true` 且预览出现，等价第一次点元素；S14 步骤也改为此路径 | **符合** |
| 连接点拖拽禁用 | 连线工具已退出（`tool=false`）时选中 shape_a 仍显示 4 个 `.port`；从 right 连接点拖到 shape_c：连线 3→3、`pending=false`、`tool=false` | **旧路径已禁用，符合** |

## 三、改版剧本与回归核对

- S4 改为"连接点拖拽不再直接建线（旧路径禁用）"：目标与步骤一致，断言连线数不变、pending/tool 均 false。
- S13 改为"工具栏选中起点后进入 pending，点目标完成"；S14 改为"点连线按钮直接 pending 再点目标"；S16 改为点击-点击建两条线再验锚点——三者目标与步骤一致，断言针对真实交互结果。
- S17 新增状态机剧本覆盖 idle 空白无视 / pending 预览 / 空白取消 / 完成退出 / Esc / 自身 / idle Esc，目标与步骤一致。
- S1–S12 两轮全过，说明新状态机未破坏既有能力（含右键菜单键盘场景 S11/S12）。

## 四、剩余提示（非阻塞）

1. 取消后 `connectorTool` 仍为 true（工具保持激活），`BR.connectorTool.state()` 已回 idle。这是"取消后仍可继续连线"的实现方式；**若用户原意还要求取消后退出连线工具**，需要产品裁决——我不替用户决定。
2. 极窄元素下两线锚点 12px 错开、重叠/旋转节点双击仍未覆盖；OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 真实手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake5-2026-12-09
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake5-2026-12-09-b
node board-reference/evidence/review/probe-batch4.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch4-result.json`
- 新剧本：`board-reference/scenarios/17-click-click-connector.json`

**放行建议：可以放行本批**（无阻塞缺陷）。剩余为产品澄清/下一批覆盖事项。
