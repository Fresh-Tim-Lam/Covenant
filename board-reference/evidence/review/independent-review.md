# 独立评审报告：飞书画板参照实现（第十二批复验：两点式/实时归属/右键平移）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 十批 PASS(29/29) → 十一批 PASS(30/30) → **本批 PASS(35/35)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（三批合并要求用真实事件逐态验证通过，S1–S30 无回归）

- 独立取证（两次）：`board-reference/evidence/review/retake12-2026-12-10/report.json`、`retake12-2026-12-10-b/report.json`（各含 `S1..S35/`）。
- 两次均 **35/35 passed / 606 步**，`pageErrors=0`，无 `-failure.png`。S1–S30 全过（重点 S2/S15/S28/S29/S30）。

## 二、三批真实事件验证（探针 `probe-batch11.mjs`，结果 `probe-batch11-result.json`）

### A. 两点式绘制（S31/S32）
- 10 种类型（7 形状 + 文字 + 便签 + 分区）逐一：激活态无预览 → 首点后 `.draw-preview` 出现且 state=firstCorner → 鼠标移到两处预览尺寸从 128×77 增至 230×153 → 第二点生成节点，bbox 与两点换算矩形**精确相等（误差 0px）**，10/10 通过。
- 反向拖：首点 (500,320)、次点 (340,190)，生成节点 x/y/w/h 与反向两点矩形完全一致（265,180,204,166）。
- 取消：<24px（18px）第二点不生成、Esc 不生成且清预览、右键取消不生成且不弹菜单。

### B. 实时归属（S33/S34）
- S33：拖拽中每帧采样（未按鼠标）：从 A 拖到两分区间时 **未松手 parent 已为 null**、世界中心与鼠标位置最大误差 **0.47px**；继续拖入 B 时未松手 parent 已为 secB；松手后仍为 secB。
- S34：元素原属 secA；画第一个分区覆盖后**立即**归属新分区且世界坐标不变 (150,150)；拖动该分区元素等量跟随；再画第二个重叠分区（我先按 S34 拖动已归属分区使两者全覆盖）后归属 **z_index 更大的后来者**、世界坐标保持在 (200,188) 不跳。

### C. 右键平移（S35）
- 空白右键按下拖 80/40：视口 tx 132→212、ty 48.7→88.7，拖拽中 `cursor=grabbing`、无菜单，shape_a 世界坐标完全不变；松手无菜单。
- 右键不移动松手：空白菜单 `[paste,selectAll,fit,grid]`、元素菜单 6 项、连线菜单 4 项，三上下文均正常。
- 元素上右键拖 90/50：tx 212→302（平移生效）、元素世界坐标不变、松手后光标回 default、全程无菜单。

## 三、剧本与回归核对

- S31–S35 目标与步骤一致，断言覆盖全部类型、预览跟随、反向、三种取消、未松手中间态、绘制即归属、右键阈值与三菜单。
- S1–S30 两轮全过；重点 S2（两点式初始创建）、S15（分区状态机）、S28（拖出脱离）、S29（无预览框）、S30（面积归属）均未回归。

## 四、剩余提示（非阻塞）

1. 两点式 <24px 阈值只测了 18px 与正常尺寸，未穷举 23/24/25px 边界。
2. 实时归属每帧采样的世界误差 0.47px 低于 2px 阈值；极高速拖拽（大步长）未测。
3. 右键平移未测触控板/中键组合；OPEN-QUESTIONS 六问未裁决；本批 PASS 不替代用户 L6 手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake12-2026-12-10
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake12-2026-12-10-b
node board-reference/evidence/review/probe-batch11.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch11-result.json`
- 新剧本：`31-all-two-point-draw.json`、`32-two-point-preview-reverse.json`、`33-live-ownership.json`、`34-section-draw-ownership.json`、`35-right-drag-pan.json`（均在 `board-reference/scenarios/`）

**放行建议：可以放行本批**（无阻塞缺陷）。
