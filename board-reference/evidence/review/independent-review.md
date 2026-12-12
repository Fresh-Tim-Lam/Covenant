# 独立评审报告：G11 复制/粘贴判定统一复验（116 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 115/115（click/hand 双路径一致）→ G11 统一 copyGuard → **本轮 116/116，复制/粘贴三入口文案与判定完全一致**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake40-2026-12-12/report.json`、`retake40-2026-12-12-b/report.json`。
- 两次均 **116/116 passed / 1615 步**，`pageErrors=0`，无 failure 截图；S1–S115 无回归（V18/V18b、S87/S88/S103/S105/V20 均绿）。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、S104 复制/粘贴文案一致性（探针 `probe-batch38.mjs` / `-result.json`）

只读 DOM `#toast` 文本与节点数，真实操作五条路径：

| 路径 | toast | 节点数 |
|---|---|---|
| 自由端连线 → 工具栏复制 | 不能复制：连线端点未完全固定在元素上（自由端/段绑定），已拒绝整批 | 5（不变） |
| 自由端连线 → 右键复制 | 同上 | 5 |
| seg_ref 连线 → 工具栏复制 | 同上 | 5 |
| seg_ref 连线 → 右键复制 | 同上 | 5 |
| 旧剪贴板（含自由端/seg_ref）→ 右键粘贴 | 同上 | 5 |

五条路径 **toast 文本完全相同**、节点数均不变；统一文案包含"不能复制：连线端点未完全固定在元素上（自由端/段绑定），已拒绝整批"。

## 三、回归

- V18/V18b、S87/S88/S103/S105/V20 与其余 S1–S115 场景在两次全量中均通过。

## 四、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| G6 | 排期项（本次未新增场景覆盖） | **排期**，不阻塞本批（按 Lead 指令保留） |
| G7 | 排期项（本次未新增场景覆盖；项目层另有"泳道轴向/顺序"未做记录） | **排期**，不阻塞本批 |
| S4 | 数据结算：宿主删除/属性改动/undo 后 `degradeBrokenSegRefs` 未验证 | **排期**（V6 仅覆盖删除） |
| S5 | junction 同源：含 seg_ref 汇入点的计数/实心判定未与可见 d 做一致性验证 | **排期** |
| S6 | 性能 memo：长链/多条绑定重路由的缓存与性能未测 | **排期** |
| S7 | u 语义：跨段拆分后 u 的语义稳定性未测 | **排期** |

上述均为**已知未覆盖、不阻塞本批放行**；本批结论只覆盖已实现并验证的 G11 复制/粘贴统一与既有 116 场景。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake40-2026-12-12{,-b}
node board-reference/evidence/review/probe-batch38.mjs
```

**放行建议：可以放行本批**（复制/粘贴五路径文案与判定统一、全量稳定 116/116、自证 0）；未覆盖项按上表排期。
