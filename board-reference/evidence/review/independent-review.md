# 独立评审报告：飞书画板参照实现（第十一批复验：重叠分区按面积归属）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 九批 PASS(27/27) → 十批 PASS(29/29) → **本批 PASS(30/30)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（面积归属规则用自写公式独立重算并全部吻合，S1–S29 无回归）

- 独立取证（两次）：`board-reference/evidence/review/retake11-2026-12-10/report.json`、`retake11-2026-12-10-b/report.json`（各含 `S1..S30/`）。
- 两次均 **30/30 passed / 455 步**，`pageErrors=0`，无 `-failure.png`。S1–S29 全过（重点 S9 容器、S28 脱离）。

## 二、面积归属独立重算（探针 `probe-batch10.mjs`，结果 `probe-batch10-result.json`）

探针**不调用** `settleContainer` / `overlapInfo` / 任何实现自带的面积计算；用落点中心与元素尺寸自算 bbox，再自写矩形交集面积公式与归属规则（交集/元素面积；≥0.995 视为全包含；否则与最大值差 <0.05 者进入候选；按 z_index 大、再按放入顺序取）。构造两个重叠分区 A(100,150,300×300,z=1)、B(250,150,300×300,z=2)，真实鼠标拖放元素：

| 构造 | 我独立算的占比 | 预期归属 | 实际归属 | 落点误差 | 重归属跳变 |
|---|---|---|---|---|---|
| A 1.0 / B 0.5833 | A 100% / B 58% | secA | secA | 0px | 0px |
| A 0.6667 / B 0.6222 | 差 4.45% <5% | secB（z 高） | secB | 0px | 0px |
| 仅 B 相交（B 1.0） | B 100% | secB | secB | 0px | 0px |
| 无相交 | 无候选 | 解除(parent=null) | null，且 x/y=round(world) 绝对坐标 | 0px | 0px |
| A 1.0 / B 1.0（元素落在重叠区） | 两者全覆盖 | secB（full 集合按 z） | secB | 0px | 0px |
| A 0.65 独占（非全覆盖） | A 65% | secA | secA | 0px | 0px |

6/6 与独立计算一致，落点误差与归属切换跳变均为 0px（阈值 <4px）。

**联动**：归属 secA 后拖 A（位移 +111/+67）元素等量跟随（+111/+67）；拖非归属 B（-78/-44）元素位移 0。

## 三、剧本与回归核对

- S30 的 actor/goal/steps/expected/passCriteria 齐全，覆盖全包含、差<5% tie-break、仅与 B 相交、拖动联动；其剧本中用了实现自带的占比描述，我已在第二节独立重算复核。
- S1–S29 两轮全过；重点 S9（分区真容器）与 S28（拖出脱离/改归属）未回归。

## 四、剩余提示（非阻塞）

1. 边界附近（占比恰好 0.995 或差恰好 0.05）未做穷举；极窄/零面积元素未测。
2. 多个（>2）分区相互重叠且三者占比相近的组合未覆盖；本批只验证两分区。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake11-2026-12-10
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake11-2026-12-10-b
node board-reference/evidence/review/probe-batch10.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch10-result.json`
- 新剧本：`board-reference/scenarios/30-overlap-sections.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
