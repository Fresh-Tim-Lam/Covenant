# 独立评审报告：飞书画板参照实现（第十九批复验：连线复制/工具栏编辑/端点吸附到线）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 十七批 PASS(57/57) → 十八批 PASS(68/68) → **本批 PASS(74/74)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（复制与工具栏编辑通过；**用户重点的端点吸附在 1x 与 2x 真实拖拽均成功**）

- 独立取证（两次）：`board-reference/evidence/review/retake19-2026-12-10/report.json`、`retake19-2026-12-10-b/report.json`（各含 `S1..S74/`）。
- 两次均 **74/74 passed / 1056 步**，`pageErrors=0`，无 `-failure.png`。S1–S68 全过（重点 S51-S53 交点、S54-S57 junction、S24/S44 线规则、S62-S65 属性/复制、S9/S28/S30 归属）。

## 二、三项独立验证（探针 `probe-batch18.mjs`，结果 `probe-batch18-result.json`）

### A. S69/S70/S71 连线复制
选中 A-B 连线点工具栏"复制"：节点数 1→**2**、新线被选中、两端 `attached_object` 仍是 **A/B（不是自由端点）**、flow/arrow 同款、两条路径点集互不相同。右键复制粘贴两次形成 3 条 A-B 线也两两互异；自由端点线复制被拒（数量不变）。

### B. S72 工具栏编辑按钮
元素 A / 连线 c / 分区 S 三种对象选中后，工具栏 edit 按钮均可见，点击都打开 `#prop-dialog` 并显示当前值（A 的 fill=#ffffff/stroke=#2563eb，分区标题=分区S，连线条目按协议窗口打开）；取消按钮可点。

### C. S73 端点吸附（用户连续两次实测失败的重点，真实鼠标拖拽）
探针按**屏幕像素**计算距离，分别在 1x 与 2x 下拖 c2 自由端点靠近 c1 水平线段：

| 缩放 | 落点世界坐标 | 到线段的屏幕距离 | 拖拽中高亮 | 松手后端点 | turning_point / 交点 / junction | 20px 外 |
|---|---|---|---|---|---|---|
| 1x | (400,308) | **8px** | `snap-mark` 出现 | **(400,300)** | c1 插入 (400,300)；solid cross + junction count=2 | 拖到 (400,330) 无高亮、不吸附 |
| 2x | (400,304) | **8px**（世界仅 4px） | `snap-mark` 出现 | **(400,300)** | 同上 | 同上 |

**结论**：2x 缩放下原本"世界 10px 只剩 5 屏幕 px"的漏修已消除——按 8 屏幕 px 拖拽实际吸附成功。这是本批最关键的正向证据。

## 三、剧本与回归核对

- S69–S74 目标与步骤一致；S74 的 X 空心/T 实心/junction 回归通过。
- S1–S68 两轮全过；重点 S51-S53、S54-S57、S24/S44、S62-S65、S9/S28/S30 均未回归。
- 本轮探针无构造返工（沿用前几批已校准的拖拽/采样方式）。

## 四、剩余提示（非阻塞）

1. 吸附边界只测了 8px（成功）与大幅超出（不吸附）；恰好 10px 边界未穷举。
2. 2x 只测了一个缩放档；0.5x 等缩小档未覆盖。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake19-2026-12-10
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake19-2026-12-10-b
node board-reference/evidence/review/probe-batch18.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch18-result.json`
- 新剧本：`board-reference/scenarios/69-toolbar-copy-connector.json` 至 `74-snap-regression.json`（共 6 个）

**放行建议：可以放行本批**（无阻塞缺陷）。
