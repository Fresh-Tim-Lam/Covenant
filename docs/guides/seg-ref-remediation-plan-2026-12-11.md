# seg_ref 段绑定功能域整改计划（2026-12-11）

> **状态**：v1，2026-12-11（task-154，engineering-expert 组织产出，Lead 可直接按单派发）。
> **触发**：用户 2026-12-11 反馈「把线的端点锚在别的线上这一功能，相关所有都有 bug，希望团队重视，由软件工程专家谋划组织解决，**特别关注有锚点线重新路由**，测试人员要真实拖拽测试，然后就是看图片，这个限制真糟糕」（截图 toast：`段绑定失败：成环或引用链超过 8 层，已保持原端点`）。
> **用户裁决（本轮已确认）**：**去掉 8 层深度上限，只防真正的环**（A→B→A 等）。
> **依据**：`docs/design/connector-interaction-spec-v0.md` v0.3 §2.7/§2.8（本计划 S9 要求修订 v0.4）；`board-reference/{route,render,connector-tool,data,canvas,context}.js` 现状读码（2026-12-11）；`board-reference/evidence/review/independent-review.md`（15:47，100/100 PASS）。
> **范围**：只做组织与拆单；**本文件不写实现、不改源码/scenarios/evidence**。写域：`docs/guides/`。

## 0. 结论摘要（先看这 6 条）

1. **功能域整体判定：红（P0）**。不是单点 bug，而是「几何解析层（resolved 端点）与路由层（stale 端点）分裂」+「深度限制误拒」+「S3 拖拽写盘未原子」三类根因叠加，共 12 个风险点（§2）。
2. **用户主诉「有锚点线重新路由」的根因已定位（R1）**：`render.connectorGeometry` 的 `s/e` 已解析 `seg_ref`，但 `route.build` 走 `route.js::endpoint` **完全没有 seg_ref 分支**，仍用 `rec.position` 旧缓存 —— 于是**锚点手柄/数据跟着宿主动，画出来的线不动**（`g.d`/`g.points` 与 `g.s`/`g.e` 分裂）；命中、段吸附、junction、交点标记、bounds 全部用 stale points，连带 "相关所有都 bug"。
3. **toast 的 "8 层" 是假阳性**：`connector-tool.js::canBind` 沿**单一分支**（每宿主只跟随最后一个 `seg_ref`）做 `depth<=8`，9 条无环链也判失败；且 `render.js::endpoint` 另有 `depth<8` 静默降级 —— 与用户裁决直接冲突（S2/S9）。
4. **S3 拖端点不是原子操作**：`move()` 在 pointermove 里**逐帧写 `connector[end]`**；`exit()`/`cancel()` 清 `endDrag` 时**不回滚**（Esc/右键/失焦路径），拖拽中途退出会把线留在半途坐标（R5，S3）。
5. **测试是假绿**：S87/S90 的「跟随」断言用 `render.connectorGeometry(...).e` + 宿主 `polylinePointAt` 对照 —— **点在宿主线上是解析定义决定的恒真命题**，且从不读渲染路径 `d`；S87 re-route 步骤还直接 `d.x+=80` 改数据（非真实拖拽）。100/100 无法发现 R1（S8）。
6. **整改顺序**：**S0 失败剧本先行（红）→ S1 几何一致 → S2 去深度/真环检测 → S3 原子性 → S4 数据结算 → S5 junction/复制/UI 一致 → S6 性能 → S7 u 语义 → S8 独立复验 → S9 规范 v0.4**；S9 可与 S1/S2 并行。每里程碑 Lead 亲跑 + 场景测试员独立复验 + 用户 L6。

## 1. 功能域盘点（seg_ref 全部子场景 × 现状）

状态释义：**正常**=现有断言+代码一致；**可疑**=通过但依赖自证/边界未覆盖；**BUG**=代码级可证错误；**未覆盖**=无场景。

