# 独立评审报告：飞书画板参照实现（第十七批复验：汇聚点 junction）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 十五批 PASS(50/50) → 十六批 PASS(53/53) → **本批 PASS(57/57)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（junction 四项真实事件验证通过，S1–S53 无回归）

- 独立取证（两次）：`board-reference/evidence/review/retake17-2026-12-10/report.json`、`retake17-2026-12-10-b/report.json`（各含 `S1..S57/`）。
- 两次均 **57/57 passed / 879 步**，`pageErrors=0`，无 `-failure.png`。S1–S53 全过（重点 S51/S52/S53 交点分类、S24/S44 线规则）。

## 二、汇聚点四项真实验证（探针 `probe-batch16.mjs`，结果 `probe-batch16-result.json`）

探针自己读取端点坐标与 DOM `.junction-mark`，不调用实现的 junction 计算函数。

| 项 | 实测 | 结论 |
|---|---|---|
| S54 吸附形成汇聚 | 拖 c2 自由端到 (704,300)：c1.end 与 c2.end 均吸附为 **(700,300)**；`.junction-mark.solid` count=2、fill=#2563eb、`r=5`（屏幕 10px）。再拖到 (650,150)（吸附范围外）：保持自由坐标、**无 junction**，交叉处为空心 | **通过** |
| S55 拖 junction | 初始 count=2；拖标记到 (600,400) 后 c1.end 与 c2.end **都变为 (600,400)**、marker 跟随；路径重排后与障碍 O 的 bbox 段相交数 **0/0** | **通过** |
| S56 分流/脱离 | 三线共享 (400,300) → count=**3**；拖走 c2 端点 → count=**2** 且位置仍在 (400,300)；再拖走 c1 → **junction 标记消失**，c3.start 仍在 (400,300) | **通过** |
| S57 穿越不吸附 | c2 端点拖到 (400,550) 远离目标端点：保持 `position` 自由坐标、无 attached_object；**无 junction**；(400,300) 仍是 `cross-mark.empty` | **通过** |

## 三、剧本与回归核对

- S54–S57 目标与步骤一致，断言覆盖吸附距离、共享端点、count 2→3→2→消失、拖动全跟随、不穿元素、穿越不吸附。
- S1–S53 两轮全过；重点 S51/S52/S53（交点空心/实心分类）与 S24/S44（线不重合/最小距离）未回归，说明引入 junction 未破坏既有交点语义与线段规则。
- 探针过程中 2 处构造问题（连线节点缺 `type` 字段导致 board 为空、障碍放在 junction 目标点内部）已修正后重跑通过；不是产品缺陷。

## 四、剩余提示（非阻塞）

1. 吸附只验了"靠近另一条线端点（10px 内）"与"范围外"两种；"吸附最近线段点"的中间距离未单独量化。
2. junction 拖动后的避障只用一个矩形障碍；多障碍/复杂绕行未覆盖。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake17-2026-12-10
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake17-2026-12-10-b
node board-reference/evidence/review/probe-batch16.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch16-result.json`
- 新剧本：`board-reference/scenarios/54-junction-snap.json`、`55-junction-drag.json`、`56-junction-detach.json`、`57-junction-cross-no-snap.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
