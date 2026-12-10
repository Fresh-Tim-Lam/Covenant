# 独立评审报告：飞书画板参照实现（第十批复验：拖出分区脱离/分区创建无预览框）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 八批 PASS(24/24) → 九批 PASS(27/27) → **本批 PASS(29/29)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（两项要求用真实事件验证通过，S1–S28 无回归，无阻塞缺陷）

- 独立取证（两次）：`board-reference/evidence/review/retake10-2026-12-10/report.json`、`retake10-2026-12-10-b/report.json`（各含 `S1..S29/`）。
- 两次均 **29/29 passed / 435 步**，`pageErrors=0`，无 `-failure.png`。S1–S28 全过（重点 S9 容器、S15 分区状态机）。

## 二、两项真实事件验证（探针 `probe-batch9.mjs`，结果 `probe-batch9-result.json`）

### A. S28 拖出分区脱离 / 改归属（用数据状态 + 世界坐标 + 落点前后采样）
| 步骤 | 实测 | 结论 |
|---|---|---|
| 初始 | a28 `parent=secA`，相对 (100,100)，世界 (300,250) | — |
| 拖出到世界 (700,620) | `parent` 解除（undefined），`x/y` 变绝对 (630,575)，世界中心恰为 (700,620)，鼠标松开前后世界位移 **0px** | 脱离 + 无跳变 |
| 拖分区 A（+120/+90） | secA.x 200→338（移动 138px），a28 世界仍 (630,575) 位移 **0px**，仍无 parent | 已脱离元素不跟随 |
| 拖回 A 到 (500,360) | `parent=secA`，相对 (92,62)，世界中心 (500,360)，跳变 **0px** | 恢复归属 + 无跳变 |
| 拖入 B 到 (1000,360) | `parent=secB`，相对 (130,165)，世界中心 (1000,360)，跳变 **0px** | 改归属 + 世界坐标不变 |

### B. S29 分区创建首点无矩形预览
- armed：state=armed、光标 crosshair。
- 第一次点击：state=firstCorner，**`#cvn-section-preview rect` 与 `#cvn-temp rect` 数量 = 0**，`.section-corner` 角点 = 1，光标仍 crosshair，分区数 0。
- 鼠标移动到对角：矩形预览仍 0、角点仍 1。
- 第二次点击：state=done、分区数 1、角点清空。
- Esc 与右键取消：均回 idle、分区数仍 1（未新增）、角点清空、右键无上下文菜单。

## 三、剧本与回归核对

- S28（脱离/不跟随/拖回/拖入 B）与 S29（无矩形预览/角点/两种取消）actor/goal/steps/expected/passCriteria 齐全，断言基于状态与 DOM，目标与步骤一致。
- S1–S28 两轮全过；重点 S9（分区真容器拖动跟随、删除级联）与 S15（两点式分区状态机）未回归。

## 四、剩余提示（非阻塞）

1. 当前 settle 规则为"中心在父内或覆盖 ≥50% 保留"，边界附近（恰好在分区边缘）的归属判定仅由剧本覆盖，未做穷举；极窄分区未测。
2. 分区首点只显示角点（无矩形预览）是视觉取舍，仍需用户 L6 确认是否符合飞书手感。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake10-2026-12-10
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake10-2026-12-10-b
node board-reference/evidence/review/probe-batch9.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch9-result.json`
- 新剧本：`board-reference/scenarios/28-container-detach.json`、`29-section-no-preview.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