| # | 子场景 | 现状 | 证据（代码/场景） | 任务 |
|---|---|---|---|---|
| 1 | 创建吸附：元素框/元素环（A/B） | 正常 | `pickSnap` element/container 分支；S89 | — |
| 2 | 创建吸附：连线段（C，写 seg_ref） | 可疑 | `completeSegment`；S87 首步通过 | S1/S3 |
| 3 | 创建吸附：自由端点（D，坐标 junction） | 可疑 | S2 点击时 `clickNode` 只处理 segment，**端点候选被静默忽略** | S3 |
| 4 | 创建吸附：分区容器（E） | 正常 | S89 四边 0px | — |
| 5 | 绑定记录写入（seg_ref+position 缓存，不写宿主 turning_point） | 正常 | `completeSegment`/`finish`；S87 | — |
| 6 | S3 拖拽端点的逐帧预览/跟随 | **BUG** | `move()` 边拖边写记录（R5）；`findTarget` 仍是第二套命中（C2 未落地） | S1/S3 |
| 7 | **宿主线端点元素移动 → 宿主重路由 → 子线跟随** | **BUG** | `route.js::endpoint` 无 seg_ref；`render.connectorGeometry` 的 d/points stale（R1） | S1 |
| 8 | 宿主线自身也是段绑定（链式） | **BUG** | 每一层 `route.build` 都 stale；`render.endpoint` 另有 depth<8 截断（R3） | S1/S2 |
| 9 | 重路由后 u 参数稳定性（折点拓扑/段数变化） | 可疑 | u=归一化弧长，拓扑变化按比例映射会跨段跳（R4，语义未定义） | S7/S9 |
| 10 | 多子线同时跟随 | **BUG** | 同一根因（R1）+ 每子线每帧重建宿主路由（R9） | S1/S6 |
| 11 | 宿主删除级联降级 | 正常 | `data.js::remove` 已级联降级+toast；V6 | S4 回归 |
| 12 | 几何退化降级（宿主折点塌缩/长度<0.5） | **BUG** | `degradeBrokenSegRefs` **已定义但全仓无调用点**（R10 数据侧） | S4 |
| 13 | 成环检测（A→B→A） | **BUG** | `canBind` 单分支+深度，双端绑定/多分支环漏检（R11/R12） | S2 |
| 14 | 深度限制（用户裁决：去掉） | **BUG** | `canBind depth<=8` + `render.endpoint depth<8`；toast 文案含"8 层" | S2/S9 |
| 15 | 复制/粘贴（含 seg_ref 拒绝） | 可疑 | `canvas.duplicateSelection` 与 `context.paste` 判定重复且 toast 文案不一致；S71/V18 | S5 |
| 16 | 导出 lossy / 导入 | 正常 | `data.js::exportJSON` 降级；V15 | S4 回归 |
| 17 | undo/redo（快照含 seg_ref） | 可疑 | `normalize` 内的解析走全局 `BR.data.get`（board 参数被 route 忽略）；undo 后缓存重算时机未验证 | S4 |
| 18 | junction 交互（绑定端汇聚点禁拖） | 可疑 | 命中判定用 `rec.position` 缓存（canvas），渲染标记用解析点（render）→ 坐标源不一致 | S5 |
| 19 | 嵌套/多分区（section 移动/缩放） | 正常 | S89；attached 路径本身解析正确 | S8 回归 |
| 20 | 缩放/平移中操作 | 可疑 | 阈值换算正常，但 stale path 在缩放后仍错位（R1 同源） | S1/S8 |
| 21 | 性能（大量 seg_ref / 长链） | 未覆盖 | 无压测；解析无 memo，N 子线 × 宿主 route 重建（R9） | S6 |
| 22 | 测试与证据（真实拖拽/非自证/DOM 断言） | **BUG（流程）** | S87/S90 用 resolve 结果自证；无 `connector-line` 的 `d` 断言（5 个 path-d 断言场景均非 seg_ref） | S0/S8 |

