# 独立评审报告：G3 彻底收敛复验（115 场景，S105 hand 扩展）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 115/115（S105 click 四类一致）→ S12 扩展 hand 路径 → **本轮 115/115，click 与 hand 双路径四类候选均一致**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake39-2026-12-12/report.json`、`retake39-2026-12-12-b/report.json`。
- 两次均 **115/115 passed / 1591 步**，`pageErrors=0`，无 failure 截图；S1–S114 无回归。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、核心：S105 双路径 × 四类候选

判据只读拖拽/悬停中捕获的 `.snap-mark` DOM data 与提交后的端点记录、可见路径末点。

### click 路径（探针 `probe-batch36.mjs` / `-result.json`，最终构建重跑）
元素框→`attached_object{B,right}`、连线段→`seg_ref{h,u:.5}`、自由端点→`position(650,400)`、分区容器→`attached_object{S,top}`；四类 record 的 kind/target/side|u 与点击前预览一致，落点差 **0px**。

### hand 路径（探针 `probe-batch37.mjs` / `-result.json`，新增核心）
真实拖动连线端点分别吸附四类候选，松手前捕获 `.snap-mark` DOM，松手后读取 record：

| 候选 | 拖拽中预览 | 写入 record | 可见末点距预览 |
|---|---|---|---|
| 元素框 B | element/B/right (620,240) | `attached_object{B,right,.5}` | **0px** |
| 连线段 h | segment/h/u=.5 (400,300) | `seg_ref{h,u:.5}` + position | **0px** |
| 自由端点 ep | endpoint/ep (650,400) | `position=(650,400)` | **0px** |
| 分区容器 S | container/S/top (250,420) | `attached_object{S,top,.5}` | **0px** |

四类 `consistent=true`，说明 hand 路径也真正复用同一预览/提交判定，用户担心的"hand 与 click 不一致"未复现。

## 三、回归

- V20 矩阵（`probe-batch34.mjs` 重跑）：12 格仍同 class、同 data-kind、同 target、坐标差 0px。
- S103（`probe-batch33.mjs` 重跑）：pending 段预览、三路径一致、点击完成 seg_ref + 实心交点，通过。
- S83/S88（`probe-batch35.mjs`）：拖动 12 帧 `d` 12 个不同值，末帧与提交端点误差 0px，松手无临时路径残留、主渲染恒 1 条正式线。
- S101/S102/S98/S99/S100/S97/S93/S91/S92/S94/S95/S96/S87/S88/S89/S22/V14/V18/V19 两次全量均通过。

## 四、剩余 P1 缺口（S4–S7 未做）

1. S4 数据结算：宿主删除/属性改动/undo 后 `degradeBrokenSegRefs` 未验证。
2. S5 junction 同源：含 seg_ref 汇入点的计数/实心判定未与可见 d 做一致性验证。
3. S6 性能 memo：长链/多条绑定重路由的缓存与性能未测。
4. S7 u 语义：跨段拆分后 u 的语义稳定性未测。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake39-2026-12-12{,-b}
node board-reference/evidence/review/probe-batch36.mjs
node board-reference/evidence/review/probe-batch37.mjs
node board-reference/evidence/review/probe-batch34.mjs
node board-reference/evidence/review/probe-batch33.mjs
node board-reference/evidence/review/probe-batch35.mjs
```

**放行建议：可以放行本批**（click/hand 双路径四类一致、全量稳定 115/115、自证 0）。
