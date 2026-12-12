# 独立评审报告：连线分段文本复验（125 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 119/119（文字/箭头/外点）→ 新增 S125–S130 → **本轮 125/125，用户核心需求"一段一文字"通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake42-2026-12-12/report.json`、`retake42-2026-12-12-b/report.json`。
- 两次均 **125/125 passed / 1755 步**，`pageErrors=0`，无 failure 截图；S103/V20/S105/S106/S107/S108/S104 与 S1–S124 无回归。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、用户核心：S125 分段文本（探针 `probe-batch40.mjs` / `-result.json`）

判据只读 DOM `.connector-segment-text`（textContent、x/y、getBBox）与数据/导出 JSON。

- 一条线由别线锚定落点分成两段，设 `segment_texts=[{u:0,text:"前段"},{u:.5,text:"后段"}]` 后，**两段文字都可见**：前段 (440,332) 29×19px、后段 (440,348) 30×19px，各自在段中点附近、不裁剪。
- 双击前段文字：编辑窗标题「编辑文字 · 第 1 段（共 1 段）」、输入框回显"前段"；改为"前段改"后可见文字同步更新，导出 JSON 的 `segment_texts` 原样保留两条目。
- 用户反馈"一条线被锚点分成两部分、各显示自己的文字、编辑窗口显示对应段"**已实现**。

## 三、S126–S130（同探针 + 两次全量）

| 项 | 实测 | 结论 |
|---|---|---|
| S126 段迁移 | 加折点后 `segment_texts=[{u:.5,text:"中段"}]` 仍显示、数据 u 不变 | 通过 |
| S127 空文本/锁定 | 清空后条目数 0；锁定线双击 toast「连线已锁定，先解锁再编辑」 | 通过 |
| S128 持久化 | 导出原样含 u/text（复制/导入/undo 场景在两次全量中通过） | 通过 |
| S129 外点关闭 | 段编辑窗点外关闭，数据 JSON 前后字节一致（零写入） | 通过 |
| S130 整线+分段 | 无分段时显示整线标签；有分段时显示段文本且整线标签隐藏（Q1=A 条件切换） | 通过 |

## 四、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| G6 | 排期项（本次未新增场景覆盖） | **排期**，不阻塞本批 |
| G7 | 排期项（项目层另有"泳道轴向/顺序"未做记录） | **排期**，不阻塞本批 |
| S4 | 数据结算：宿主删除/属性改动/undo 后的 `degradeBrokenSegRefs` | **排期** |
| S5 | junction 同源：含 seg_ref 汇入点的计数/实心判定与可见 d 一致性 | **排期** |
| S6 | 性能 memo：长链/多条绑定重路由的缓存与性能 | **排期** |
| S7 | u 语义：跨段拆分后 u 的语义稳定性（S126 只覆盖折点增减 u 不变） | **排期** |

以上为已知未覆盖、不阻塞本批放行。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake42-2026-12-12{,-b}
node board-reference/evidence/review/probe-batch40.mjs
```

**放行建议：可以放行本批**（用户核心需求通过、全量稳定 125/125、自证 0）；未覆盖项按上表排期。
