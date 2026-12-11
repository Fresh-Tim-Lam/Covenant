# 独立评审报告：seg_ref 整改终验（S93 修复后，106 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：S8 自证清零、S93 真实拖拽转红（产品 bug）→ S93 修复 → **本轮终验 106/106 绿，六项 DOM-only 真实交互全通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**（S93 产品 bug 已修，自证判据保持清零）

- 独立取证（两次）：`board-reference/evidence/review/retake31-2026-12-11/report.json`、`retake31-2026-12-11-b/report.json`。
- 两次均 **106/106 passed / 1400 步**，`pageErrors=0`，retake31 目录无 failure 截图；S1–S90 无回归（S87/S90/S22/V14/V18/V19 均绿）。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**（S8 改造成果保持）。

## 二、S93 关键复验（探针 `probe-batch29.mjs` / `-result.json`）

真实鼠标拖 B 端点到 A 可见段上的三个落点（首段中点 (175,300)、最长段中点 (250,400)、末段中点 (325,500)）：

| 落点 | 拖拽中高亮 | 松手后 B 可见 d | 端点 JSON | toast |
|---|---|---|---|---|
| (175,300) | snap-mark=1, halo=1 | 字节级不变 | 字节级不变 | 「不能绑定：会形成循环引用（A → B → A），已保持原端点」 |
| (250,400) | 1 / 1 | 不变 | 不变 | 同上 |
| (325,500) | 1 / 1 | 不变 | 不变 | 同上 |

- 三个落点距 A 可见折线的自算距离均 <2px（确为段上落点）。
- 另测 (100,400) 距 A 可见折线 **100px**（不在段上），属自由放置而非成环尝试，B 移动属预期，不计入失败。
- **非环落点正常绑定**：把 B 端点拖到第三条线 C 的段上，写入 `seg_ref={connector_id:"C",u:.5}`，B 可见 d 随之改变。

## 三、其余五项 DOM-only 真实验证（探针 `probe-batch26.mjs` / `-result.json`）

判据只读 DOM `.connector-line` 的 `d`（自写 `[ML]` 解析）与端点 JSON：

| 项 | 实测 | 结论 |
|---|---|---|
| S91 | 拖动宿主后子线 12 帧 12 个不同 d，端点距宿主可见 d <2px 不合格帧 0 | 通过 |
| S92 | 链式 c2/c3 可见 d 逐层变化 | 通过 |
| S94 | 10 层无环写入 seg_ref(c9)、可见 d 改变 | 通过 |
| S95 | Esc / 右键 / 失焦三种取消，DOM d 与端点 JSON 均字节级恢复 | 通过 |
| S96 | 宿主移动后吸到 c2 可见段，c3 可见端点距 c2 可见 d 0px | 通过 |

## 四、剩余 P1 缺口（S4–S7 未做，非本轮阻塞）

1. **S4 数据结算**：宿主删除/属性改动/undo 后 `degradeBrokenSegRefs` 未验证（V6 仅覆盖删除）。
2. **S5 junction 同源**：含 seg_ref 汇入点的计数/实心判定未与可见 d 做一致性验证。
3. **S6 性能 memo**：长链/多条绑定重路由的缓存与性能未测。
4. **S7 u 语义**：跨段拆分后 u 的语义稳定性未测。

## 五、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake31-2026-12-11
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake31-2026-12-11-b
node board-reference/evidence/review/probe-batch29.mjs
node board-reference/evidence/review/probe-batch26.mjs
```

**放行建议：可以放行本批**；S4–S7 P1 另排期。
