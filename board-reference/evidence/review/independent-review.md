# 独立评审报告：飞书画板参照实现（第十四批复验：归属开关/连线避障/分区连线）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 十二批 PASS(35/35) → 十三批 PASS(40/40) → **本批 PASS(43/43)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（三项要求用自写检测验证通过，S1–S40 无回归）

- 独立取证（两次）：`board-reference/evidence/review/retake14-2026-12-10/report.json`、`retake14-2026-12-10-b/report.json`（各含 `S1..S43/`）。
- 两次均 **43/43 passed / 754 步**，`pageErrors=0`，无 `-failure.png`。S1–S40 全过（重点 S24 全局不重合、S9/S28/S30 归属），说明 boxes() 移除 `!linked` 未引入回归。

## 二、三项独立验证（探针 `probe-batch13.mjs`，结果 `probe-batch13-result.json`）

### A. 归属开关（S41）
- UI 两项均有 `aria-label`（先占有/后来者）与 title；默认 first 且 first 按钮 active。
- 真实拖放链：first 下新建 B 完全覆盖 → 仍 secA；切 later 立即改归 B；later 下建 C → 归 C；切回 first 保持 C；first 下建 D → 仍 C；切 later → 归最新 D。
- 页面刷新后 `ownershipMode=later` 且 later 按钮 active（localStorage 持久化）。
- 两种模式下拖动元素都会改归属（later 拖到 A-only 归 A；first 拖回重叠区归 D）。

### B. 连线避障（S42，自写段-bbox 相交检测）
- A-C-B 且 C 自身有连线时，A→B 所有段与 C bbox 相交数 **0**（基线）。
- 拖 C 到路径外、再拖回线上的过程中共采样 13 帧，最大相交数 **0**（实时绕开）；拖端点 A 后重路由相交数 0；预览路径 `previewPath` 相交数 0。
- 四种普通障碍类型逐一构造（composite_shape / text_shape / sticky_note / paint），连线与各自 bbox 相交数均为 **0**。
- 分区 S 放在 A、B 之间时，连线有 **2 段进入 S bbox**——按声明"分区可穿"是允许行为，记为事实而非缺陷。

### C. 分区连线（S43）
- 真实点击构造 S→E、E→T、S→T 共 3 条，pair 全部正确；section 能进入 pending 并作为起终点。
- 端点落在分区 bbox 边界（误差 <2px）；路径只含 M/L 且逐段正交；首末段长度 >19px（垂直插入）。
- 拖动分区 S 后，起点挂在 S 的连线端点等量跟随；三条线与普通元素 E 的 bbox 相交数均为 0。

## 三、剧本与回归核对

- S41（模式切换/持久化/两种模式拖动/UI）、S42（避障中间态/重路由/预览/分区可穿）、S43（三类分区连线/边界/垂直插入/跟随/不穿）目标与步骤一致。
- S1–S40 两轮全过；重点 S24（boxes 改动后的全局不重合）与 S9/S28/S30（归属相关）均未回归。

## 四、剩余提示（非阻塞）

1. 避障只测了 bbox 矩形障碍；旋转/非矩形障碍未穷举，拖动采样步长约 14 帧。
2. 归属模式 localStorage 只验证刷新后保持，未测跨标签页同步。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake14-2026-12-10
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake14-2026-12-10-b
node board-reference/evidence/review/probe-batch13.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch13-result.json`
- 新剧本：`board-reference/scenarios/41-ownership-mode.json`、`42-connector-obstacle-avoid.json`、`43-section-connectors.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
