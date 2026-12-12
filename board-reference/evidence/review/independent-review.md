# 独立评审报告：段绑定垂直插入复验（112 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 110/110（S97 判据已修）→ 新增 S101/S102 → **本轮 112/112 绿，两项用户重点 DOM-only 真实验证通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake34-2026-12-12/report.json`、`retake34-2026-12-12-b/report.json`。
- 两次均 **112/112 passed / 1476 步**，`pageErrors=0`，retake34 目录无 failure 截图；S1–S100 无回归（S97/S98/S99/S100/S93/S91/S92/S94/S95/S96/S87/S88/S89/S22/V14/V18/V19 全绿）。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**（S97 修复保持）。

## 二、用户重点：垂直插入（探针 `probe-batch31.mjs` / `-result.json`）

判据只读 DOM `.connector-line` 的 `d`（自写折线解析）与端点数据，未调任何被测几何函数。

### S101 三处落点
真实把子线端点绑到宿主水平段的近端 (250,540)、中点 (400,540)、近另一端 (550,540)：

| 落点 | 首段方向 dot | 首段长 | 与宿主共线 | 端点距宿主可见 d |
|---|---|---|---|---|
| (250,540) | **0** | 20px | 否 | 0px |
| (400,540) | **0** | 20px | 否 | 0px |
| (550,540) | **0** | 20px | 否 | 0px |

真实拖动宿主端点元素 B (+70,-50) 后重测三条：dot 仍全为 **0**、段长 20px、不共线、端点仍在宿主可见 d 上。用户反馈的"靠近端点 A 的那段与宿主段重合"未复现。

### S102 三条子线绑同一宿主段
三个绑定点 (260,540)/(410,540)/(560,540)：每条首段 dot=0、长 20px、不共线；绑定点两两间距 **150px ≥8**，三点互不重叠。

## 三、剩余 P1 缺口（S4–S7 未做）

1. **S4 数据结算**：宿主删除/属性改动/undo 后 `degradeBrokenSegRefs` 未验证（V6 仅覆盖删除）。
2. **S5 junction 同源**：含 seg_ref 汇入点的计数/实心判定未与可见 d 做一致性验证。
3. **S6 性能 memo**：长链/多条绑定重路由的缓存与性能未测。
4. **S7 u 语义**：跨段拆分后 u 的语义稳定性未测。

## 四、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake34-2026-12-12
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake34-2026-12-12-b
node board-reference/evidence/review/probe-batch31.mjs
```

**放行建议：可以放行本批**；S4–S7 P1 另排期。