## 2. 重点：有锚点线「重新路由」风险清单（可复现条件）

| # | 风险 | 触发/复现条件 | 影响 | 级别 |
|---|---|---|---|---|
| R1 | **子线路径不跟随**：锚点（g.s/g.e）动、`g.d/g.points` 不动 | 段绑定后拖动宿主端点元素/整拖/缩放，任意距离 | 用户看到的线仍停在旧锚点 → "断裂/不跟" | P0 |
| R2 | 双几何源：`g.points`(stale) vs `g.s/g.e`(resolved) | 同上；再在子线可见段上做段吸附/端点绑定 | 命中错位、吸附到旧位置 | P0 |
| R3 | 链式逐层 stale | A 端点锚 B 段、B 端点锚 C 段，拖 C 端点元素 | 第 2 层起跟随失效/跳变 | P0 |
| R4 | u 映射跳段 | 宿主从直线变 3/5 段绕障（元素移动导致重路由） | 同一 u 落到不同段 → 锚点瞬移 | P1 |
| R5 | S3 半途写盘 + 无回滚 | 拖端点途中 Esc/右键/pointercancel/失焦/切工具 | 记录留在半途坐标；再刷新看似"自己动" | P0 |
| R6 | junction/交点标记错位 | 宿主重路由后；或绑定端接近其他线 | 幽灵实心点/空心点、junction 拖不动或误拖 | P1 |
| R7 | bounds/属性面板/标签几何 stale | 选中含 seg_ref 的连线 | 侧栏坐标/信息与画面不符 | P2 |
| R8 | 缩放/平移期间错位 | 滚轮缩放/平移后 | stale path 与手柄继续分离 | P1 |
| R9 | 性能：每帧重复解析 | 50 条子线绑同一宿主，拖宿主元素 | 帧时间随子线数线性恶化、掉帧 | P1 |
| R10 | 退化未结算 | 宿主两折点塌缩/长度<0.5 | seg_ref 残留，渲染回退 position，无 toast/不降级 | P1 |
| R11 | 深度假阳性 | 9 条无环链再绑第 10 条 | toast「成环或引用链超过 8 层」——用户截图即此 | P0 |
| R12 | 环漏检 | 双端都带 seg_ref 的链、间接环 | 环被写盘；渲染 visited 后退回缓存 → 线"断" | P0 |

## 3. 8 层限制改造工程方案（按用户裁决：只防真正的环）

| 项 | 方案 |
|---|---|
| 3.1 语义边界 | 绑定图：每条「端点→宿主」是有向边（child→host，出度≤2）。**成环=有向图存在回路**；链长不限；同链可长（受对象总数自然限制）。渲染/解析**永不写盘**；非法旧数据（环/悬空 ref）标 broken，仅在数据结算点降级。 |
| 3.2 环检测算法 | 绑定候选 `c→h` 提交前：从 `h` 出发沿其**两端** `seg_ref` 边 BFS/DFS，若可达 `c` → 拒绝（成环）。visited 去重，迭代栈防深链爆栈；O(V+E)，E≤2V，单次绑定 ≤3V。**创建、S3 改绑、粘贴、导入/normalize 统一调用同一函数**。 |
| 3.3 渲染解析 | 单一解析入口（建议 `route.js::resolveEndpoint(rec, board, memo)`）；`route.build(connector, board, offset, resolved?)` 接受**预解析端点**；每帧 `memo: Map<connectorId, geometry>`（一次 draw pass 内复用，数据版本号 `data.rev` 变更即失效）；用**迭代拓扑解析**（先无 seg_ref 依赖者，再逐级）而非递归重入 → 深链不爆栈；旧数据环由 visited 兜底（标 broken、回退 `position`、不写盘）。 |
| 3.4 提示文案 | 成环：`不能绑定：会形成循环引用（A → B → A），已保持原端点`；删除全部「8 层」字样。退化/删除仍用现有 toast 文案。 |
| 3.5 一致性 | 路径 `d`、`points`、`s/e`、junction/交叉/命中/bounds/属性面板**必须取自同一次解析结果**（禁止任何一处再调 `position` 缓存）。`position` 仅在提交/结算/load 时更新，只作 fallback。 |
| 3.6 数据写点 | 退化降级由 `data.js::degradeBrokenSegRefs()` 在**数据变更结算点**执行（端点拖动结束、元素拖/缩放结束、undo/redo restore、remove、属性变更后；一次 save）；`normalize` 用传入 board 解析（禁止全局 `BR.data.get`）。 |
| 3.7 兼容/回退 | 旧 turning_point 数据照旧渲染、不迁移；导出仍 lossy（Q8 待用户裁决）；每项改动 = 独立提交，可单提交 revert，无数据迁移回退。 |

