# 独立评审报告：飞书画板参照实现（第七批复验：锚点边界/垂直插入/多线不重合）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → 一批 PASS(8/8) → 二批 FAIL(D5) → 三批 PASS(12/12) → 四批 PASS(16/16) → 五批 PASS(17/17) → 六批 PASS(18/18) → **本批 PASS(21/21)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（三项几何要求独立验证通过，S1–S18 无回归，无阻塞缺陷）

- 独立取证（两次，未覆盖他人证据）：
  - `board-reference/evidence/review/retake7-2026-12-09/report.json` + `S1..S21/`
  - `board-reference/evidence/review/retake7-2026-12-09-b/report.json` + `S1..S21/`
- 两次均 **21/21 passed / 341 步**，`pageErrors=0`，无 `-failure.png`。S1–S18 全过（含 S4/S13/S16/S17 连线相关场景）。

## 二、独立几何验证（关键：不调用实现自带的 `BR.anchor.distanceToBoundary`）

S19 剧本的断言调用了实现自己的距离函数（自证），因此我另写探针 `probe-batch6.mjs`，结果 `probe-batch6-result.json`：对**渲染出的 SVG path 用 getPointAtLength 采样 600 点**，由我自己的距离公式计算锚点离边界的最小距离；角度、间距也全部自写公式。

### A. 锚点落在图形边界（S19）
每种形状 4 side × 5 position = 20 点，共 6 类形状 120 点：

| 形状 | 最大边界距离(px) | right/0.25 与 bbox 偏离(px) |
|---|---|---|
| rect | 0.300 | 0（bbox 精确一致） |
| diamond | 0.194 | 26.101 |
| triangle | 0.290 | 46.981 |
| hexagon | 0.290 | 15.660 |
| star | 0.309 | 27.813 |
| ellipse | 0.255 | 8.267 |

全部 <2px；五种非矩形偏离 >5px；rect 与 bbox 误差 0（<1e-6）。约 0.3px 的残差来自我 600 点采样的离散误差，不是实现偏差。

### B. 垂直插入（S20）
四方向各一条线，四种走线全覆盖：`straight` / `right_angled_polyline` / `polyline` / `curve`。
实测首段长度、末段长度均为 **20.00px**；首段与起点边法线夹角、末段与终点边法线夹角均为 **0.00°**（阈值 ≤5°）。

### C. 同对多线不重合（S21）
三条同对连线：拖动前中间平行段 y = 275/300/325，间距 **25/25px**；路径点集 3 条互不相同；两两路径最小点距 15px。
用真实鼠标拖动源节点（+45x/+20y）后：y = 285/300/315，间距 **15/15px**，仍互不相同，最小点距 10px。均满足 ≥8px。

## 三、剧本与回归核对

- S19/S20/S21 的 actor/goal/preconditions/steps/expected/passCriteria/evidence 齐全；S19 用实现自带距离函数属自证，我已用独立几何复核（见上）。
- S1–S18 两轮全过；重点连线场景 S4（连接点拖拽禁用）、S13（实时路由）、S16（独立锚点）、S17（点击-点击状态机）均通过。

## 四、剩余提示（非阻塞）

1. 我的边界采样精度受 600 点限制（约 0.3px 残差）；若需亚像素级结论要增加采样密度，但 2px 阈值已充分通过。
2. 几何验证覆盖的是本次构造的 4 side × 5 position 与四种走线；旋转形状（angle≠0）未纳入本批场景。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 真实手感/审美点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake7-2026-12-09
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake7-2026-12-09-b
node board-reference/evidence/review/probe-batch6.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch6-result.json`
- 新剧本：`board-reference/scenarios/19-shape-boundary-anchors.json`、`20-vertical-insertion.json`、`21-parallel-offset.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
