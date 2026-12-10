# 独立评审报告：飞书画板参照实现（第九批复验：层级图标/自环连线/路由绕障）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 七批 PASS(21/21) → 八批 PASS(24/24) → **本批 PASS(27/27)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（三项要求用自写探针验证通过，S1–S24 无回归，无阻塞缺陷）

- 独立取证（两次）：`board-reference/evidence/review/retake9-2026-12-09/report.json`、`retake9-2026-12-09-b/report.json`（各含 `S1..S27/`）。
- 两次均 **27/27 passed / 399 步**，`pageErrors=0`，无 `-failure.png`。S1–S24 全过（重点 S4/S13/S16/S17/S20/S21/S24）。

## 二、三项独立验证（探针 `probe-batch8.mjs`，结果 `probe-batch8-result.json`）

探针自写"段是否进入 bbox 内部"判定（边界不算、内部重叠 >1px 才算穿入）与共线重叠判定，未调用实现的自证函数。

### A. S25 自环
- 真实事件：点 self25 → 点左侧连线工具进 pending → 再点 self25，生成 1 条 `start=end=self25` 的连线（S17 的"点自身取消"已改为"建自环"，剧本第 36 行已更新）。
- 独立几何：8 个点（>4）、逐段正交、`d` 只含 `M`/`L`、**所有段与自身 bbox 内部相交数 = 0**；另建一条普通连线后，自环与其它线共线重叠数 = 0。

### B. S26 绕障
- 构造 start(200,300) — 障碍(500,260,120×120) — end(800,300)。
- 拖拽中的预览线（经过障碍区、到目标时）与最终路径都只含 `M`/`L`、逐段正交；**预览段进入障碍 bbox 数 = 0，最终段进入障碍 bbox 数 = 0**；最终 6 个点成功连通。

### C. S27 层级图标
- front：`title=置顶`、`aria-label=置顶`、`svg path=3`；back：`title=置底`、`aria-label=置底`、`svg path=3`。
- 元素右键菜单文字实测 `[编辑,复制,锁定,置顶,置底,删除]`，置顶/置底仍在。
- 注：我最初用屏幕坐标直接右键落到了空白菜单（无置顶/置底），改为对元素右键后得到元素菜单——这是探针坐标问题，不是产品缺陷；S27 剧本本身两轮通过。

## 三、剧本与回归核对

- S25（自环生成/同端点/多段正交/点都在外圈）、S26（障碍 bbox/绕行/正交）、S27（图标语义/菜单文字）目标与步骤一致，断言覆盖真实几何与 DOM 属性。
- S1–S24 两轮全过；重点连线场景 S4/S13/S16/S17/S20/S21/S24 均未回归。

## 四、剩余提示（非阻塞）

1. 自环/绕障的 bbox 判定用 1px 边界容差；贴边极近距离的段仍需用户 L6 肉眼确认。
2. 绕障仅测试了单个矩形障碍；多障碍/非矩形障碍（椭圆、星形）组合未覆盖。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 真实手感/审美点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake9-2026-12-09
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake9-2026-12-09-b
node board-reference/evidence/review/probe-batch8.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch8-result.json`
- 新剧本：`board-reference/scenarios/25-self-loop.json`、`26-obstacle-avoid.json`、`27-layer-icons.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
