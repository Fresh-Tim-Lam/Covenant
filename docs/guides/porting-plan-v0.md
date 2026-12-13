# board-reference 画板 → Covenant 移植工程方案 v0（讨论稿）

> **状态**：v0 讨论稿（2026-12-13，engineering-expert 产出，**待甲方拍板**；本文件不写实现、不改源码/scenarios/evidence）。
> **甲方原话（逐字）**：「复杂节点里面我只满意生命线和激活块，其他做的都不行；其实我们飞书画板到这里，已经差不多了，已经达到我对那个操作手感的干净；接下来就是回到 covenant，我们讨论一下怎么移植；过程中我们务必遵循软件工程规范，我是甲方。」
> **依据**：本仓现状读码（packages/、schema/、examples/、board-reference/、docs/conventions/、docs/design/）；`docs/guides/engineering-process-v1.md`（G0–G7 生命周期）；`docs/design/frontend-architecture-v1.md`（D1–D8 先行决策）；`docs/design/complex-node-gap-analysis-v0.md`（复杂节点差距 v0.1）。
> **讨论稿原则**：先给事实与选项，再给推荐；**待裁决项集中 §9**，甲方未拍板前不进入实现。

## 0. 结论摘要（先看 6 条）

1. **推荐方案 C（混合）**：把 board-reference 的「画板交互引擎」提炼为独立包 `packages/board-engine`（渲染/命中/连线/锚点/段绑定/分区/成组/复杂节点），**嵌入现有 `packages/web` app 壳**（已具备 viewer-data/v2、无限画布、悬浮窗、声明式编辑器、pending patch 导出），数据经 adapter 读写 Covenant 文档；**不在 html.ts 内移植**（E2 + L12 棘轮双重否定）。
2. **目标形态**：画板是**编辑 Covenant 图的一种视图**（operation/geometry 视图），Covenant doc（`.cvn.yaml`）是唯一事实源；写回走既有 patch → patch-check/gate → apply/serve edit-flow 管线；旧 viewer（html.ts 1948 行）冻结、P3 后删除（延续 frontend-architecture D8 双轨替换）。
3. **最大风险不是渲染，是数据映射**：Covenant kernel 无「端点锚在另一条线段的 u 值（seg_ref）」「表格单元格槽位」「时序 lifeline/activation」「思维导图树边」的一等字段；这些必须走 schema 扩展或 view 层约定——**需甲方授权 schema v0.1→v0.2**（§3/Q2）。
4. **复杂节点质量**：甲方只认可 lifeline/activation；其余（table/mindmap/sequence/image-svg/group 等）**验收未闭环**（板侧 P0-1…P1-5 已在 12-13 提交，复杂节点差距清单 v0.1 的 P0 结论已部分过时）。移植 P1 必须按类型分批验收，不得以「已移植」代替「甲方满意」。
5. **工程节奏**：4 阶段（P0 数据映射原型 → P1 交互/渲染 → P2 写回/校验/撤销 → P3 联调/甲方验收），agent 团队口径粗估 **40–55 人日**（约 8–11 周）；每阶段强制 G0–G7 门禁 + 独立复验 + 甲方点检（L6）。
6. **立即需要甲方拍板的 6 个问题**见 §9；其中 Q1（目标形态）、Q2（schema 扩展授权）、Q3（复杂节点优先级）不裁决，P0 无法开工。

## 1. 现状调研（事实基线）

### 1.1 Covenant 侧

