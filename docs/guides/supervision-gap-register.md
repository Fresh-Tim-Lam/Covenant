# seg_ref 缺口跟踪表（supervision-gap-register）

> **用途**：软件工程专家（engineering-expert）监督闭环的**唯一缺口账本**（机制 M4，Lead 2026-12-12 批准）。每批抽查/用户反馈新增或更新行，**只增不删**；状态变化必须附证据与任务 id。
> **来源**：`docs/guides/seg-ref-supervision-audit-2026-12-12.md`（初版 G1–G12）+ Lead 裁决（S4–S7 排期）。
> **维护**：engineering-expert（写域 `docs/guides/`）；Lead 每批复验前看本表 open/排期数；实现者回报须引用 G 编号。
> **状态枚举**：`修复中`（已有任务在跑）/ `排期`（Lead 已裁决，等派发）/ `待派发`（缺口已确认、无任务）/ `待验证`（机制/流程项）/ `verified`（证据满足关闭条件，保留行）。
> **关闭规则**：关闭条件必须是**可执行检查**（命令/DOM 断言/文件路径），不接受"已修"口头；由 engineering-expert 复核后改 `verified`。

## 1. 缺口表（G1–G12）

| ID | 缺口摘要 | 级别 | 状态 | owner | 关闭条件（可判定） | 关联任务/证据 |
|---|---|---|---|---|---|---|
| **G1** | pending 第二点移到连线段/自由端点时无吸附标记（.snap-mark/.snap-halo） | P0 | **verified（2026-12-12）** | diagram-owner | S103 入库后全量场景全绿（112→113）＋独立复验真实拖拽断言 `.snap-mark` 出现在段上 <2px | **b5f2949**：S103 已入库（tracked，无 throw）；`retake36-2026-12-12{,-b,-c,-d}` 四次全量 **113/113**；`probe-batch33`：同一候选点 armed/pending/hand 三路径 `.snap-mark` class/halo 相同、坐标差 **0px**，pending 预览落宿主 `d` 距离 0px，完成写 `seg_ref={h,u:.5}`+实心交点。关闭完成。 |
| **G2** | 三路径预览渲染未复用：armed=`preview.snap/snapPoint`、pending=`preview.connector`、hand=`snap/snapPoint`+`render.previewRecord` | P0 | **verified（2026-12-12）** | diagram-owner | `grep "snap-mark\|snap-halo" board-reference/preview.js` 命中**仅 1 个函数**（同一 mark 产生处）；三路径矩阵场景通过（同候选三状态 class/坐标/目标一致） | **S10 交付（工作区，待提交）**：`preview.js` 仅 `mark(pick,scale)` 产生 `class="snap-mark"`（全文 1 处字符串；`markHtml` 已删，`snap`/`snapPoint`/`markAt`/`connector` 全部委托 `mark`）；V20 12 格矩阵 PASS；我独立全量 **114/114 ×2**（189.5s/199.6s）。关闭完成。 |
| **G3** | `resolveAnchor` 定义导出但全仓 0 调用；record 在 complete/completeSegment/move/finish 4 处重复构造（规范 C1/C3） | P1 | 待派发（部分达成：click 路径已收口） | diagram-owner | `grep "resolveAnchor("` 有 ≥3 处真实调用；4 处 record 构造收敛为 1；三路径矩阵通过 | **S11 复核（工作区未提交）**：✅ pickSnap 仅 L131 定义+L182 resolveAnchor 内部，公开 API 已移除；clickBlank/clickNode 0 处直调、全改 resolveAnchor；resolveAnchor 五分支 record（element/container→attached、segment→seg_ref+position、endpoint/free→position）正确；completeSegment/completeAnchor/complete 已用 `pick.record`；S105 四类候选 DOM+数据一致通过；独立全量 **115/115**。**未达标（G3 不关闭）**：施工方"resolveAnchor 是唯一 pick→record 转换"不成立——hand `move()` 仍内联构造 rec（L213/219/221）且 `finish()` 直接提交 `preview.rec`；`startFromPick` 内联 `segStart`（L85）、`start()` 内联 `startRecord`（L36）、`complete()` freeStart 内联 endRec（L261）、`completeSegment`/`complete` 保 fallback（L50/L275）、`bindSeg` 死代码仍构造 seg_ref（L287-292）；record 构造仍未收敛为 1 → 建议 S12（hand/finish/start/fallback 统一用 `pick.record`，删死代码与 fallback） |
| **G4** | 在途修复自身重复：`markHtml` 与 `snapPoint` HTML 同款拷贝（第 4 份） | P1 | **verified（2026-12-12）** | diagram-owner | 与 G2 同条件：`snap()`/`snapPoint()` 复用同一 mark 函数；preview.js 内无重复 mark 字符串 | **S10 交付**：`markHtml` 删除；`snap`/`snapPoint` 均为委托 `mark()` 的薄包装；preview.js 内 `snap-mark` 仅 1 处；`data-kind/data-target-id` 属性在 `mark()` 单点生成。关闭完成。 |
| **G5** | 路由预览双实现：pending=`preview.connector`+`avoidOffset`；hand=`connectorGeometry`+`offsetFor` | P2 | **verified（2026-12-12）** | diagram-owner | pending/hand 同一候选的 route-preview 由同一入口产生（同 resolved 端点/ignore 集），矩阵场景 path 一致 | **S10 交付**：`previewRecord` 全仓计数 **0**；`render.draw` 用 `connectorTool.draggingId()` 从主层剔除被拖线（S88 断言 `domPaths===__p0-1`）；hand/pending 均走 `BR.preview.connector` → `route.previewPath`（S3 单渲染，无双线/旧 d）。V20 hand 4 格 + 独立全量 114/114×2。关闭完成。 |
| **G6** | junction 命中用 `rec.position` 缓存、渲染用解析点，坐标源不一致 | P1 | 排期（S5） | diagram-owner | junction 检测改用 `connectorGeometry` 解析点；含绑定端汇聚点点击/禁拖与渲染点一致；S5 验收 | 计划 §4-S5 |
| **G7** | `degradeBrokenSegRefs` 无调用点：宿主几何退化不降级、无 toast | P1 | 排期（S4） | diagram-owner | `grep "degradeBrokenSegRefs("` ≥1 真实调用；在「端点拖动结束/元素移动缩放结束/undo/remove/属性变更」后触发并一次 save；V6+退化新场景通过 | 计划 §4-S4 |
| **G8** | 规范 v0.3 仍写「引用链深度 ≤8」，与用户裁决/代码（只防环）不一致 | P1 | **verified（完全关闭 2026-12-12）** | connector-designer | 规范 v0.4 生效；文档内无「深度≤8」字样；环检测/文案/u 语义与代码一致；Lead 批准 | **2026-12-12 G2 复审批准 + 状态行已改「v0.4 已生效」**（spec sha 874c54cd…f4b5）：主文件「8 层/深度≤8/引用链深度」计数=0；只防真环、无上限、统一文案；A.3-G8 已标注。关闭完成。 |
| **G9** | 用户报告的 S103 未入库（untracked）+ 断言含 `throw new Error('S103D=…')` 调试语句 + `.tmp-s103/` 未清理 | P0 | **verified（2026-12-12）** | diagram-owner（scenario-tester 复核） | S103 由 `git ls-files` 可见、无 `throw`/调试输出；`.tmp-s103/` 清理或加入忽略；113/113 全绿 | **b5f2949**：`git ls-files` 可见 S103、113 条场景全部 tracked；`throw` 计数 0；`.tmp-*` 已无；四次全量 113/113 含 S103；V19a/V19b 稳定化为测试侧 setup/结算时序（0 重试、4/4 无偶发），属 flake 已归因修复。关闭完成。 |
| **G10** | 复验 PASS 自述 S4–S7 未做，但 Lead 放行未显式接受/排期 | P1 | 待验证 | lead（机制 M5） | 下一份独立复验报告含「未覆盖项」节，且放行记录含「接受/排期/阻塞」三选一裁决 | 机制 M5 |
| **G11** | 复制/粘贴判定重复、文案不一致（canvas vs context） | P3 | 待派发 | diagram-owner | 单一 `copyGuard` 函数被 canvas/context 共用；两处 toast 文案一致；S71/复制场景不回归 | 待开任务 |
| **G12** | u 量化 1e-6（规范 1e-4）；`segU` 与 `polylineLength/polylinePointAt` 双套弧长数学 | P3 | **verified（2026-12-12）** | diagram-owner | 规范侧：u=1e-6、唯一弧长权威、禁 `u*L`（**v0.4 已落**）；**代码侧**：`connector-tool.js::segU` 删除或改薄包装、grep 仅一套弧长数学、u 写入 1e-6 复验 | **S10 交付**：`segU` 已是 `return BR.route.polylineUAt(points,x,y)` 薄包装；`polylineLength/polylineUAt/polylinePointAt` 唯一实现于 `route.js`；u 写入 4 处 `Math.round(u*1e6)/1e6` 保留；场景 grep 弧长函数=0（自证审计）。关闭完成。 |

