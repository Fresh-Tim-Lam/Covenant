# 独立评审报告：飞书画板参照实现（第八批复验：一点即开始/横平竖直/全局不重合）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 六批 PASS(18/18) → 七批 PASS(21/21) → **本批 PASS(24/24)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（三项要求用自写探针验证通过，S1–S21 无回归，无阻塞缺陷）

- 独立取证（两次，未覆盖他人证据）：`board-reference/evidence/review/retake8-2026-12-09/report.json`、`retake8-2026-12-09-b/report.json`（各含 `S1..S24/`）。
- 两次均 **24/24 passed / 376 步**，`pageErrors=0`，无 `-failure.png`。S1–S21 全过（重点 S4/S13/S16/S17/S20/S21）。

## 二、三项独立事件/几何验证（探针 `probe-batch7.mjs`，结果 `probe-batch7-result.json`）

### A. 一点即开始（S22）
- 选中 shape_a / shape_b / shape_c 后分别点**左侧连线工具**：三条路径全部立即 `state=pending`、出现 `route-preview`，且鼠标移动时预览 `d` 变化（实时跟随）。
- 清空选中后点左侧工具：`selection=0`、`state=idle`、`pending=false`、无预览，工具仍进入等待首次点击态；随后点 shape_a 立即 pending 并出现预览。
- 工具栏 connect 按钮的一点即 pending 在 S14/S18/S22 中已覆盖。

### B. 横平竖直（S23）
- 对四种 flow（straight / right_angled_polyline / polyline / curve）分别解析**渲染出的 `d`**：命令集合全部只有 `M`/`L`，无 `C`/`Q`/`A`/`H`/`V`/`S`/`T`/`Z`；每条路径 4–7 个点，逐段 `|dx|<0.5` 或 `|dy|<0.5` 全部成立。
- 拖拽中的预览 `d` 同样只有 `M`/`L`、5 个点、逐段正交。

### C. 全局任意段不共线重叠（S24，重点）
用自写段解析与重叠判定（同向共线容差 0.75px、投影区间重叠 >1px 即算重合），**不调用实现的自证函数**：

| 构造 | 线数 | 共线重叠冲突 | 全部段正交 |
|---|---|---|---|
| 复刻 S24（1 源 → 3 目标，含重复 position 0.5） | 6 | **0** | 是 |
| 更苛刻：2 源 × 3 目标混合交叉/同对/相邻 | 8 | **0** | 是 |
| 上组真实鼠标拖动源节点（+40x/+25y）后 | 8 | **0** | 是 |

**检测器自证（防假绿）**：用合成段测试，两条水平段 x=100–300 与 x=150–350（同 y=200）被正确判为 1 处重叠（重叠量 150px）；垂直交叉段（水平 vs 垂直）正确判为 0 冲突。说明检测器确实能抓重合，"0 冲突"不是检测器失效。

## 三、剧本与回归核对

- S22（三条一点即开始 + 无选中等待首次点击）、S23（四 flow 正交 + 预览正交）、S24（6 线段重叠检测 + 正交 + 路径互异）的 actor/goal/steps/expected/passCriteria 齐全。
- S1–S21 两轮全过；连线相关 S4（连接点拖拽禁用）、S13（实时路由）、S16（独立锚点）、S17（点击-点击）、S20（垂直插入）、S21（平行偏移）均未回归。

## 四、剩余提示（非阻塞）

1. 重叠检测按用户定义只判"共线且投影重叠 >1px"；垂直相交（十字交叉）不算重合，符合用户表述。
2. 我的冲突检测基于 `BR.render.connectorGeometry` 输出的 points 再自算段关系（几何判定是独立的）；未覆盖 3D/旋转形状场景。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 真实手感/审美点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake8-2026-12-09
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake8-2026-12-09-b
node board-reference/evidence/review/probe-batch7.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch7-result.json`
- 新剧本：`board-reference/scenarios/22-one-click-connector-tool.json`、`23-orthogonal-only.json`、`24-no-collinear-overlap.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
