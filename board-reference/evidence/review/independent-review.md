# 独立评审报告：飞书画板参照实现（第二十一批复验：右键复制统一/端点吸附覆盖连线）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 十九批 PASS(74/74) → 二十批 PASS(75/75) → **本批 PASS(77/77)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（**用户重点的 attached 端点吸附在元素框/其它连线/2x 下真实拖拽均成功**）

- 独立取证（两次）：`board-reference/evidence/review/retake21-2026-12-11/report.json`、`retake21-2026-12-11-b/report.json`（各含 `S1..S77/`）。
- 两次均 **77/77 passed / 1103 步**，`pageErrors=0`，无 `-failure.png`。S1–S75 全过（重点 S69-S76 复制/编辑/吸附、S54-S57 junction、S24/S44 线规则）。

## 二、复制入口统一（探针 `probe-batch20.mjs`，结果 `probe-batch20-result.json`）

- 选中 A-B 连线 → 右键"复制"：**立即**节点数 +1、新线被选中、两端仍 attached **A/B**、start.position 从 0.5 重分配为 **0.62**、路径与原线不同。
- 工具栏"复制"同样立即生成，三条 position = 0.50 / 0.62 / 0.74，两入口属性一致。
- 自由端点线右键复制被拒（数量不变）；多选 2 条右键复制立即 +2，选中集仍为 2 条新线。

## 三、端点吸附覆盖连线（用户连续多次反馈失效的重点，真实鼠标拖拽）

| 检查 | 实测 | 结论 |
|---|---|---|
| 拖 attached 起点靠近元素 B 框 | 拖拽中高亮 `snap-mark`，属性 `fill=#16a34a / stroke=#fff / halo=#16a34a`；松手后 start.attached_object.id = **B** | **通过** |
| 拖 attached 终点靠近另一条连线 c2 中段 | 高亮属性**完全相同**（`#16a34a/#fff/#16a34a`，class 均 `snap-mark`）；松手后终点自由坐标 **(400,500)**，c2 插入 `turning_point=(400,500)`，`cross-mark.solid` 与 `junction-mark.solid count=2` 均在 (400,500) | **通过** |
| 2x 缩放再吸线（落点世界 (400,498)，屏幕仅 4px） | 同款高亮出现，端点吸附为 **(400,500)** | **通过** |
| 拖到空白 (400,600) | 无高亮，端点自由放置 (400,600) | **通过** |

**结论**：上一轮"拖 attached 端点被强制锁定原元素、永远不进入其它连线吸附分支"的根因已实证消除；元素吸附与连线吸附共用同款高亮与实心判定。

## 四、剧本与回归核对

- S76/S77 目标与步骤一致，断言覆盖复制即时性/锚点重分配/自由拒绝/多选、两种吸附高亮一致性/落点/折点/junction、2x 与空白行为。
- S1–S75 两轮全过；重点 S69-S75、S54-S57、S24/S44 均未回归。
- 本轮探针无构造返工。

## 五、剩余提示（非阻塞）

1. 吸附只测了 4px/10px 内与大幅超出；恰好 10px 边界未穷举。
2. attached 端点吸其它连线时只测一条目标线；多线交叠优先级未覆盖。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 手感点检。

## 六、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake21-2026-12-11
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake21-2026-12-11-b
node board-reference/evidence/review/probe-batch20.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch20-result.json`
- 新剧本：`board-reference/scenarios/76-copy-consistent.json`、`77-endpoint-snap-consistency.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
