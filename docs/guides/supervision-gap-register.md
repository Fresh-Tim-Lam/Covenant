# seg_ref 缺口跟踪表（supervision-gap-register）

> **用途**：软件工程专家（engineering-expert）监督闭环的**唯一缺口账本**（机制 M4，Lead 2026-12-12 批准）。每批抽查/用户反馈新增或更新行，**只增不删**；状态变化必须附证据与任务 id。
> **来源**：`docs/guides/seg-ref-supervision-audit-2026-12-12.md`（初版 G1–G12）+ Lead 裁决（S4–S7 排期）。
> **维护**：engineering-expert（写域 `docs/guides/`）；Lead 每批复验前看本表 open/排期数；实现者回报须引用 G 编号。
> **状态枚举**：`修复中`（已有任务在跑）/ `排期`（Lead 已裁决，等派发）/ `待派发`（缺口已确认、无任务）/ `待验证`（机制/流程项）/ `verified`（证据满足关闭条件，保留行）。
> **关闭规则**：关闭条件必须是**可执行检查**（命令/DOM 断言/文件路径），不接受"已修"口头；由 engineering-expert 复核后改 `verified`。

## 1. 缺口表（G1–G12）

| ID | 缺口摘要 | 级别 | 状态 | owner | 关闭条件（可判定） | 关联任务/证据 |
|---|---|---|---|---|---|---|
| **G1** | pending 第二点移到连线段/自由端点时无吸附标记（.snap-mark/.snap-halo） | P0 | 待验证（已修待提交） | diagram-owner | S103 入库后全量场景全绿（112→113）＋独立复验真实拖拽断言 `.snap-mark` 出现在段上 <2px | task-168 交付后复核：**本机跑 S103 通过（22 步，真实鼠标）**，marker 参数与 markHtml 已落地；待 Lead 提交 + 全量 113 绿 + 独立复验 → verified |
| **G2** | 三路径预览渲染未复用：armed=`preview.snap/snapPoint`、pending=`preview.connector`、hand=`snap/snapPoint`+`render.previewRecord` | P0 | 待派发（T168 未达标） | diagram-owner | `grep "snap-mark\|snap-halo" board-reference/preview.js` 命中**仅 1 个函数**（同一 mark 产生处）；三路径矩阵场景通过（同候选三状态 class/坐标/目标一致） | task-168 交付后复核：`snap-mark` 仍出现在 **4 个函数**（markHtml / connector / snap / snapPoint，5 处字符串）→ 建议返工或新开 S10（抽 `preview.mark` 单一函数，snap/snapPoint/connector 复用） |
| **G3** | `resolveAnchor` 定义导出但全仓 0 调用；record 在 complete/completeSegment/move/finish 4 处重复构造（规范 C1/C3） | P1 | 待派发 | diagram-owner | `grep "resolveAnchor("` 有 ≥3 处真实调用；4 处 record 构造收敛为 1；三路径矩阵通过 | 待开任务 |
| **G4** | 在途修复自身重复：`markHtml` 与 `snapPoint` HTML 同款拷贝（第 4 份） | P1 | 待派发（T168 未达标） | diagram-owner | 与 G2 同条件：`snap()`/`snapPoint()` 复用同一 mark 函数；preview.js 内无重复 mark 字符串 | task-168 交付后复核：未复用，仍 4 处产生 → 与 G2 并案返工 |
| **G5** | 路由预览双实现：pending=`preview.connector`+`avoidOffset`；hand=`connectorGeometry`+`offsetFor` | P2 | 排期 | diagram-owner | pending/hand 同一候选的 route-preview 由同一入口产生（同 resolved 端点/ignore 集），矩阵场景 path 一致 | 排期（Lead 后续批次） |
| **G6** | junction 命中用 `rec.position` 缓存、渲染用解析点，坐标源不一致 | P1 | 排期（S5） | diagram-owner | junction 检测改用 `connectorGeometry` 解析点；含绑定端汇聚点点击/禁拖与渲染点一致；S5 验收 | 计划 §4-S5 |
| **G7** | `degradeBrokenSegRefs` 无调用点：宿主几何退化不降级、无 toast | P1 | 排期（S4） | diagram-owner | `grep "degradeBrokenSegRefs("` ≥1 真实调用；在「端点拖动结束/元素移动缩放结束/undo/remove/属性变更」后触发并一次 save；V6+退化新场景通过 | 计划 §4-S4 |
| **G8** | 规范 v0.3 仍写「引用链深度 ≤8」，与用户裁决/代码（只防环）不一致 | P1 | **verified（完全关闭 2026-12-12）** | connector-designer | 规范 v0.4 生效；文档内无「深度≤8」字样；环检测/文案/u 语义与代码一致；Lead 批准 | **2026-12-12 G2 复审批准 + 状态行已改「v0.4 已生效」**（spec sha 874c54cd…f4b5）：主文件「8 层/深度≤8/引用链深度」计数=0；只防真环、无上限、统一文案；A.3-G8 已标注。关闭完成。 |
| **G9** | 用户报告的 S103 未入库（untracked）+ 断言含 `throw new Error('S103D=…')` 调试语句 + `.tmp-s103/` 未清理 | P0 | 待验证（已修待提交） | diagram-owner（scenario-tester 复核） | S103 由 `git ls-files` 可见、无 `throw`/调试输出；`.tmp-s103/` 清理或加入忽略；113/113 全绿 | task-168 交付后复核：`throw` 已删、`.tmp-s103/` 已清理、S103 22 步通过；**仍未入库（untracked）**，等 Lead 提交后改 verified；另独立全量复跑 111/113（V19a/V19b 失败）待归因 |
| **G10** | 复验 PASS 自述 S4–S7 未做，但 Lead 放行未显式接受/排期 | P1 | 待验证 | lead（机制 M5） | 下一份独立复验报告含「未覆盖项」节，且放行记录含「接受/排期/阻塞」三选一裁决 | 机制 M5 |
| **G11** | 复制/粘贴判定重复、文案不一致（canvas vs context） | P3 | 待派发 | diagram-owner | 单一 `copyGuard` 函数被 canvas/context 共用；两处 toast 文案一致；S71/复制场景不回归 | 待开任务 |
| **G12** | u 量化 1e-6（规范 1e-4）；`segU` 与 `polylineLength/polylinePointAt` 双套弧长数学 | P3 | 排期（规范侧已关闭，代码侧待派发） | diagram-owner | 规范侧：u=1e-6、唯一弧长权威、禁 `u*L`（**v0.4 已落**）；**代码侧**：`connector-tool.js::segU` 删除或改薄包装、grep 仅一套弧长数学、u 写入 1e-6 复验 | v0.4 §2.7 R-2.7a 已关闭规范侧；代码侧建议并入 S10 |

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

