# 独立评审报告：P1-5 时序组合复验（191 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 179/179（P1-4 导图）→ 新增 P1-5 时序组合 S179–S190 → **本轮 191/191，时序 DOM 复验通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake49-2026-12-13/report.json`、`retake49-2026-12-13-b/report.json`。
- 两次均 **191/191 passed / 2898 步**，`pageErrors=0`，无 failure 截图；S179–S190、S113/S114/S115/S143 旧适配、S109/S139–S178 与全部历史回归通过。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、时序 DOM 验证（探针 `probe-batch47.mjs` / `-result.json`）

| 项 | 实测 | 结论 |
|---|---|---|
| S179 生命线 8 类型 | 创建默认 `object_lifeline`, size=360, height=360；DOM `[data-lifeline-type]` 同值；属性窗 8 个选项，逐个切换后 DOM type 依次正确（含回到 object） | 通过 |
| S180 右键添加激活块 | 右键生命线→`addActivation`；写入 `parent_id=lf`、相对 x=(100−24)/2=38、宽 24；DOM `[data-owner-lifeline=lf]` 存在 | 通过 |
| S185 片段默认 | `.fragment-tab` text=alt/operator=alt；2 行 2 列、guard 列 120、4 个单元格、1 条操作数分隔线、无 `.table-title-bar`、2 条 line | 通过 |
| S189 导出 | 导出 JSON 含生命线，激活块 `parent_id=lf` 保留 | 通过 |

S181 属性调整、S182 跟随（拖/改宽/改高）、S183 级联删除+undo、S184 拖离阈值 80/越界解绑/拖回吸附、S186 操作数增删/M1 编辑、S187 操作符 10 预设+自定义、S188 独立图层 z 序、S190 group 守卫由两次全量 S181–S190 覆盖，均通过。

探针三次构造偏差（选择器应为 `#prop-lf-type`、激活块 x 为相对坐标、片段 DOM 应读 `.fragment-tab`/分隔线而非 polygon）已修正，均非产品缺陷。

## 三、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| 拖竖线创建 | 已回退，不作为本批能力 | **已知未覆盖（已回退）** |
| 头框专用锚点 | 生命线头框专用锚点未做 | **已知未做，排期（P1）** |
| 跨层 z | 跨图层 z 序调整未做 | **已知未做，排期（P1）** |
| 自定义操作符 prompt | 自定义操作符输入 prompt 未做 | **已知未做，排期（P1）** |
| G6 / G7 | 排期项 | **排期**，不阻塞本批 |
| S4–S7 | 数据结算 / junction 同源 / 性能 memo / u 语义 | **排期**，不阻塞本批 |

以上为已知未覆盖、不阻塞本批放行。

## 四、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake49-2026-12-13{,-b}
node board-reference/evidence/review/probe-batch47.mjs
```

**放行建议：可以放行本批**（时序 DOM 验证通过、全量稳定 191/191、自证 0）；未覆盖项按上表排期。
