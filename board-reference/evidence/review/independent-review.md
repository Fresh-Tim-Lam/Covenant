# 独立评审报告：连线文字/箭头编辑/外点关闭复验（119 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 116/116（复制/粘贴统一）→ 新增 S106–S108 → **本轮 119/119，三项用户反馈均通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake41-2026-12-12/report.json`、`retake41-2026-12-12-b/report.json`。
- 两次均 **119/119 passed / 1671 步**，`pageErrors=0`，无 failure 截图；S103/V20/S105/S104 与 S1–S118 无回归。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、三项用户反馈（探针 `probe-batch39.mjs` / `-result.json`，只读 DOM/SVG/数据）

### S106 连线文字（bug）
真实双击线 → 输入"设计说明" → 确定：线上出现 `.connector-text`，文本 "设计说明"，尺寸 56×19px（不裁剪），坐标 (300,200) 位于直线 (200,200)–(600,400) 可见路径上；再次双击输入框回显 "设计说明"；导出 JSON `text.text` = "设计说明"。**通过**。

### S107 箭头编辑
真实打开属性窗：起点/终点箭头下拉各 14 项；选择 `empty_triangle_arrow` 后 SVG marker 从 `url(#arrow-triangle_arrow)` 实时变为 `url(#arrow-empty_triangle_arrow)`；**取消**后数据与 marker 回滚为 `triangle_arrow`；**确定**后数据 `arrow_style=empty_triangle_arrow`、导出 JSON 保留、marker 与预览一致。**通过**。

### S108 外点关闭
属性窗点内部 → 仍打开；点画布空白 (900,550) → 关闭；重新打开改 fill 后按 Esc → 关闭且数据未改（`transparent`）。**通过**。

## 三、回归

S103/V20/S105/S104 及 S1–S118 在两次全量中均通过。

## 四、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| G6 | 排期项（本次未新增场景覆盖） | **排期**，不阻塞本批 |
| G7 | 排期项（项目层另有"泳道轴向/顺序"未做记录） | **排期**，不阻塞本批 |
| S4 | 数据结算：宿主删除/属性改动/undo 后的 `degradeBrokenSegRefs` | **排期**（V6 仅覆盖删除） |
| S5 | junction 同源：含 seg_ref 汇入点的计数/实心判定与可见 d 一致性 | **排期** |
| S6 | 性能 memo：长链/多条绑定重路由的缓存与性能 | **排期** |
| S7 | u 语义：跨段拆分后 u 的语义稳定性 | **排期** |

以上为已知未覆盖、不阻塞本批放行；本结论只覆盖已验证的 S106–S108 与既有 119 场景。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake41-2026-12-12{,-b}
node board-reference/evidence/review/probe-batch39.mjs
```

**放行建议：可以放行本批**（三项用户反馈通过、全量稳定 119/119、自证 0）；未覆盖项按上表排期。
