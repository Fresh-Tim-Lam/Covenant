# 独立评审报告：飞书画板参照实现（第四批复验：连线路由/工具栏连线/两点分区/独立锚点）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → 一批 PASS(8/8) → 二批 FAIL(D5) → 三批 PASS(12/12) → **本批 PASS(16/16)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（四项新能力真实事件验证通过，S1–S12 无回归，无阻塞缺陷）

- 独立取证（两次，未覆盖他人证据）：
  - `board-reference/evidence/review/retake4-2026-12-09/report.json` + `S1..S16/`
  - `board-reference/evidence/review/retake4-2026-12-09-b/report.json` + `S1..S16/`
- 两次均 **16/16 passed / 260 步**，`pageErrors=0`，无 `-failure.png`。S1–S12 全过，新增模块未引入回归。
- 记录偏差（非缺陷）：开发者声明"214 步"，实测报告 **260 步**（S13 10 / S14 10 / S15 20 / S16 21，加上 S2 由 26→27）。仅计数口径不一致。

## 二、四项能力真实事件验证（脚本 `probe-batch3.mjs`，结果 `probe-batch3-result.json`）

| # | 开发者声明 | 真实事件实测 | 结论 |
|---|---|---|---|
| 1 | 拖线实时正交折线跟随 + 吸附高亮 | 拖拽中两个不同鼠标点的 `route-preview` 路径分别为 `M290,248…L…`（3 个 L）与 `M290,163…L…`（3 个 L），`d` 随鼠标改变 → 真折线实时跟随；到目标时 `snap-halo` 与 `snap-mark` 均 true；松手连线 2→3 | **通过** |
| 1b | 拖到空白处松手的行为（未声明，按要求记录） | 重新进入连线模式后拖到空白：过程中有 3 段正交预览线；松手后**创建一条自由端点连线**——start 吸附 shape_a（`position:0.96`），end 为 `position:{x:1080,y:660}`，连线 3→4，模式回到 select。**不是取消** | 已记录 |
| 2 | 工具栏顺序 + 连线按钮 | 可见按钮顺序实测 `edit,connect,duplicate,lock,front,back,delete`，与声明精确一致；点 connect 后 `mode=connector`、`connectorTool=true`，拖出后新增连线 | **通过** |
| 3 | 两点式分区状态机 + 取消 | armed（stage cursor=crosshair）→ 第 1 点 firstCorner 且出现预览框（初始宽 0）→ 鼠标移动后预览 180×140 跟随 → 第 2 点 done、分区 1→2；Esc 取消回 idle、不新增、无右键菜单；右键取消回 idle、不新增、无右键菜单 | **通过** |
| 4 | 独立锚点 | 同接 shape_a 两条线 `position` = 0.435 / 0.565，元素宽 190 → 屏幕间距 **24.7px ≥12px**；选中连线出现 2 个 `conn-handle`；拖 start 手柄改变本线 position；元素 x+40 → 锚点世界坐标 dx=40；元素 width+30 → 锚点 dx=30 | **通过** |

## 三、剧本与回归核对

- S13/S14/S15/S16 的 actor/goal/preconditions/steps/expected/passCriteria/evidence 齐全；断言均针对**真实交互结果**（拖拽中路径折点数、吸附高亮、状态机枚举、锚点比例与像素间距），非仅 DOM 存在，目标与步骤一致。
- S1–S12 两轮全过，含 S11/S12 右键菜单键盘场景，说明 route/preview/connector-tool/section-tool/anchor 新模块没有破坏既有能力。
- 截图抽查：`retake4-2026-12-09/S15/09-section-first-corner.png` 可见两点式分区预览框与尺寸标注、状态栏提示；`S13/06-live-route-mid.png` 可见拖拽中的连线预览。

## 四、剩余提示（非阻塞）

1. 拖到空白松手会生成自由端点连线而非取消——这是**当前行为记录**，不是缺陷；若飞书参照应为取消，需产品裁决（属 OPEN-QUESTIONS 类问题，我不裁决）。
2. 独立锚点的 12px 错开以 `position` 差值折算元素宽度验证（24.7px）；极窄元素下是否能保持 12px 未覆盖。
3. 双击 bbox 兜底对重叠/旋转节点仍未覆盖；OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 真实手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake4-2026-12-09
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake4-2026-12-09-b
node board-reference/evidence/review/probe-batch3.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch3-result.json`
- 新剧本：`board-reference/scenarios/13-live-routing.json`、`14-toolbar-connect.json`、`15-two-click-section.json`、`16-independent-anchors.json`

**放行建议：可以放行本批**（无阻塞缺陷）。剩余为产品裁决/下一批覆盖事项。