| 项 | 现状 | 证据/约束 |
|---|---|---|
| 包结构 | 14 个：core/layout/render/web/editor/patch/diff/profile/validate/indexer/ai/adr/cli/mcp | `packages/*`；写域按 `team/README.md` 分组 |
| 数据格式 | `schema/kernel.schema.json`：`covenant/id/profile/meta/elements/relations/frames/labels/views/annotations/links/constraints`；`.cvn.yaml` 零改动是硬边界 | `$defs.element/relation/frame/label/view/layout/canvas`；`examples/*.cvn.yaml` |
| 视图/几何 | `views[].layout.pins`（元素坐标）、`views[].canvas.viewport/ink/embeds`、`present.node_style` | 位置/绘制/嵌入已有承载位，但不是 board-v1 形状 |
| 旧 viewer | `packages/render/src/html.ts` **1948 行**（已拆出 `viewer/` 子目录：10 个 `script-*` 片段 + projection 与测试，共 21 文件的职责分层）；**E2：脚本批量改模板串→48/52 DOM 测试全挂，连续 3 次**；L12 棘轮：存量冻结只许减 | `docs/conventions/file-granularity.md`；AGENTS E2 |
| 新前端 | `packages/web`：shell（viewer-data/v2 投影）+ app（无限画布 IC-1、悬浮窗、图例/标注/CDV、放置工具、**M3a 声明式编辑器**：pending add/remove/replace → 导出 covenant/patch JSON） | `packages/web/src/{shell,app,contract}`；`build --web`（`web-build.ts`） |
| 当前交互能力 | 可看/批注/悬浮窗/视图缩放平移/元素放置（列表→ghost→点击）/**编辑走表单+patch 导出**；**无**直接拖拽/缩放/连线绘制/锚点/段绑定 | 与 board-reference 的能力差是本次移植主体 |
| 构建链 | `pnpm typecheck / test / verify / build:html / build:bundle`；`build:html` 默认仍走旧 `renderHtml`（`dist/covenant.html` 801KB，12-08）；`build --web` 走新前端 | `packages/cli/src/build.ts`、`web-build.ts` |
| 写回链 | `patch/apply` + gate 管线（`patch-check`）；`editor` 包 applyEdits/parseEdits/unifiedDiff；`serve --edit` + `edit-flow`：预览写 `<doc>.edited.cvn.yaml` → accept 写回+备份+审计 | `packages/{patch,editor}/src`、`packages/cli/src/edit-flow.ts` |
| 验收 | golden SVG（零 diff）、26 张示例图、DOM 测试、真实浏览器点检（L6，Agent 不得替代） | `pnpm verify`、`docs/guides/engineering-process-v1.md` |

### 1.2 board-reference 侧（资产）

| 项 | 现状 |
|---|---|
| 模块 | **18 个**：canvas/render/data/connector-tool/preview/route/anchor/shapes/table/payload/mindmap/sequence/segment-text/section-tool/context/ui/app/icons（约 300KB 纯 JS，零依赖，`file://` 可用） |
| 能力 | 全屏画布/视口（0.2–4 缩放、空格/中键/右拖/双键平移）；元素 7 基础图形+**48 形状**；文字/便签/分区（真容器、可嵌套 5 层、归属策略可切）；连线状态机 S0–S3（点击-点击、端点手柄、吸附分层/并列/防抖）、**锚点判定**（元素框/元素环/连线段/自由端点/分区容器）、**段绑定 seg_ref**（u 弧长、跟随重路由、链式、环检测、复制/粘贴/导出降级）、junction/交点/避障/最小间距；画笔/高亮笔；**复杂节点**：表格（M1，四类共用 Table 结构）、成组（M3）、image/svg 负载（M2）、思维导图 7 布局（M4）、时序 lifeline 8 类型/activation/combined_fragment（M5）；**分段文本**；本地持久化/导入导出/40 步快照 undo；`window.BoardReference` agent API |
| 测试 | **192 个场景**（191 已入库 + S191 在途；真实 Edge 逐步骤 + 截图 + report.json；含 seg-ref 专项 S87–S105/V20 等，真实拖拽 + DOM 判据 + 自证审计=0）。README 仍写 61 场景/12 脚本 → **文档漂移，移植前须刷新** |
| 产物 | `dist/board.html` 319KB 单文件；`run-scenarios.mjs` 本地验收（不进页面运行时） |
| 已知短板 | 复杂节点仅 lifeline/activation 获甲方认可（P0-1…P1-5 落地后需逐类复验）；README/API 与实现漂移；无 TS/无单测框架（靠场景）；性能只覆盖 191 场景规模 |

### 1.3 关键差异

| 维度 | Covenant | board-reference |
|---|---|---|
| 数据本质 | schema 驱动语义图（element/relation/frame/label/annotation + profiles） | 自由画板（board-v1 nodes，几何/样式为主） |
| 编辑单位 | 文档对象 + patch op（JSON patch 风格） | 画板节点（DOM/SVG 直改） |
| 布局 | `@covenant/layout` 自动布局（rank）+ pins 覆盖 | 手动摆放，仅避障/最小间距 |
| 交付 | CLI + 单文件 HTML（构建期静态渲染） | 单文件 HTML（运行时画板） |
| 一致性来源 | gate/schema/校验（patch-check） | 场景测试（192） |
| 交互成熟度 | 查看/批注强，编辑弱 | 编辑/手感强，语义弱 |

## 2. 目标形态（三选一，推荐 ①）

| 选项 | 描述 | 判断 |
|---|---|---|
| **① 画板编辑 Covenant 图（推荐）** | 画板作为 Covenant 文档的一种**编辑视图**：doc→adapter→画板引擎投影；画板操作→adapter→patch→写回 `.cvn.yaml` | 语义/写回/agent 一致；契合「回到 Covenant」；工作量可控 |
| ② 画板产出 Covenant 格式 | 画板独立运行，导出 `.cvn.yaml`/patch 导入 Covenant | 两套 UI/两套数据，长期漂移；只适合过渡 demo |
| ③ 双产品并行 | 画板与 Covenant 各自演进 | 否决：维护成本×2，违背单一事实源 |

**推荐 ①**：Covenant doc 为唯一事实源；画板只是 view/editor；旧 viewer 冻结至 P3。

## 3. 数据映射（核心设计，需 schema 裁决）

| board-reference 概念 | Covenant 承载位 | 映射规则/差距 |
|---|---|---|
| composite_shape（48 形状） | `elements[]`（kind） + `views[].present.node_style`/`props` | kind 由 profile 词表决定；形状→视觉样式需 view 层扩展（Q2） |
| connector（start/end 锚点、routing） | `relations[]`（from/to）+ `routing`/`waypoints`/`ports` | 元素锚点→`ports`（side/position 映射）；自由端点/坐标→`routing` 扩展或 view 层 |
| **seg_ref（端点锚到另一 relation 的线段 u）** | **无对应字段** | **Q2 必答**：扩展 relation.routing.endpoint 引用（推荐）或仅存 view 层（不可写回语义） |
| section / group / swimlane | `frames[]`（members/parent/axis/order/overlap） | 基本可映射；「真容器嵌套」→ frames.parent；成组归属→frame assign |
| text_shape / sticky_note | `labels[]`（attach/offset/x/y）或 `elements` | 按语义选：说明性→label；独立实体→element |
| paint（画笔） | `views[].canvas.ink` | 已有承载位（数组，结构待定） |
| image / svg 负载 | `views[].canvas.embeds` 或 element.props | 需定义 media 引用/内联策略（禁外部请求） |
| table（cells/merge/row_sizes） | 无对应 | Q2：新增 element kind `table` + props 结构化（或 view 层），M1 spec 已备 |
| mindmap（树边/7 布局） | relation 树边 + `frames`/layout | 树边=relations；布局→view.layout.engine 扩展 |
| sequence（life_line/activation/fragment） | 无对应 | Q2：新增 element kinds + frame 语义，M5 spec 已备 |
| 几何（x/y/w/h/angle/z/parent） | `views[].layout.pins` + canvas.viewport | 复用 pins（`[x,y]`）；angle/z 需 view 扩展 |
| undo/redo 快照 | 运行时命令栈 + 文件 rev/备份 | 与 edit-flow 的 preview/accept 对齐（Q5） |

**映射原则**：语义进 doc（可 diff/可校验/可被 agent 读），纯视觉进 view（不污染语义）；**禁止出现第二持久格式**；导出 `.cvn.yaml` 必须经 gate 校验。

## 4. 方案选项（A/B/C）

| 项 | A 新包引擎（board→packages/board + adapter） | B 重写现有 viewer（html.ts 内移植） | **C 混合（推荐）** |
|---|---|---|---|
| 做法 | 画板整体提炼为 `packages/board`，Covenant viewer 嵌入；adapter 双向 | 在 `packages/render/src/html.ts` 内逐段移植交互 | 渲染/交互引擎抽 `packages/board-engine`；壳/编辑器/写回复用 `packages/web` app |
| 优点 | 边界清晰；板能力完整保留 | 改动集中、交付形态不变 | 复用已验证 app 壳（viewer-data/v2、悬浮窗、编辑器、patch 导出）；引擎可独立演进；L12 友好 |
| 风险 | 两套 app 壳（board + web）重复，悬浮窗/批注/图例要再对齐；包引用关系复杂 | **E2 重演风险高**（模板串+全局脚本）；L12 棘轮禁止增长（1948 行冻结）→ 只能拆不能加；回归范围最大 | 引擎与 web app 的渲染职责需切清（画板 view vs 文档 view）；adapter 是单点复杂度 |
| 依赖 | 新增 packages/board；web 壳接入；adapter | render/layout 深度改动 | web + 新 board-engine + adapter + patch/serve |
| 粗估 | 35–45 人日 | 25–35 人日（+返工风险 1.5×） | **40–55 人日**（分阶段见 §6） |
| L12/E2 处置 | 新包按 ≤300 行/文件拆（~40–60 文件，子目录 README） | 只能从 html.ts **减**行；禁止脚本批量改（E2） | 新包 ≤300 行；旧 html.ts 冻结、P3 删除；web app 现有 ≤300 行约束继续 |

**推荐 C**：board-reference 的价值在「交互手感/几何引擎」，不在「壳」；Covenant 新前端已有壳/编辑器/写回出口，把引擎抽出嵌入是唯一同时满足「手感保留 + 写回规范 + L12/E2」的路径。**不推荐 B**（E2 前科 + 棘轮方向相反）；A 可作为 C 的退化备选（若 web app 壳与画板壳冲突不可调和）。

## 5. 分阶段路线（4 阶段，每阶段可独立验收）

| 阶段 | 范围 | 交付物 | 验收门（G0–G7 + 专项） | 风险 |
|---|---|---|---|---|
| **P0 数据映射原型**（~2 周） | kernel↔board 映射表定稿；10 元素+3 关系+1 分区+2 连线**纵切**；adapter 只读→doc→viewer-data；Q1/Q2 裁决落文 | `docs/design/porting-architecture-v0.md`（9 节模板）；`packages/board-engine` 骨架（仅 data/adapter + 单测）；纵切 demo HTML | G0 原话入 `todo/requests.md`；G1 设计 + G2 评审批准；demo 甲方点检（L6）；`pnpm verify` 绿 | 映射争议（seg_ref/复杂节点）；Q2 未裁决则阻塞 |
| **P1 交互/渲染**（~3 周） | 引擎移植：canvas/viewport、render、connector-tool（S0–S3 状态机按 connector-interaction-spec v0.4）、anchor/preview/route、shapes、section/group、segment-text、table/mindmap/sequence（按甲方 Q3 优先级分批） | `packages/board-engine/src/**`（≤300 行/文件）；场景移植（先 40 个核心：S1–S10/S13–S22/S77–S104/V20）；场景 harness 改造（真实 Edge） | G3 实现自检（typecheck/test/granularity/场景）；G4 门禁原文；G5 独立复验（真实浏览器 + DOM 判据，禁自证）；每类复杂节点单独甲方点检 | 复杂节点验收不通过→范围收缩；性能（>300 元素） |
| **P2 写回/校验/撤销**（~2 周） | 画板操作→pending ops→patch ops；patch-check gate；apply 写回+备份+rev；运行时 undo/redo；agent 读写 API | adapter 写回层 + `patch` 对接；`serve --edit` 画板入口；审计日志；写回场景（add/remove/replace/失败回滚/并发 rev） | G3/G4 + patch-check 全绿；G5 独立复验（含失败注入）；甲方点检「编辑不破坏 doc 语义」；golden 零 diff | 写回丢失/冲突；undo 与文件 rev 不一致；权限边界 |
| **P3 联调/验收**（~2 周） | 全量 192 场景移植 + 26 示例文档回归；旧 viewer 冻结→删除；文档同步；性能优化；发布门 | 全量场景报告（≥2 次独立复验）；`docs/design` 终稿；`todo/plan.md` 更新；单文件 HTML 产物 | G5 两次 PASS；G6 Lead 亲跑；G7 提交（含 Decision/Why）；**甲方 L6 点检 OK** 才放行 | 旧 viewer 删除回归；192 场景 flaky；交付形态（单文件）约束 |

**P0 必须先行**：映射未定就写引擎=返工（board 侧 18 模块 ~300KB 与 Covenant schema 的语义差是主要成本）。

## 6. 规范落实（本项目硬要求）

| 项 | 做法 |
|---|---|
| 设计先行 | P0 先出 `docs/design/porting-architecture-v0.md`（9 节：术语/状态/判定/数据映射/不变量/验收场景/冲突/待裁决/落地映射），G2 评审后才动代码 |
| 任务拆分/写域 | 按文件夹派发（`packages/board-engine/src/{data,canvas,interaction,render,adapter}` + `packages/web/src/app/{board}`）；L1 排队，单文件夹单 writer；新文件 ≤300 行、测试 ≤400 行（L12） |
| 独立复验 | 每阶段 G5 由 scenario-tester（≠实现者）真实 Edge + DOM/数据双判据；禁止以内部函数/pickSnap/截图作唯一判据；FAIL 附复现步骤 |
| 门禁 | `pnpm typecheck && pnpm test && pnpm verify && pnpm granularity`；render/layout 改动加 golden 零 diff；构建 `build:html`/`build --web` 双产物核对；`pnpm agent:audit` 无新增 FAIL |
| 文档同步 | 每阶段更新 `todo/plan.md`、决策写入 commit `Decision:`/`Why:`；board-reference README/API 漂移在 P0 修正（61→192 场景、模块清单） |
| 甲方验收 | P0 纵切 demo、P1 每类复杂节点、P2 写回安全、P3 全量：四次甲方点检（L6 清单随交付附）；甲方不满意→回 G1 改设计，不得用「已实现」代替「已满意」 |
| 风险登记 | 新缺口开号（G 编号延续 supervision-gap-register 机制）；每周同步一次状态与阻塞 |

## 7. 团队分工建议

| 角色 | 职责（阶段） | 写域 |
|---|---|---|
| lead | 派发/验收/门禁/甲方沟通 | 共享文件、发布 |
| diagram-owner | board-engine 引擎移植（P1 主体，P0 骨架） | `packages/board-engine/src/{render,canvas,interaction}` |
| arch-owner | 目标形态/架构文档、schema 扩展裁决建议 | `docs/design/porting-architecture-v0.md`、`arch/` |
| core-owner | kernel 映射/校验、复杂节点规范化（table/mindmap/sequence） | `packages/core`、`packages/profile`、`packages/validate`、schema 评审 |
| tools-owner / iface-owner | patch ops 对接、写回/撤销、CLI/MCP 入口 | `packages/{patch,editor,web/src/app/editor}`、`packages/cli`、`packages/mcp` |
| engineering-expert | 流程/G1–G7 门禁/独立复验组织/文档与缺口跟踪 | `docs/guides/` |
| scenario-tester | 192 场景移植、真实 Edge 复验、甲方验收证据 | `packages/board-engine/test`、`evidence/review/` |
| 甲方（用户） | Q1–Q6 裁决、P0/P1/P2/P3 四点检 | — |

## 8. 不做项（本版边界）

N1 不改 `.cvn.yaml` 既有语义（schema 扩展需 Q2 授权，且只增不破）；N2 不重写 html.ts（冻结至 P3 删除）；N3 不做多人协作/实时同步；N4 不做独立第二产品；N5 不引入前端框架（延续 frontend-architecture D2：纯 TS + esbuild 单文件）；N6 board-reference 原 JS 不直接进产品（必须 TS 移植 + 单测）。

## 9. 待甲方拍板的问题（阻塞项）

| # | 问题 | 默认假设（未裁决时） |
|---|---|---|
| **Q1** | 目标形态选 ①/②/③？ | ① 画板编辑 Covenant 图（推荐） |
| **Q2** | 是否授权 kernel schema v0.1→v0.2 扩展：relation 端点锚点（seg_ref/u）、table cells、sequence lifeline/activation、mindmap 树边、canvas.ink/embeds 结构？ | 授权**只增字段**、旧数据兼容；核心四类（seg_ref/table/sequence/mindmap）优先 |
| **Q3** | 复杂节点 10 类中，除 lifeline/activation 外，**甲方验收优先级**（建议：table → group → mindmap → sequence → image/svg → 其余） | 按建议顺序；每类单独点检 |
| **Q4** | 迁移期是否接受「旧 viewer 冻结保留、P3 后删除」的双轨替换？ | 接受（frontend-architecture D8） |
| **Q5** | 写回策略：画板编辑后「预览 diff → 甲方/用户确认 accept」还是「自动写回 + 备份」？ | 默认 preview+accept（与 edit-flow 一致） |
| **Q6** | 交付形态是否仍为「CLI + 单文件 HTML，零外部请求」？ | 是（现有硬边界不变） |

> 甲方确认 Q1/Q2/Q3 后：Lead 建 P0 任务（写域 `docs/design` + `packages/board-engine/src/data` 骨架），engineering-expert 按本文 §6 组织 G0–G2；Q 的答复写入 `docs/design/porting-architecture-v0.md` §7 并回填本文状态行。