## 4. 修复任务单（Lead 可直接派发；串行按依赖）

> **派发纪律（L1）**：`board-reference/` 源码同一时刻只由 diagram-owner 一人写，S1–S7 串行派发；scenario-tester 只写 `scenarios/` 与 `evidence/review/`，不得改源码；每个任务的 `write_scopes` 精确到文件，Lead 派发前查 `team_task_list` 重叠并写 `lead-spawn`（task+mode）。

| 编号 | 优先级 | owner / 写域 | 目标 | 修复要点 | 验收标准（含真实拖拽剧本要点） | 依赖 |
|---|---|---|---|---|---|---|
| **S0** | P0 | scenario-tester / `board-reference/scenarios` + `evidence/review` | **失败复现先行（红）** | 新增 S91–S96（断言**不得**用 `connectorGeometry`/`pickSnap` 作判据）：S91 宿主元素真实拖拽→子线 `path.connector-line` 的 `d` 末点逐帧≈解析锚点（≥20 帧采样）；S92 10 层链允许绑定、真环拒绝且文案无"8 层"；S93 S3 拖拽中 Esc/右键/取消→记录 byte-equal 回滚；S94 段/端点命中一致性（可见段再绑、junction 命中）；S95 链式 3 层 + undo/reload/export；S96 50 子线性能采样 | 全部**跑红**并附 report/截图；失败剧本路径写入报告 | — |
| **S1** | P0 | diagram-owner / `board-reference/{route,render,connector-tool,data,ui}.js` | **几何一致性核心（修 R1/R2/R3/R6/R7/R8）** | `route.endpoint` 支持 seg_ref；`route.build` 接受预解析端点；`connectorGeometry` 的 `d/points/s/e` 同源；`pickSnap`/段吸附/junction/交叉/bounds/属性面板全部改用同一解析几何；链式逐层正确 | S91 绿；宿主元素真实拖拽（上/下/左/右/斜向大距离）子线端点与可见线端误差 ≤0.5px、逐帧变化；现有 100 场景（含 V 系列）不回归 | S0 |
| **S2** | P0 | diagram-owner / `connector-tool.js` + `render.js` + `data.js` + `context.js` | **去 8 层 + 真环检测（R11/R12）** | 删除 `canBind` 深度与 `render.endpoint` depth<8；新环检测按 §3.2（双端、迭代、visited）；创建/S3/粘贴/导入统一调用；文案按 §3.4 | S92 绿：10 层链可绑、`9→10` 不误拒；A→B→A 与三节点环拒绝+toast 无"8 层"；旧数据含环不崩溃、结算时降级 | S1 |
| **S3** | P0 | diagram-owner / `connector-tool.js` + `canvas.js` + `context.js` | **S3 原子性 + 统一命中（R5 + C2）** | 拖拽期只写 `endDrag.preview`（零数据写入），pointerup 一次提交；Esc/右键/pointercancel/失焦/切工具统一回滚 `d.old`；删除 `findTarget` 连线用途，S2/S3 目标统一走 `resolveAnchor`；修 `completeSegment` 首端点重算 bug；补 hover 段/端点实时预览 | S93 绿：hover 前后 `JSON.stringify(board)` 不变；取消后记录 byte-equal；预览落点=提交落点；元素→段创建时第一端点记录不跳变 | S1 |
| **S4** | P1 | diagram-owner / `data.js` + `route.js` + `app.js` + `canvas.js` | **数据结算/持久化（R10 + board 纯度）** | `degradeBrokenSegRefs` 接到结算点（拖/缩放结束、undo、remove、属性变更后）；`normalize` 用传入 board 解析；`position` 缓存更新策略；导入含环数据降级 | S95 绿（undo/reload/export/delete/退化）；grep 证明全局 `BR.data.get` 不参与解析；现有 V6/V15 不回归 | S1–S3 |
| **S5** | P1 | diagram-owner / `canvas.js` + `context.js` + `render.js` + `ui.js` | **junction/交叉/复制/UI 一致（R6）** | junction 命中用解析坐标（不用缓存）；绑定端汇聚点禁拖保持；cross/bounds/属性面板取同一几何；复制/粘贴判定与文案统一 | V16/S54–56/S51–53/S66/S68/S69–71/S76 全绿 + S94 绿；绑定端 junction 点击与渲染点一致 | S1/S4 |
| **S6** | P1 | diagram-owner / `route.js` + `render.js` | **性能与长链（R9）** | 每帧 memo + `data.rev` 失效；迭代解析；50 子线/50 链压测 | S96：200 节点+50 子线，拖宿主端点 60 帧，平均 draw ≤16ms、无掉帧告警；长链 50 层可解析不卡死 | S1/S2 |
| **S7** | P1 | diagram-owner（语义需用户裁决时由 Lead 提 Q）/ `route.js` + `render.js` | **u 语义与重路由稳定性（R4）** | 定义宿主拓扑变化时 u→落点规则（默认弧长比例），给出跳变上限或提示；补语义说明 | 宿主直线→绕障（段数 3→5）、缩放 0.5x/2x 下锚点不跨段跳变（或按约定可解释）；对应场景绿 | S1 |
| **S8** | P0 | scenario-tester / `scenarios` + `evidence/review` | **测试套件升级 + 独立复验** | 改造 S87/S90：全部改**真实鼠标拖拽宿主元素**（禁止 `d.x+=80` 直接改数据）+ DOM `d` 断言 + 数据断言双判据；S91–S96 转绿；全量两次独立运行；grep 自证=0 | 两次运行全绿、`pageErrors=0`、无 `-failure.png`；`connector-line` `d` 断言覆盖所有 seg_ref 场景；复验报告含逐项实测表 | S1–S5 |
| **S9** | P1 | connector-designer / `docs/design/connector-interaction-spec-v0.md`（+附录） | **规范 v0.4** | 去 8 层与真环定义、环检测时机；toast 文案；u 语义与 broken/degrade 写点；测试判据（禁自证/DOM 断言）；与用户裁决对齐 | Lead 批准后状态行改「生效」；与 S2/S7 实现一致；附录 V14 改写（深度→环） | 用户裁决（已给） |

