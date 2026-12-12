# 独立评审报告：48 形状复验（139 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 133/133（10 类节点）→ 新增 48 形状 S133–S138 → **本轮 139/139，抽样与边界锚定独立 DOM 复验通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake44-2026-12-12/report.json`、`retake44-2026-12-12-b/report.json`。
- 两次均 **139/139 passed / 2206 步**，`pageErrors=0`，无 failure 截图；S133–S138、S103/V20/S105/S106/S107/S108/S104/S125–S130/S109–S116 与 S1–S138 无回归。
- **S1 工具栏 `.type-row` 计数 = 65**（探针实测）。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、抽样 12 形状（探针 `probe-batch42.mjs` / `-result.json`）

覆盖四组，真实点工具栏 `data-shape` → 两击画布创建 → 只读 DOM/SVG 与数据判 type/可见 path/尺寸 → 双击改文字 → 删除：

| 组 | 形状 | 结果 |
|---|---|---|
| 基础 | rect / heart / shield | 3/3 |
| 箭头 | arrow_right / double_arrow / chevron | 3/3 |
| 符号 | plus / check / question | 3/3 |
| 内容 | speech_bubble / cylinder / cloud | 3/3 |

**12/12 通过**：type 正确、可见 SVG path 长度 >10、默认宽高 >0、双击文字写入"测试"、删除后归零。连线/移动/缩放由 S133–S136 在两次全量中覆盖。

## 三、S137 边界锚定（同探针）

真实建立 8 条连线到 triangle/diamond/hexagon/pentagon/star/parallelogram/trapezoid/cross 的 `right:0.3` 锚点，DOM 可见端点距 bbox 右边缘同比例点的距离：

| 形状 | 偏离 px |
|---|---|
| triangle | 45.59 |
| diamond | 22.33 |
| hexagon | 13.03 |
| pentagon | 8.78 |
| star | 16.40 |
| parallelogram | 10.19 |
| trapezoid | 18.37 |
| cross | 7.82 |

8/8 **>2px**，端点落在形状真实边界而非 bbox，用户关注的"非矩形锚点"生效。探针两次构造问题（工具栏 selector 应为 `data-shape`；SVG `g` 的 dblclick 需走世界坐标；trapezoid 误写为 right_triangle）已修正，均非产品缺陷。

## 四、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| 3D 近似 path | cube 等 3D 观感为近似 path，非真实投影 | **已知未做，排期** |
| 形状搜索 | 工具栏形状搜索/过滤未做 | **已知未做，排期** |
| hexagon_2 | 未建立该形状条目 | **已知未做，排期** |
| G6 / G7 | 排期项 | **排期**，不阻塞本批 |
| S4–S7 | 数据结算 / junction 同源 / 性能 memo / u 语义 | **排期**，不阻塞本批 |

以上为已知未覆盖、不阻塞本批放行。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake44-2026-12-12{,-b}
node board-reference/evidence/review/probe-batch42.mjs
```

**放行建议：可以放行本批**（48 形状抽样与边界锚定通过、全量稳定 139/139、自证 0）；未覆盖项按上表排期。
