# 独立评审报告：飞书画板参照实现（第三批复验：D5 右键菜单键盘导航）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：第一批初评 FAIL → 第一批复验 PASS（8/8）→ 第二批 FAIL（D5 右键菜单键盘）→ **本批复验 PASS（12/12）**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（D5 已关闭，无阻塞缺陷）

- 独立取证（两次，未覆盖他人证据）：
  - `board-reference/evidence/review/retake3-2026-12-09/report.json` + `S1..S12/`
  - `board-reference/evidence/review/retake3-2026-12-09-b/report.json` + `S1..S12/`
- 两次均 **12/12 passed / 198 步**：S1 6 / S2 26 / S3 8 / S4 6 / S5 14 / S6 5 / S7 16 / S8 13 / S9 11 / S10 13 / S11 41 / S12 39；两轮 `pageErrors` 合计 **0**，我的取证目录内无 `-failure.png`。
- 记录偏差（非缺陷）：开发者声明"191 步"，实测报告为 **198 步**（S11 41 + S12 39 + 其余 118）。仅计数口径不一致，场景与断言均通过。

## 二、D5 真实键盘事件复验（不只看 S12 绿）

脚本：`board-reference/evidence/review/probe-d5-keyboard.mjs`；留证：`board-reference/evidence/review/probe-d5-keyboard-result.json`。

| 检查 | 实测结果 | 结论 |
|---|---|---|
| 元素右键 → `↓↓` | shape_a 坐标始终 **(40,120)**；菜单保持 open；焦点 edit→copy→lock，全程 `focusInMenu=true` | **修复** |
| 元素 `Enter` | 焦点在 lock 时按 Enter → `locked=true`，菜单关闭，坐标仍 (40,120) | **修复** |
| 连线右键 → `↓/↑` | conn_1 坐标始终 **(80,80)**；焦点 arrow→flow→arrow，菜单保持 open | **修复** |
| 连线 `→` 开子菜单 | 子菜单 open，焦点 `a:none`（在 `#cvn-context-sub` 内） | **修复** |
| 子菜单 `↓↓` + `Enter` | 焦点 `a:empty_triangle_arrow` → Enter 后 `arrow_style=empty_triangle_arrow`，菜单关闭，连线坐标不变 | **修复** |
| 子菜单 `←` 回父 | 子菜单消失、父菜单仍 open、焦点回到 `arrow` | **修复** |
| `Esc` | 菜单与子菜单均关闭 | **修复** |
| 数据变更不自动关菜单 | 菜单 open 时 `BR.data.update(...)`，菜单仍在 | **修复**（subscribe 已移除） |
| S11 新增"有选中时开空白菜单" | 先 selectOnly(shape_a) 再空白右键 → ArrowDown：shape_a y 不变、菜单 open、焦点在菜单内 | **修复** |
| 点外关闭（回归） | 点顶栏后菜单关闭 | 保持 |
| 其它声明按键 | `End`→末项 delete、`Home`→首项 edit、`Tab`→下一项且焦点仍在菜单、`Space`→激活当前项并关闭菜单 | 全部可用 |

## 三、剧本核对

- S12（`12-context-keyboard.json`）：目标"↑↓ 只移焦点不移节点、Enter 执行、← 返回父菜单、Esc 关闭"，步骤逐项覆盖焦点键名、坐标不变、字段变化、菜单开闭，**目标与步骤一致、断言可判定**。
- S11（`11-context-menus.json`）：新增 L10–L15 用例——"有选中时开空白菜单 + 方向键不移动节点"，正是上一批 D5 的漏测点；已补齐并通过。
- 截图抽查 `retake3-2026-12-09/S12/28-context-keyboard-submenu.png`：连线右键菜单与箭头子菜单同时可见，当前项"三角形箭头"带勾选、焦点在首项，肉眼期望成立。

## 四、剩余提示（非阻塞）

1. 本批未新增产品能力，仅修 D5；第一批的双击坐标 bbox 兜底、容器/画笔/右键的既有实现沿用，重叠/旋转节点双击仍未覆盖。
2. `OPEN-QUESTIONS.md` 六问仍未裁决，下一批 Q1/Q2/Q3/Q4 相关场景仍只能判"未判定"。
3. 本批 PASS 不替代用户 L6 真实手感/审美点检（CSS 手感、pointer capture、触控）。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake3-2026-12-09
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake3-2026-12-09-b
node board-reference/evidence/review/probe-d5-keyboard.mjs
```

- 剧本：`board-reference/scenarios/11-context-menus.json`、`12-context-keyboard.json`
- 探针输出：`board-reference/evidence/review/probe-d5-keyboard-result.json`

**放行建议：可以放行本批**（无阻塞缺陷）。剩余为下一批范围与用户验收事项。