## 2. 排期任务（S4–S7，Lead 裁决：P1，不阻塞当前修复，后续批次派发）

| ID | 任务 | 级别 | 状态 | owner | 关闭条件（按整改计划 §4） | 关联缺口 |
|---|---|---|---|---|---|---|
| **S4** | 数据结算/持久化 | P1 | 排期 | diagram-owner | `degradeBrokenSegRefs` 接到 5 类数据变更后；`normalize` 用传入 board 解析（不依赖全局）；undo/reload/别名场景通过 | G7 |
| **S5** | junction/交叉/复制/UI 同源 | P1 | 排期 | diagram-owner | junction 命中用解析坐标；cross/bounds/属性面板同源；复制判定统一；S54–56/S51–53/S66/S68/S69–71/S76 不回归 | G6/G11 |
| **S6** | 性能与长链 | P1 | 排期 | diagram-owner | 每帧 memo + `data.rev` 失效；50 子线/50 链压测：拖宿主 60 帧平均 draw ≤16ms | （无缺口，计划新增） |
| **S7** | u 语义与重路由稳定性 | P1 | 排期 | diagram-owner（语义需用户裁决时 Lead 提 Q） | 宿主直线→绕障（段数 3→5）、缩放 0.5x/2x 下锚点不跨段跳变（或按约定可解释）；对应场景绿 | G12 |

