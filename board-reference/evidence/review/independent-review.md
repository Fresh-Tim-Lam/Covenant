# 独立评审报告：点击完成路径收敛 S105 复验（115 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 114/114（V20 12 格矩阵）→ 新增 S105/S11 收敛 → **本轮 115/115，四类候选点击完成与预览 DOM 完全一致**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake38-2026-12-12/report.json`、`retake38-2026-12-12-b/report.json`。
- 两次均 **115/115 passed / 1579 步**，`pageErrors=0`，无 failure 截图；S1–S114 无回归（S101/S102/S98/S99/S100/S97/S93/S91/S92/S94/S95/S96/S87/S88/S89/S22/V14/V18/V19）。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、核心：S105 点击完成一致性（探针 `probe-batch36.mjs` / `-result.json`）

真实 pending（点连线工具→点 A）后依次移到四类候选，先读 `.snap-mark` 的 `data-kind/data-target-id/data-side/data-u/data-x/data-y`，再真实点击读取新连线端点记录与可见路径末点：

| 候选 | 预览 data | 写入 record | 可见末点距预览 |
|---|---|---|---|
| 元素框 B | element / B / right / (620,240) | `attached_object={B,right,.5}` | **0px** |
| 连线段 h | segment / h / u=0.5 / (400,300) | `seg_ref={h,u:.5}` + position (400,300) | **0px** |
| 自由端点 ep | endpoint / ep / (650,400) | `position=(650,400)`（自由端点） | **0px** |
| 分区容器 S | container / S / top / (250,420) | `attached_object={S,top,.5}` | **0px** |

四类全部满足"record 与点击前预览 DOM 的 kind/target/side|u 一致、落点差 ≤0.5px"。

## 三、回归

- **V20 矩阵**（`probe-batch34.mjs` 最终构建重跑）：4 类候选 × armed/pending/hand 12 格仍全部同 class、同 `data-kind`、同 `data-target-id`、坐标差 0px。
- **S103**（`probe-batch33.mjs` 重跑）：pending 段预览、点击完成 seg_ref + 实心交点、三路径一致，全通过。
- S83/S88、S101/S102/S98/S99/S100/S97/S93/S91/S92/S94/S95/S96/S87/S88/S89/S22/V14/V18/V19 在两次全量中均通过。

## 四、剩余 P1 缺口（S4–S7 未做）

1. S4 数据结算：宿主删除/属性改动/undo 后 `degradeBrokenSegRefs` 未验证。
2. S5 junction 同源：含 seg_ref 汇入点的计数/实心判定未与可见 d 做一致性验证。
3. S6 性能 memo：长链/多条绑定重路由的缓存与性能未测。
4. S7 u 语义：跨段拆分后 u 的语义稳定性未测。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake38-2026-12-12{,-b}
node board-reference/evidence/review/probe-batch36.mjs
node board-reference/evidence/review/probe-batch34.mjs
node board-reference/evidence/review/probe-batch33.mjs
```

**放行建议：可以放行本批**（S105 四类一致性通过、全量稳定 115/115、自证 0）。
