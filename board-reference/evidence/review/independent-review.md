# 独立评审报告：自环/段间距/避障/绑定端点一致性复验（110 场景，含 S97 判据修复）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：seg_ref 终验 106/106 → 新增 S97–S100 → **本轮 110/110 绿，四项 DOM-only 真实验证通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行（附一处自证回归提示）**

- 独立取证（两次）：`board-reference/evidence/review/retake32-2026-12-11/report.json`、`retake32-2026-12-11-b/report.json`。
- 两次均 **110/110 passed / 1448 步**，`pageErrors=0`，retake32 目录无 failure 截图；S1–S96 无回归（S93/S91/S92/S94/S95/S96/S87/S88/S89/S22/V14/V18/V19 均绿）。

## 二、四项 DOM-only 真实验证（探针 `probe-batch30.mjs` / `-result.json`）

判据只读 DOM `.connector-line` 的 `d`（自写 `[ML]` 折线解析）与端点 JSON：

| 项 | 实测 | 结论 |
|---|---|---|
| S97 自环 | 真实点连线工具→A→A：连线数 1，两端 attached A，side=right/left 不同，可见 d 含 **7 个 L 段**；真实移动 A 后可见 d 改变；删 A 后连线数 0 | 通过 |
| S98 段最小间距 | 3 条近平行线 + 1 条下线：非共端平行段最小间距 **16px**（≥8）；真实拖动 B 重路由后仍 **16px** | 通过 |
| S99 避障 | 真实创建 A→B 连线并拖动障碍 C 12 帧：进入普通元素 bbox 的帧数 **0**，最大命中 0 | 通过 |
| S100 绑定端点一致性 | 绑定后 `seg_ref={host,u=.375}`；子线可见 d 末点 (400,240) 距宿主可见 d **0px**；cross-mark 恰有 1 个 solid 在同坐标 | 通过 |

## 三、自证检查：**0 命中（S97 判据瑕疵已修）**

- 首轮发现 `97-self-loop.json` 第 19 行用 `BR.render.connectorGeometry(c,BR.data.board).d` 断言（`d===g.d`），系 S8 清零后新增剧本带回。
- 已修：在 S97 的 `goto` 后加入与 S8 相同的 DOM-only `__geo(id)` 助手；第 17 步记录 `__d0=__geo(c.id).d`；第 19 步改为 `__geo(window.__cid)`，断言"两端仍 attached A + 可见 d 存在且相对移动前改变 + L 段≥3"。
- 复检 grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。
- 复核 `retake33-2026-12-11/report.json`：**110/110 passed**，`pageErrors=0`，S97 由 12 步变 13 步全绿；行为侧结论不变，瑕疵已消除。

## 四、剩余 P1 缺口（S4–S7 未做）

1. **S4 数据结算**：宿主删除/属性改动/undo 后 `degradeBrokenSegRefs` 未验证（V6 仅覆盖删除）。
2. **S5 junction 同源**：含 seg_ref 汇入点的计数/实心判定未与可见 d 做一致性验证。
3. **S6 性能 memo**：长链/多条绑定重路由的缓存与性能未测。
4. **S7 u 语义**：跨段拆分后 u 的语义稳定性未测。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake32-2026-12-11
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake32-2026-12-11-b
node board-reference/evidence/review/probe-batch30.mjs
```

**放行建议**：可以放行——行为侧与判据侧均已达标（自证 0 命中、110/110 绿）。
