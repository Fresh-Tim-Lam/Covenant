# 独立评审报告：P0-1 表格复验（147 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 139/139（48 形状）→ 新增 P0-1 表格 S139–S146 → **本轮 147/147，核心单元格编辑与四类映射独立 DOM 复验通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake45-2026-12-13/report.json`、`retake45-2026-12-13-b/report.json`。
- 两次均 **147/147 passed / 2347 步**，`pageErrors=0`，无 failure 截图；S139–S146、S103/V20/S105/S106/S107/S108/S104/S125–S130/S109–S116/S133–S138 与 S1–S146 无回归。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、核心表格验证（探针 `probe-batch43.mjs` / `-result.json`，只读 DOM/SVG + 数据）

### S139 单元格编辑
真实工具栏创建 table（两击 (120,100)→(540,280)）→双击单元格：编辑窗标题「编辑单元格 2,1」、预填为空；输入"订单号"并保存后：
- 该格 DOM 文本出现"订单号"，其它 8 格仍为空；
- 数据 `table.cells=[{row_index:2,col_index:1,text:{text:"订单号"}}]`，节点宽度 **420 前后不变**；
- 再次双击同格，输入框回显"订单号"。
**通过**。

### S143 四类默认映射
| 类型 | 默认列数（col_sizes.length） | 行数 |
|---|---|---|
| table | 3 | 3 |
| table_uml | 2 | 3 |
| table_er | 3 | 3 |
| combined_fragment | 2 | 3 |

与预期 3/2/3/2 一致，**通过**。

### S144 导出保留
导出 JSON 的 `table.cells` 原样含"导出格"，**通过**。

### S140–S146
行列增删、合并/取消/相邻拒绝、列宽属性窗、旧数据迁移、undo/锁定/删除、移动/缩放/连线由两次全量 S140–S146 覆盖，均通过。

探针两次构造问题（取消按钮 selector 改为 Escape、列数读 `col_sizes.length` 而非 `cols`）已修正，非产品缺陷。

## 三、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| 列宽拖拽 | 仅属性窗改列宽（S142），未测拖拽列边界改宽 | **已知未做，排期** |
| 单元格样式 UI | 单元格级字体/颜色/对齐 UI 未做 | **已知未做，排期** |
| cells.children | 仅顶层 cells 文本，未覆盖 children 结构 | **已知未做，排期** |
| 单元格锚定 | 单元格作为连线锚点目标未测 | **已知未做，排期** |
| 专属语义 P1 | UML/ER/fragment 的专属语义（字段类型/关系/片段类型）为 P1 | **排期** |
| G6 / G7 | 排期项 | **排期**，不阻塞本批 |
| S4–S7 | 数据结算 / junction 同源 / 性能 memo / u 语义 | **排期**，不阻塞本批 |

以上为已知未覆盖、不阻塞本批放行。

## 四、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake45-2026-12-13{,-b}
node board-reference/evidence/review/probe-batch43.mjs
```

**放行建议：可以放行本批**（单元格编辑/四类映射/导出保留通过、全量稳定 147/147、自证 0）；未覆盖项按上表排期。
