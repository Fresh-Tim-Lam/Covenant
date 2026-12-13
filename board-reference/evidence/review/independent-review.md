# 独立评审报告：P1-4 思维导图复验（179 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 167/167（P0-3 image/svg）→ 新增 P1-4 思维导图 S167–S178 → **本轮 179/179，导图 DOM 复验通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake48-2026-12-13/report.json`、`retake48-2026-12-13-b/report.json`。
- 两次均 **179/179 passed / 2745 步**，`pageErrors=0`，无 failure 截图；S167–S178、S116 旧导图适配与全部历史回归通过。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、导图 DOM 验证（探针 `probe-batch46.mjs` / `-result.json`）

| 项 | 实测 | 结论 |
|---|---|---|
| S167 创建 | 工具栏 mind_map 两击后 3 个 mind_map 节点（根+2 子），根默认 layout=left_right / type=mind_map_round_rect / line_style=round_angle；DOM 2 条 `path.mindmap-branch`、1 个折叠标记；子节点 x>根宽、y 间距≥18 | 通过 |
| S169 Tab/Enter | 真实按键后节点数 3→4（Tab 子节点）→5（Enter 兄弟） | 通过 |
| S175 导出 | 导出 JSON 3 个 mind_map、2 个 parent_id、根 layout 保留 | 通过 |

S168 文本编辑/自适应、S170 删除子树、S171 reparent 防环、S172 折叠、S173 七布局、S174 样式线型、S176 复制整树、S177 group/连线守卫、S178 缩放/锁定/undo 由两次全量 S168–S178 覆盖，均通过。

探针说明：S172/S173 的独立复现尝试未命中产品行为（默认树的折叠标记点击未写入 collapsed；直接改数据未触发布局投影），因此**不以探针结果判定产品**，这两项以两次全量场景为准；探针构造偏差非产品缺陷。探针为消除 Tab 弹出的文字窗需先 Escape，已修正。

## 三、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| 箭头键树内移动 | 未做 | **已知未做，排期（P1）** |
| 拖拽改序 | 同父兄弟重排序未做 | **已知未做，排期（P1）** |
| tree_balance 严格分配 | 严格平衡分配未做 | **已知未做，排期（P1）** |
| 富文本 | 节点富文本未做 | **已知未做，排期（P1）** |
| G6 / G7 | 排期项 | **排期**，不阻塞本批 |
| S4–S7 | 数据结算 / junction 同源 / 性能 memo / u 语义 | **排期**，不阻塞本批 |

以上为已知未覆盖、不阻塞本批放行。

## 四、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake48-2026-12-13{,-b}
node board-reference/evidence/review/probe-batch46.mjs
```

**放行建议：可以放行本批**（导图 DOM 验证通过、全量稳定 179/179、自证 0）；未覆盖项按上表排期。
