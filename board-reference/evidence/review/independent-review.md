# 独立评审报告：飞书画板参照实现（第十三批复验：先占有/层级按钮/画笔归属/分区嵌套）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 十一批 PASS(30/30) → 十二批 PASS(35/35) → **本批 PASS(40/40)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（四项要求用真实事件/DOM hit-test 验证通过，S1–S36 无回归）

- 独立取证（两次）：`board-reference/evidence/review/retake13-2026-12-10/report.json`、`retake13-2026-12-10-b/report.json`（各含 `S1..S40/`）。
- 两次均 **40/40 passed / 687 步**，`pageErrors=0`，无 `-failure.png`。S1–S36 全过（重点 S9/S10/S28/S29/S33/S34）。

## 二、四项独立验证（探针 `probe-batch12.mjs`，结果 `probe-batch12-result.json`）

### A. 先占有不抢（S34/S36/S37）
真实拖放构造：元素初始归 secA；新建完全包住它的 secB 后**仍归 secA**，世界坐标未跳；拖 secB 元素不跟随（位移 0）；主动把元素拖出后 `parent=null` 且元素存活；删 secA 后元素仍在且无归属；新建 secD 覆盖后归 secD。全部符合"settleAll 只给无归属元素首次分配"。

### B. 层级按钮真实改变覆盖关系（S38）
用 `elementFromPoint` 在重叠点 (350,350) 实测：n1 置顶后命中 **n1**；n1 置底后命中 **n2**；画笔 p38 置顶后是 `#layer-nodes` 最后一个、z=5 > n1 的 z=0；分区 sec 置顶后仍在 `#layer-sections` 且命中点**不是** sec。**不只看 z 数值**。

### C. 画笔归属（S39）
画笔 p39 初始归 secA；拖 secA 后画笔世界位移 (50.2,37.7) 与预期 (80/scale,60/scale) 一致；拖画笔到远处后 `parent=null`；新建分区 B 覆盖后归 B；再建重叠分区 C **不抢**，仍归 B。

### D. 分区嵌套（S40）
- 递归世界坐标 A(100,100) → B(150,150) → 元素(170,170) → 画笔(180,180)，`depthOf(secB)=1`。
- 拖 A（+67/+50 世界）时 B/元素/画笔全部等量跟随；拖 B（+42/+33）时元素与画笔跟随、A 不动。
- 元素拖出 B 但仍在 A 内 → 归属 **secA**。
- 预置 5 层链（s1–s6，`depthOf(s6)=5`）；在其内画第 6 层分区 → 新分区 `parent=null`、`depth=0`（顶层），深度上限生效。
- 删 s1 后 s2–s6 全部级联删除，顶层新分区保留。

## 三、剧本与回归核对

- S36–S40 目标与步骤一致，断言覆盖先占有、hit-test 覆盖关系、画笔归属链、嵌套跟随/深度/级联。
- S1–S36 两轮全过；重点 S9（分区容器）、S10（画笔跟随）、S28（拖出脱离）、S29（无预览框）、S33（实时归属）、S34（首次分配）均未回归。
- 探针过程中曾出现 3 处**探针构造问题**（删父前未先让元素脱离导致级联删除、屏幕像素与世界像素混用、拖 B 的起点落在子元素上），均已按剧本等价步骤修正后重跑通过；不是产品缺陷。

## 四、剩余提示（非阻塞）

1. 深度上限只验证 5→6 一层；更深链与动态重嵌套未穷举。
2. hit-test 只测了一个重叠点与一组层级；复杂多对象交叠未测。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake13-2026-12-10
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake13-2026-12-10-b
node board-reference/evidence/review/probe-batch12.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch12-result.json`
- 新剧本：`board-reference/scenarios/36-first-occupier.json`、`37-drag-change-ownership.json`、`38-layer-buttons.json`、`39-paint-ownership.json`、`40-nested-sections.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