**执行节奏（里程碑）**：M1=S0+S1（止血：路径跟随）→ M2=S2+S3（去深度/环/原子性）→ M3=S4+S5+S6+S7（一致性/数据/性能/语义）→ M4=S8+S9（复验+规范生效）。**每个任务完成即 Lead 亲跑对应门禁**；M1/M2 后各来一次独立复验；全部完成 + 用户 L6 后放行。

## 5. 测试要求（给 scenario-tester；同步写入 v0.4 §5）

| 类别 | 必测场景 | 断言方式（硬要求） | 禁令 |
|---|---|---|---|
| 真实拖拽 | 拖宿主线端点元素（4 方向+斜向+大距离）、拖宿主整线、缩放进/出、分区移动/缩放 | `page.mouse.down/move(≥12 步)/up`；逐帧 sampleEval 采样 | 禁止直接改 `x/y` 造状态（S87 现状违反） |
| 路径跟随（核心） | 段绑定后宿主重路由，子线端点跟随 | 读 DOM：`document.querySelector('path.connector-line[data-node-id=<子线>]')` 的 `d` 末点/首点 vs 解析锚点（≤0.5px）；帧间 `d` 必须变化；锚点手柄中心 == 路径端点 | 禁止只用 `render.connectorGeometry(...).e`（自证） |
| 链式 | 3 层、10 层、50 层链式绑定 | 拖最外层，逐帧全链路径端点跟随；seg_ref/u 不丢 | — |
| 环/深度 | A→B→A、三节点环、10 层无环链、双端绑定分支 | 环拒绝+toast（无"8 层"字样）；10 层允许；数据无环 | — |
| 原子性 | S3 拖拽中 Esc/右键/pointercancel/切工具 | hover 期间 board JSON 不变；取消后记录 byte-equal；提交只一次写 | — |
| 数据 | undo/redo、reload、导出 lossy、导入、删除宿主、退化 | 数据记录 + 重新渲染后路径断言；导出无 seg_ref、导入端点自由但渲染不报错 | — |
| junction/交叉 | 绑定端汇聚点、绑定端与自由端点重合、line 相交标记 | DOM `cross-mark`/`junction-mark` 坐标与解析点一致；绑定端禁拖+toast | — |
| 性能 | 50 子线/50 链拖拽 | 帧采样 `performance.now()` 统计，给出均值/p95 | — |
| 反自证审计 | 全量 scenarios | `grep -E "pickSnap|resolveAnchor|segPoint|connectorGeometry" scenarios/*.json` 仅允许诊断用途出现，**不得作为唯一判据**；验收时逐条标注判据来源（DOM/数据） | — |

