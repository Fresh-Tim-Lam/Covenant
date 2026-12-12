# 独立评审报告：pending 段吸附预览 + 三路径统一（113 场景，V19 稳定化后）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 112/112 → 新增 S103，首轮 1/4 全量因 V19a/V19b 时序 flake 失败 → 稳定化后 **4/4 全量 113/113**。
> 写域：`scenarios/`（仅 V19a/V19b 稳定化）与 `evidence/review/`；未改源码、未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- **稳定化后四次全量**：`retake36-2026-12-12`、`-b`、`-c`、`-d` 均 **113/113 passed / 1520 步**，`pageErrors=0`，无 failure 截图。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。
- S1–S112 无回归（S101/S102/S98/S99/S100/S97/S93/S91/S92/S94/S95/S96/S87/S88/S89/S22/V14/V18/V19）。

## 二、S103 用户重点（DOM-only 真实验证，`probe-batch33.mjs` / `-result.json`）

同一候选点 (400,500) 在宿主线 h 可见段上：

| 状态 | `.snap-mark` class | 坐标 | halo |
|---|---|---|---|
| armed | snap-mark | (400,500) | snap-halo |
| pending | snap-mark | (400,500) | snap-halo |
| hand | snap-mark | (400,500) | snap-halo |

- 三路径 **同 class、同 halo、坐标差 0px**；pending 预览到宿主可见 `d` 距离 **0px**；点击完成写 `seg_ref={h,u:.5}` 且 `.cross-mark.solid` 在 (400,500)。
- 用户反馈的"pending 段上预览不显示 / 没复用"未复现。

## 三、V19a/V19b 稳定化（单列）

### 改法（只改剧本，未改产品）
- **V19a**：`__open(dir)` 中先 `if (connectorTool.state()!=='idle') connectorTool.exit()`，再 `setMode('select')`→`selectOnly('A')`→`showToolbarForSelection()`→摆按钮；每轮 `eval` 后加 `wait 120ms` + `assertVisible(#node-toolbar button[data-action=connect])` 才点击；Escape 后也加 120ms 等待。失败步骤"按钮不可见导致 click 超时"消除。
- **V19b**：`__open()` 同样显式退出连线态并等待；每次点击完成 B 后加 `wait 180ms` 结算，读 pendingStart 前再 `wait 150ms`，并在工具栏点击前 `assertVisible`。失败步骤"第 2 次避开 .5 断言"消除。
- 步骤数 V19a 19→30、V19b 15→26；未引入重试次数上限之外的逻辑（实际 0 次重试）。

### 稳定化前 / 后结果
| 阶段 | 全量轮次 | 结果 |
|---|---|---|
| 前 | retake35 ×4 | 111/113、113/113、113/113、113/113（V19a 1/6 单跑失败；V19b 全量偶发 1 次） |
| 后 | retake36 ×4 | **113/113 ×4**，无偶发 |

- 归因维持：测试侧 setup/结算时序 flake，不是产品逻辑回归；稳定化后 4 次无偶发。

## 四、剩余 P1 缺口（S4–S7 未做）

1. S4 数据结算：宿主删除/属性改动/undo 后 `degradeBrokenSegRefs` 未验证。
2. S5 junction 同源：含 seg_ref 汇入点的计数/实心判定未与可见 d 一致性验证。
3. S6 性能 memo：长链/多条绑定重路由的缓存与性能未测。
4. S7 u 语义：跨段拆分后 u 的语义稳定性未测。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake36-2026-12-12{,-b,-c,-d}
node board-reference/evidence/review/probe-batch33.mjs
```

**放行建议：可以放行本批**（S103 三路径 PASS、全量稳定 4/4 113/113、自证 0）。