## 3. 统计与批次记录

| 批次 | 日期 | 事项 | P0 | P1 | P2 | P3 | 新增 | 关闭 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| B1 | 2026-12-12 | 监督抽查初版（user 质问） | 3（G1/G2/G9） | 6（G3/G4/G6/G7/G8/G10） | 1（G5） | 2（G11/G12） | 12 | 0 | 来源监督报告 |
| B2 | 2026-12-12 20:15 | 复核 T168（G1/G2/G4/G9） | 3 | 7 | 1 | 2 | 0 | 0（G1/G9 待提交验证） | G1 行为已修（S103 22 步通过）待提交；G9 调试语删/临时目录清理待提交；**G2/G4 未达标**（preview.js 仍 4 函数产生 snap-mark）→ 返工 |
| B3 | 2026-12-12 20:25 | G2 复审 v0.4（S9） | 3 | 5 | 1 | 2 | 0 | 1（G8） | **批准 v0.4**（R1–R6 落文核实；G8 verified；G12 规范侧关闭、代码侧排期并入 S10）；独立全量复跑 111/113（V19a/V19b）→ G9/G1 仍未 verified |
| B4 | 2026-12-12 20:45 | 复核 b5f2949（G1/G9 关闭） | **1** | 5 | 1 | 2 | 0 | **2（G1/G9）** | S103 入库无 throw、113/113×4、probe-batch33 三路径 0px、V19a/V19b 归因测试侧 flake 且 4/4 稳定；task-171 completed → S10（task-172）已开工；S4–S7 保持排期 |
| B5 | 2026-12-12 21:05 | M1 抽查 S10（task-172） | **0** | 4 | 0 | 1 | 0 | **4（G2/G4/G5/G12）** | 唯一 `preview.mark` 产生处=1、mark data 属性齐全、`previewRecord`=0+S3 单渲染、V20 12 格 DOM 矩阵、`segU` 薄包装单套弧长、独立全量 **114/114×2**；G3 仍待派发（click 路径 4 处 `pickSnap` 直调未收敛） |
| B6 | 2026-12-12 21:25 | M1 抽查 S11（G3） | **0** | 3 | 0 | 1 | 0 | **0（G3 部分达成）** | pickSnap 仅定义+resolveAnchor 内部、clickBlank/clickNode 改 resolveAnchor、S105 四类候选 DOM+数据一致、独立 **115/115**；但 hand `move()`/`finish()`、`startFromPick`、`start()`、`complete()` fallback、`bindSeg` 死代码仍内联构造 record → 未收敛，G3 不关闭，建议 S12 |