**证据**：实现者 `board-reference/evidence/<Sxx>/`；复验者独立目录 `board-reference/evidence/review/retake<NN>-<日期>/`，两次运行；截图只作补充，**不得作为唯一证据**（用户明确批评"看图片"限制）。

## 6. 不做什么（避免范围膨胀）

| # | 不做 | 理由 |
|---|---|---|
| N1 | 恢复「宿主插 turning_point」旧语义 | 已被 Q2 段引用绑定替代，且是历史 bug 源 |
| N2 | 改 board-v1 对外格式持久化 seg_ref | Q8 未裁决；当前导出 lossy 已够用 |
| N3 | 端点-端点绑定跟随（junction 动态跟随） | 用户裁决只要求"锚到连线上"跟随；端点 junction 保持坐标语义 |
| N4 | 多宿主/一端点绑多段 | 语义未定义，v0 不做 |
| N5 | 批量绑定 UI、跨 board 引用 | 无需求 |

## 7. 与现有规范/流程的冲突（Lead 裁决项）

| # | 冲突 | 处理 |
|---|---|---|
| C1 | 规范 v0.3 §2.7「引用链深度 ≤8」与用户本轮裁决（只防环）冲突 | S9 修订 v0.4；S2 实现以用户裁决为准（用户 > 文档） |
| C2 | S87/S90 通过 `render.connectorGeometry` 自证，违反流程规范 R-T2「禁止以被测实现函数作 PASS 判据」 | S8 改造；S0 新场景从一开始就用 DOM/数据双判据 |
| C3 | 15:47 的 100/100 PASS 是在 C2 条件下取得，不能作为放行依据 | Lead 待办：撤销该批次放行结论，等 M4 复验 + 用户 L6 再放行 |
| C4 | 用户「看图片这个限制真糟糕」= 不接受截图/视觉抽查作为验收主证据 | 本计划 §5 强制真实拖拽+DOM 断言；截图仅补充 |
| C5 | task-143 约定"一个文件 ≤300 行"，实际交付主文件 300+附录 80 | Lead 已在派发照会；S9 修订时保持同约定并追认（见 G2 评审记录） |
