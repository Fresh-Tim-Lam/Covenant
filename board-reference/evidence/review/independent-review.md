# 独立评审报告：10 类复杂节点复验（133 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 125/125（分段文本）→ 新增 10 类节点 S109–S116 → **本轮 133/133，10 类节点独立 DOM 复验全通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake43-2026-12-12/report.json`、`retake43-2026-12-12-b/report.json`。
- 两次均 **133/133 passed / 1990 步**，`pageErrors=0`，无 failure 截图；S109–S116、S103/V20/S105/S106/S107/S108/S104/S125–S130 与 S1–S132 无回归；S1 工具栏计数已含新增类型。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、10 类节点独立 DOM 复验（探针 `probe-batch41.mjs` / `-result.json`）

每类真实从左侧工具栏点选后两击画布创建，只读 DOM/SVG 与数据判 type、可见尺寸、SVG 结构、双击改文字、删除：

| 类型 | type | 可见 | SVG 子元素数 | 文字改为"测试" | 删除后 |
|---|---|---|---|---|---|
| table | table | 是 | 7（行列线/单元格） | 是 | 0 |
| group | group | 是 | 3（容器+标题） | 是 | 0 |
| table_uml | table_uml | 是 | 6 | 是 | 0 |
| table_er | table_er | 是 | 7 | 是 | 0 |
| image | image | 是 | 4（占位） | 是 | 0 |
| svg | svg | 是 | 4（占位） | 是 | 0 |
| life_line | life_line | 是 | 3（竖线） | 是 | 0 |
| activation | activation | 是 | 1（激活块 rect） | 是 | 0 |
| combined_fragment | combined_fragment | 是 | 3（标签框） | 是 | 0 |
| mind_map | mind_map | 是 | 14（分支） | 是 | 0 |

**10/10 通过**。连线、拖动/缩放由 S109–S116 在两次全量中覆盖。探针一次阈值过严（要求 activation ≥2 个 SVG 子元素，实际激活块为 1 个 rect）已按"可见即可"修正，非产品缺陷。

## 三、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| **table 单元格级编辑** | 表格仅验证整体文字；单元格内容逐格编辑/增删行列未做 | **已知未做，排期**（用户明确关注，建议下批优先） |
| G6 | 排期项（本次未新增场景覆盖） | **排期**，不阻塞本批 |
| G7 | 排期项（项目层另有"泳道轴向/顺序"未做记录） | **排期**，不阻塞本批 |
| S4 | 数据结算：`degradeBrokenSegRefs` 在属性改动/undo 后 | **排期** |
| S5 | junction 同源：含 seg_ref 汇入点的计数/实心判定与可见 d 一致性 | **排期** |
| S6 | 性能 memo：长链/多条绑定重路由的缓存与性能 | **排期** |
| S7 | u 语义：跨段拆分后 u 的语义稳定性 | **排期** |

以上为已知未覆盖、不阻塞本批放行。

## 四、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake43-2026-12-12{,-b}
node board-reference/evidence/review/probe-batch41.mjs
```

**放行建议：可以放行本批**（10 类节点全通过、全量稳定 133/133、自证 0）；table 单元格级编辑按上表排期。