> **新增规则**：任何用户反馈、独立复验未覆盖项、抽查发现的双套逻辑/规范偏差，**先落 G 行再修**；G 编号不复用。每批复核后更新统计行。

## 4. 更新记录

- 2026-12-12：初始建表（B1，G1–G12 + S4–S7 排期）；等待 task-168 提交后复核 G1/G2/G4/G9。
- 2026-12-12 20:15（B2，T168 交付复核，工作区未提交）：**G1 通过**（`node board-reference/run-scenarios.mjs --only S103 --out <temp>` → PASS，22 步真实鼠标；pending 段/元素预览与完成均绿）；**G9 部分通过**（S103 `throw` 调试语句已删、`.tmp-s103/` 已清理，但 S103 仍 untracked 未入库，等 Lead 提交）；**G2/G4 未通过**（task-168 附加验收「`.snap-mark` 仅 1 处产生」不达标：markHtml / connector / snap / snapPoint 共 4 个函数产生，5 处字符串；仍是"新增第 4 份"而非抽公共函数）→ 建议 Lead：先提交 G1/G9 修复交付用户 bug，G2/G4 返工或新开 S10（`preview.mark` 单一 mark 函数 + 三路径矩阵跨状态对照），不阻塞用户侧。
- 2026-12-12 20:25（B3，G2 复审 v0.4）：R1–R6 逐项 diff 核实通过（segPoint 量纲/去 render.previewRecord+S3 渲染规则/mark data 属性/A.3 编号对齐/R-2.7f 边界/§4 措辞）→ **批准 v0.4**，Lead 改状态行「生效」；**G8 → verified**（文档侧无层数上限）；**G12 规范侧关闭、代码侧排期**（`segU` 仍为独立弧长实现，建议并入 S10，关闭条件：删除/薄包装 + grep 单套弧长 + u=1e-6）；G1/G2/G3/G4/G5/G6/G7/G9/G10/G11 状态不变；独立全量复跑 111/113（V19a/V19b），按 C4/M5 需两次独立重跑归因后方可宣称 113/113。
- 2026-12-12 20:35（B3 收尾）：**G8 完全关闭（verified）**——v0.4 状态行已改「已生效（G2 最终复核批准，R1–R6 落文核实通过）」（spec sha `874c54cd…f4b5`）；G12 维持「规范侧关闭/代码侧排期」，已并入 **S10（task-172）第 6 项**（segU 删/薄包装 + 单套弧长 + u=1e-6）。S10 `blocked_by task-171`（复验防干扰）；S10 完成后由 engineering-expert 做 M1 抽查（重点 G1/G2/G4/G5/G12），G1/G9 待 Lead 提交后改 verified。
