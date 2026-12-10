# 独立评审报告：飞书画板参照实现（第十五批复验：段距/禁折返/分区工具栏/嵌套归属/边中点缩放）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 十三批 PASS(40/40) → 十四批 PASS(43/43) → **本批 PASS(50/50)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（六项要求用自写几何/事件检测验证通过，S1–S43 无回归）

- 独立取证（两次）：`board-reference/evidence/review/retake15-2026-12-10/report.json`、`retake15-2026-12-10-b/report.json`（各含 `S1..S50/`）。
- 两次均 **50/50 passed / 831 步**，`pageErrors=0`，无 `-failure.png`。S1–S43 全过（重点 S24 不重合、S41 开关、S9/S28/S30 归属）。

## 二、六项独立验证（探针 `probe-batch14.mjs`，结果 `probe-batch14-result.json`）

### A. S44/S45 段距与密集锚点（自写线段距离）
- 4 条近平行线：任意两条不同线的任意两段**最小距离 18px ≥8px**（容差 7.5）。
- 同元素 4 线密集锚点：position 0.46/0.56/0.66/0.76，折算像素间距均 **12px ≥8px**，全部落在 0.04–0.96 内。

### B. S42 避障逐帧（自写段-bbox 相交）
拖障碍 C 的 12 帧采样中，A→B 线进入 C bbox 的段数最大 **0**；端点 A 重路由后 0；`previewPath` 预览 0。

### C. S46 禁折返（自写 dot 检测）
6 条不同方向组合（right→right/right→top/top→bottom/top→right/left→left/bottom→top）的连续段方向**无 dot<-0.99 的 180° 折返**；同向预览路径也没有。

### D. S47 分区工具栏与元素优先
点分区 S1 → 选中 S1、工具栏出现 7 项含 `edit/connect/duplicate/lock/front/back/delete`；点分区内元素 E1 → 选中变为 E1 且不再含 S1；点空白 → 选中清空。

### E. S48/S49 嵌套归属复用
按 S48 用子分区 secChild 作被归属对象：first 下新建完全包住它的分区不抢（仍 secA）；切 later 立即归新分区且**世界坐标跳变 0px**；切回 first 保持；再切 later 刷新后模式与归属都保持。

### F. S50 四边中点缩放
8 个手柄（n/s/e/w + 四角）全部可命中且尺寸 ≥7.5px；e 只改宽 (200→260)、w 改 x+宽且右边界不动 (x160/右460)、s 只改高 (120→150)、n 改 y+高且下边界不动 (y180/下350)、w 拖过头宽度钳到 **24px** 且右边界仍 460。

## 三、剧本与回归核对

- S44–S50 目标与步骤一致，断言覆盖段距、密集锚点、折返、分区工具栏、嵌套模式复用、边中点缩放。
- S1–S43 两轮全过；重点 S24（boxes 改动后的不重合）、S41（归属开关）、S9/S28/S30（归属）均未回归。
- 探针中 1 处构造问题（嵌套归属用元素作被归属对象、新分区未完全包含故不构成候选）已改为按 S48 用子分区对象后通过；不是产品缺陷。

## 四、剩余提示（非阻塞）

1. 段距/锚点只测了 4 线配置；更多线、极端窄元素的间距未穷举。
2. 折返检测用 dot<-0.99 容差；近 180°（如 179°）未被判为折返。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake15-2026-12-10
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake15-2026-12-10-b
node board-reference/evidence/review/probe-batch14.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch14-result.json`
- 新剧本：`board-reference/scenarios/44-min-segment-gap.json`、`45-dense-anchors.json`、`46-no-uturn.json`、`47-section-toolbar.json`、`48-nested-ownership.json`、`49-nested-drag-settlement.json`、`50-edge-handles.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
