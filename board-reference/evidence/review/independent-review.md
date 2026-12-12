# 独立评审报告：P0-2 group 归属/成组复验（157 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 147/147（P0-1 表格）→ 新增 P0-2 group S147–S156 → **本轮 157/157，成组/移动/解组/导出独立 DOM 复验通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake46-2026-12-13/report.json`、`retake46-2026-12-13-b/report.json`。
- 两次均 **157/157 passed / 2449 步**，`pageErrors=0`，无 failure 截图；S147–S156、归属场景 S109/S10/S18/S38/S43/S48 与 S103/V20/S105–S108/S104/S125–S130/S109–S116/S133–S138/S139–S146/S1–S146 无回归。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、核心 group 验证（探针 `probe-batch44.mjs` / `-result.json`，只读 DOM/SVG + 数据）

### S147 成组 + undo
真实 Ctrl+G 后：group 节点存在，bbox=(100,100,280,220)、z=0；三成员 `parent_id` 全指向该组；DOM 组可见且 `.group-member-outline` 恰 3 个；成员世界坐标前后 <1px 不变。Ctrl+Z 一步还原：group 消失、三成员 `parent_id` 全空。**通过**。

### S148 移动
真实拖动组 (+260,+360)，两个成员世界坐标均同步位移 <1px 误差。**通过**。

### S150 解组
解组后 group 节点消失、`parent_id` 节点数 0。**通过**。

### S155 导出
导出 JSON 含 group 节点，且 2 个成员保留 `parent_id`。**通过**。

### S149/S151–S154/S156
拖入/拖出 0.5 门槛、嵌套深度 5 拒绝、删除级联/单成员保留、Ctrl+D 子树复制、成员优先/锁定级联/z 同步、与 section 共存，由两次全量 S149/S151–S154/S156 覆盖，均通过。

## 三、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| 成员列表 UI | 组属性窗成员列表未做 | **已知未做，排期（P1）** |
| 组折叠/展开 | 折叠态与成员显隐未做 | **已知未做，排期（P1）** |
| 连线随组改写 | 组内成员连线在成组/移动后的关系改写未测 | **已知未做，排期（P1）** |
| life_line 接线 | 生命线类节点与组的接线未测 | **已知未做，排期（P1）** |
| 组粘贴 | 复制组后粘贴行为未测 | **已知未做，排期（P2）** |
| G6 / G7 | 排期项 | **排期**，不阻塞本批 |
| S4–S7 | 数据结算 / junction 同源 / 性能 memo / u 语义 | **排期**，不阻塞本批 |

以上为已知未覆盖、不阻塞本批放行。

## 四、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake46-2026-12-13{,-b}
node board-reference/evidence/review/probe-batch44.mjs
```

**放行建议：可以放行本批**（成组/移动/解组/导出通过、全量稳定 157/157、自证 0）；未覆盖项按上表排期。
