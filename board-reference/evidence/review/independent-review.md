# 独立评审报告：预览渲染统一 + V20 三路径矩阵（114 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 113/113（V19 稳定化后）→ 新增 V20/S10 统一 → **本轮 114/114，V20 12 格 DOM 矩阵全通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake37-2026-12-12/report.json`、`retake37-2026-12-12-b/report.json`。
- 两次均 **114/114 passed / 1552 步**，`pageErrors=0`，无 failure 截图；S1–S113 无回归（S101/S102/S98/S99/S100/S97/S93/S91/S92/S94/S95/S96/S87/S88/S89/S22/V14/V18/V19）。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、用户重点防线：V20 三路径矩阵（探针 `probe-batch34.mjs` / `-result.json`）

真实鼠标在 4 类候选 × armed/pending/hand 三状态下各采样一次，**只读 DOM** `.snap-mark` 的 `class`、`data-kind`、`data-target-id`、`data-side`、`data-u`、坐标与 `.snap-halo`：

| 候选 | 三状态 data-kind | data-target-id | 坐标 | class/halo | 最大坐标差 |
|---|---|---|---|---|---|
| 元素框 B | element ×3 | B ×3 | (620,240) | 一致 | **0px** |
| 连线段 h | segment ×3 | h ×3（u=0.5） | (400,300) | 一致 | **0px** |
| 自由端点 ep | endpoint ×3 | ep ×3 | (650,400) | 一致 | **0px** |
| 分区容器 S | container ×3 | S ×3（side=top） | (250,420) | 一致 | **0px** |

12/12 格全部满足"同 class 集合、同 data-kind、同 target-id、坐标差 ≤0.5px"，且每格 `.snap-mark` 数量均为 1、halo 存在。用户担心的"看起来统一其实没统一"未复现。

## 三、S103 / S83 / S88 回归

- **S103**（`probe-batch33.mjs` 最终构建重跑）：armed/pending/hand 同 class、同坐标 0px；pending 预览到宿主可见 `d` 距离 0；点击完成写 `seg_ref(h,u=.5)` + solid 交点。
- **S83/S88**（`probe-batch35.mjs`）：拖动端点 12 帧，可见路径 `d` 得到 **12 个不同值**；末帧端点 (500,480) 与提交后端点 (500,480) **误差 0px**；拖拽中 `#cvn-temp` 路径最多 1 条，松手后 0 条；主渲染始终只有 1 条正式线（被拖线临时剔除未造成重复/残留）。
- 探针中一次构造问题（拖拽中主渲染路径缺失时应读 `#cvn-temp`；S103 前需重置模式）已修正，非产品缺陷。

## 四、G12 行为侧

绑定端点跟随宿主线、移动不漂移在 S87/S90/S91/S94/S96/S100 中均通过；代码侧 grep 由 Lead/engineering-expert 负责，本报告只覆盖行为。

## 五、剩余 P1 缺口（S4–S7 未做）

1. S4 数据结算：宿主删除/属性改动/undo 后 `degradeBrokenSegRefs` 未验证。
2. S5 junction 同源：含 seg_ref 汇入点的计数/实心判定未与可见 d 做一致性验证。
3. S6 性能 memo：长链/多条绑定重路由的缓存与性能未测。
4. S7 u 语义：跨段拆分后 u 的语义稳定性未测。

## 六、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake37-2026-12-12{,-b}
node board-reference/evidence/review/probe-batch34.mjs
node board-reference/evidence/review/probe-batch33.mjs
node board-reference/evidence/review/probe-batch35.mjs
```

**放行建议：可以放行本批**（V20 12 格矩阵全通过、全量稳定 114/114、自证 0）。