> **新增规则**：任何用户反馈、独立复验未覆盖项、抽查发现的双套逻辑/规范偏差，**先落 G 行再修**；G 编号不复用。每批复核后更新统计行。

## 4. 更新记录

- 2026-12-12：初始建表（B1，G1–G12 + S4–S7 排期）；等待 task-168 提交后复核 G1/G2/G4/G9。
- 2026-12-12 20:15（B2，T168 交付复核，工作区未提交）：**G1 通过**（`node board-reference/run-scenarios.mjs --only S103 --out <temp>` → PASS，22 步真实鼠标；pending 段/元素预览与完成均绿）；**G9 部分通过**（S103 `throw` 调试语句已删、`.tmp-s103/` 已清理，但 S103 仍 untracked 未入库，等 Lead 提交）；**G2/G4 未通过**（task-168 附加验收「`.snap-mark` 仅 1 处产生」不达标：markHtml / connector / snap / snapPoint 共 4 个函数产生，5 处字符串；仍是"新增第 4 份"而非抽公共函数）→ 建议 Lead：先提交 G1/G9 修复交付用户 bug，G2/G4 返工或新开 S10（`preview.mark` 单一 mark 函数 + 三路径矩阵跨状态对照），不阻塞用户侧。
- 2026-12-12 20:25（B3，G2 复审 v0.4）：R1–R6 逐项 diff 核实通过（segPoint 量纲/去 render.previewRecord+S3 渲染规则/mark data 属性/A.3 编号对齐/R-2.7f 边界/§4 措辞）→ **批准 v0.4**，Lead 改状态行「生效」；**G8 → verified**（文档侧无层数上限）；**G12 规范侧关闭、代码侧排期**（`segU` 仍为独立弧长实现，建议并入 S10，关闭条件：删除/薄包装 + grep 单套弧长 + u=1e-6）；G1/G2/G3/G4/G5/G6/G7/G9/G10/G11 状态不变；独立全量复跑 111/113（V19a/V19b），按 C4/M5 需两次独立重跑归因后方可宣称 113/113。
- 2026-12-12 20:35（B3 收尾）：**G8 完全关闭（verified）**——v0.4 状态行已改「已生效（G2 最终复核批准，R1–R6 落文核实通过）」（spec sha `874c54cd…f4b5`）；G12 维持「规范侧关闭/代码侧排期」，已并入 **S10（task-172）第 6 项**（segU 删/薄包装 + 单套弧长 + u=1e-6）。S10 `blocked_by task-171`（复验防干扰）；S10 完成后由 engineering-expert 做 M1 抽查（重点 G1/G2/G4/G5/G12），G1/G9 待 Lead 提交后改 verified。
- 2026-12-12 20:45（B4，复核 b5f2949）：**G1/G9 → verified（完全关闭）**。证据：S103 已入库（`git ls-files` 可见，`throw`=0，`.tmp-*` 已清）；`retake36-2026-12-12{,-b,-c,-d}` 四次全量 **113/113**；`probe-batch33-result.json` 同一候选点三路径同 class/halo/坐标差 0px、pending 预览落宿主 d=0px、完成 seg_ref+实心交点；V19a/V19b 归因为测试侧 setup/结算时序 flake（0 重试，稳定后 4/4 无偶发）。task-171 completed → S10（task-172）已开工（当前工作区 `M connector-tool.js/preview.js` 为 S10 在途）。剩余 open：G2/G3/G4/G5/G6/G7/G10/G11/G12（G2/G3/G4/G5/G12 待 S10 完成后 M1 抽查）。
- 2026-12-12 21:05（B5，M1 抽查 S10，工作区交付未提交）：**G2/G4/G5/G12 → verified**。证据：①`preview.js` 仅 `mark(pick,scale)` 产生 `class="snap-mark"`（全文 1 处；`markHtml` 删除；`snap`/`snapPoint`/`markAt`/`connector` 全委托）；②`mark()` 自带 `data-kind`/`data-target-id`，元素/容器另带 `data-side`/`data-position`、段带 `data-u`、全部带 `data-x`/`data-y`；③`previewRecord` 全仓计数 **0**，`render.draw` 用 `connectorTool.draggingId()` 剔除被拖线（S88 断言 `domPaths===__p0-1`），hand/pending 均走 `preview.connector`→`route.previewPath`；④三路径预览真实调 `resolveAnchor`（hand/pending/armed 各 1 处）；⑤V20 12 格矩阵（4 候选×3 状态）只读 DOM `dataset`（kind/targetId/x/y/side/u），hand 用 `dragSampled.assertAtEnd`；⑥`segU` 为 `route.polylineUAt` 薄包装，`polylineLength/UAt/PointAt` 唯一实现于 `route.js`，u 写入 4 处 1e-6 保留；⑦我独立全量 **114/114 ×2**（189.5s/199.6s，含 V20），场景自证 grep=0。**残留（不销账）**：G3 未关闭——`clickBlank`/`clickNode` 仍 4 处直调 `pickSnap` 构造记录（施工方"pickSnap 仅内部实现"表述不准确，record 构造仍分散）；G6/G7 在 S4/S5 排期、G10 待下份复验、G11 待派发。S10 交付仍在工作区（未提交），Lead 提交后我按提交内容复核 hash 再最终确认。
- 2026-12-12 21:25（B6，M1 抽查 S11/G3，工作区交付未提交）：**G3 部分达成，不关闭**。✅：`pickSnap` 全仓仅 L131 定义 + L182 resolveAnchor 内部，公开 API 已移除；`clickBlank`/`clickNode` 0 处直调、全部改 `resolveAnchor`；`resolveAnchor` 五分支 record（element/container→attached_object，segment→seg_ref+position，endpoint/free→position）实现正确；`completeSegment`/`completeAnchor`/`complete` 已优先用 `pick.record`；S105（4 类候选点击完成 vs 预览 DOM data 一致，`__snap()` 只读 `.snap-mark` dataset）通过；我独立全量 **115/115**（151.2s，含 S105/V20），retake38 a/b 亦 115/115。❌ 残留：施工方"resolveAnchor 是唯一 pick→record 转换"不成立——hand `move()` 仍内联构造 rec（L213/219/221）且 `finish()` 提交 `preview.rec`；`startFromPick` 内联 `segStart`（L85）、`start()` 内联 `startRecord`（L36）、`complete()` freeStart 内联 endRec（L261）、`completeSegment`/`complete` 保留 fallback（L50/L275）、`bindSeg` 死代码仍构造 seg_ref（L287-292）；S105 只覆盖 click 路径，未覆盖 hand 拖拽完成 record 一致性。建议 S12：hand/finish/start/fallback 统一 `pick.record`、删 `bindSeg` 死代码、S105 增 hand 完成 record 断言；或 Lead 明确将 G3 范围缩减为 click 层并另立 G13（二选一，G3 才可关闭）。
