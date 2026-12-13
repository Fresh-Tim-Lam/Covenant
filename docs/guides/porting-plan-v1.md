# board-reference 画板 → Covenant 移植工程方案 v1（甲方裁决版）

> **状态**：**v1 已生效（2026-12-13，甲方裁决 Q1–Q13 全部拍板）**；**2026-12-13 补充裁决：图文件为数据、不支持注释，不引入 `yaml@2` 依赖（R5 决定②），迁移清理注释并归档迁移报告**。v0 保留为历史（`docs/guides/porting-plan-v0.md`）。本文件不写实现、不改源码/scenarios/evidence。
> **甲方裁决（2026-12-13，逐字）**：
> - Q1「画板的内核和引擎移植到 covenant，covenant 只保留他的设计精神」→ **引擎整体 TS 重写为 Covenant 正式包、成为核心交互层**，不是 adapter；Covenant 保留形式化定义/schema/agent 共同约定图。
> - Q2「重构级别，不是增补」→ 图格式可大改/重构，不被旧格式绑住；旧数据给出迁移/换代/双格式方案。
> - Q3「复杂节点可能要重做，因为设计不完善」→ **先重新设计（甲方确认）再实现**，不是修补。
> - Q4 接受双轨替换；Q5「自动写回」→ 画完直接写文件+备份+审计，撤销在内存层，**不做 preview+accept**；Q6 图片 A 全内嵌 vs B 网络地址待定（两案影响见 §4.3）。**Q7–Q13 已于 2026-12-13 全部拍板（见 §7；其中 Q9 与建议默认不同：P4 后删除旧格式支持）**。
> - **补充裁决（2026-12-13）**：图文件不应有人手写注释（"不应该有注释吧"）→ **不新增 `yaml@2` 依赖（R5 决定②）**；现有注释在迁移时清理并归档迁移报告；新文件禁注释（细则见 §3.5）。
> **依据**：`board-reference/` 18 模块/192 场景、`packages/*` 现状、`schema/kernel.schema.json`、`docs/design/{complex-node-gap-analysis-v0,table-m1,group-m3,image-svg-m2,mindmap-m4,sequence-m5,frontend-architecture-v1}.md`、`docs/guides/engineering-process-v1.md`（G0–G7）。

## 0. 结论摘要（先看 6 条）

1. **架构：5 层，引擎在下、设计精神在上**。`packages/board-engine`（L1 通用画板引擎，TS 重写，零 Covenant 语义依赖）→ `graph v0.2` 数据层（L2）→ 命令/回写层（L3）→ 应用层 `packages/web`（L4）→ 契约层 profiles/schema/validate/FRAS/agent 约定（L5，即"设计精神"）。依赖只向下，L1 不 import L2+。
2. **格式：v0.2 重构（非增补）**，统一 `graph{nodes,edges,containers,labels}` + `canvas{viewport,ink,embeds}` + `annotations`；`seg_ref` 成为一等端点引用 `to:{edge,u}`，table/sequence/mindmap/group 成为容器/字段而非硬编码类型。旧格式采用 **双读单写 + 迁移工具 + 示例批量批准**（§3.4）。
3. **自动写回（Q5）**：命令层 → 校验 → **原子写（tmp+rename）→ 备份 → 审计追加 → rev+1**，400ms 空闲去抖；内存 undo/redo；文件锁 + rev CAS + 外部变更检测（冲突不静默覆盖）；agent patch 仍走 patch-check 信任边界。
4. **复杂节点（Q3）先设计后实现**：10 类中 lifeline/activation 作为已认可基线冻结回归；其余 8 类（table 族/group/image/svg/mindmap）**逐类重新设计 → 甲方确认 → 实现 → 甲方点检**，不允许"修补式移植"（§5）。
5. **阶段重排为 5 段**：P0 架构与格式定稿（含迁移 PoC+写回原型）→ P1 引擎移植 → P2 格式重构/数据层 → P3 复杂节点重做 → P4 联调验收；agent 团队粗估 **100–140 人日（3 条执行线并行后墙钟 ~16–20 周）**。
6. **最大风险**：格式重构牵动 patch/diff/validate/indexer/golden 全链（需重定基线）；复杂节点设计需甲方多轮确认；自动写回要防丢数据。**Q7–Q13 已裁决（2026-12-13）：P0 可开工，但 P0 第一交付物=架构/格式设计文档（docs/design/porting-architecture-v1.md + graph-v0.2-spec.md，arch-owner），经 Lead G2 复审通过后才动代码**。

## 1. 架构分层（L0–L5）

```
L5 契约层（设计精神）: profiles/notation · JSON Schema(v0.2) · validate L1–L3 · FRAS index · agent 约定(MCP/CLI/patch) · annotations
L4 应用层: packages/web app（画布/工具栏/面板/悬浮窗/视图切换） + CLI/MCP 入口
L3 命令与写回层: command bus（add/remove/replace/move/route/group…） · undo/redo(内存) · auto-writeback(锁/rev/备份/审计) · patch-check 信任边界
L2 数据层: graph v0.2 model（nodes/edges/containers/labels/canvas/annotations） · parse/serialize · migrate(v0.1→v0.2) · fast validate
L1 交互引擎层: packages/board-engine（scene store / hit-test / SVG render / connector-tool / route / anchor / preview / shapes / table / mindmap / sequence / segment-text / section / payload）
L0 平台: DOM/SVG · File System Access / 本地服务 · 零外部请求约束
```

**分层不变量（L1–I5，可测）**

| # | 不变量 | 检查 |
|---|---|---|
| I1 | L1 不 import `@covenant/core/profile/validate` 及任何语义模块 | 依赖图检查（import 白名单） |
| I2 | L2 纯数据（不 import DOM/`node:fs`/app） | 同左；L2 单测 jsdom 免 |
| I3 | 唯一写盘入口在 L3；L1/L2/L4 不得直接写文件 | grep `writeFile`/`File System Access` 调用点 |
| I4 | 写盘 = 原子写（tmp+rename）+ 备份 + 审计 + rev++，四者同事务 | 写回层单测 + 故障注入 |
| I5 | 旧 `html.ts`/`packages/render` 只读冻结，P4 删除（Q4 双轨） | `git diff` 旧 render 零改动；P4 删除提交 |

**"设计精神"保留清单（甲方 Q1 的落点）**：① 形式化定义（profiles/notation/kinds 词表）；② JSON Schema + L1–L3 校验（语义层保留，不因画板化退化）；③ FRAS 索引（节点/关系→可索引条目）；④ agent 共同约定（MCP/CLI 可读写同一 graph；patch 仍是 agent 写入口）；⑤ annotations/constraints 不丢。**不保留**：旧 `elements/relations/frames` 的字段形状（允许重构，Q2）。

## 2. 引擎移植（packages/board-engine）

| 项 | 内容 |
|---|---|
| 来源 | board-reference 18 模块（canvas/render/data/connector-tool/preview/route/anchor/shapes/table/payload/mindmap/sequence/segment-text/section-tool/context/ui/app/icons），约 296KB JS |
| 目标 | `packages/board-engine/src/{core,scene,geometry,interaction,render,connector,shapes,complex,serialize}`；**纯 TS、≤300 行/文件**（预计 60–80 文件）；子目录 README（F/R/A/S）；单测 + 场景双轨 |
| 保留行为 | 视口/缩放/平移；命中/选择/多选；拖动/缩放/旋转/锁定/层级/复制；48 形状；连线 S0–S3 状态机与锚点判定（connector-interaction-spec v0.4）；段绑定/链式/环检测/junction/交点/避障/最小间距；分区/成组/表格/思维导图/时序/分段文本/画笔/导入导出/undo 语义 |
| 重构边界 | 去掉全局 `window.BR`/IIFE/字符串拼接渲染；数据与 DOM 解耦（scene→SVG 声明式）；事件统一 pointer 事件通道；禁止直接 localStorage 持久化（持久化在 L2/L3） |
| E2/L12 处置 | 新包全新文件，**不碰 html.ts**；禁止脚本批量改写（E2 教训写入任务模板）；`pnpm granularity` 从第一天纳入自检 |
| 场景移植 | `run-scenarios.mjs` 改造为 engine 版（真实 Edge + DOM/数据双判据）；P1 先覆盖 60 核心场景（S1–S30/S87–S105/V20 等），P4 全量 192 |

## 3. 格式重构草案（graph v0.2，Q2）

### 3.1 顶层结构（草案）

```yaml
covenant: "0.2"                # 新格式版本；旧 v0.1 双读
id: board/main
profile: mixed@1               # 设计精神：profile/notation 词表保留
meta: { title, rev, updated, owners }
canvas:
  viewport: { x, y, zoom }
  ink: [ { id, type: highlight|marker, color, width, lines: [[x,y],…] } ]      # 画笔
  embeds: [ { id, kind: image|svg, ref|dataUrl, natural: {w,h} } ]              # 图片/SVG（Q8）
graph:
  nodes: [ { id, kind, at:{x,y,w,h,angle,z,parent}, style, content, semantic?, props } ]
  edges: [ { id, kind: relation|connector|tree, from:{node|edge,u,side}, to:{node|edge,u,side},
             route:{shape,points?,waypoints}, arrow, style, semantic? } ]
  containers: [ { id, kind: section|group|table|life_line|fragment, members|children, layout?, table?, sequence? } ]
  labels: [ { id, text, attach:{kind,id}, anchor, offset, x, y } ]
annotations: […]; constraints: […]
```

### 3.2 新格式承载（逐项）

| 能力 | v0.2 承载 | 说明 |
|---|---|---|
| **seg_ref 端点锚** | `edges[].to/from = {edge, u, side}`（可引用另一条 edge 的弧长位置） | 一等引用；解析/环检测/deprecate 与旧实现一致 |
| table 族 | `containers[].kind=table` + `table:{cells[{row,col,rowSpan,colSpan,text,style}], rowSizes, colSizes, merge, title, variant}` | table/table_uml/table_er/combined_fragment 共用；variant 表达差异 |
| sequence | `containers[].kind=life_line`（8 类型）+ `activation` 依附块 + `fragment` 操作数 | 复用 table 槽位；activation 唯一父=lifeline |
| mindmap | `nodes` 树边 `edges.kind=tree` + `containers[].layout=tree{engine,7 布局}` | 树边与自由连线同模型；布局投影在 L2/L3 |
| paint | `canvas.ink[]`（线段数组） | 不进语义层；z 与节点同层排序规则保留 |
| frame/group 归属 | `containers`（kind=section/group）+ `members` + 生成 parent 关系 | 归属策略（first/later）保留为容器规则 |
| canvas.ink | 同上（画笔/高亮笔） | 导出/导入无损 |
| image/svg | `embeds` + node.content 引用；A 内嵌 dataUrl / B URL（Q8） | 安全清洗规则沿用 image-svg-m2 spec |
| 几何 | `nodes[].at` + `canvas.viewport` | 替代旧 `views[].layout.pins`；自动布局从 pins 迁移 |

### 3.3 对既有管线影响（必须同批改）

| 管线 | 影响 | 处置 |
|---|---|---|
| **patch** | op 路径/vocabulary 变（`/elements/-`→`/graph/nodes/-` 等）；gate 规则按新结构重写（gate-edit/atoms/shape/fields 映射） | P2 重定 patch spec + 迁移映射表 + 旧 patch 兼容层（读旧 op 翻译） |
| **diff** | ChangeClass 依据 node/edge/table/canvas 变化重算；cosmetic 规则（仅坐标/样式）保留 | P2 更新 + golden diff 用例 |
| **validate** | 新 JSON Schema + profile/语义检查重写；L1/L2/L3 分层保留 | P2 新 schema + 旧文档双读校验 |
| **indexer** | 节点/关系→FRAS 条目映射重定（arch/index.yaml 需重建） | P2 更新映射 + 全仓重建一次（Lead 批准） |
| **golden/render** | 旧 golden SVG 由旧 renderer 输出，P4 前零 diff 不动；v0.2 走新渲染，需新 golden 基线 | P2 新建 v0.2 golden；基线变更走显式审批（不许 `pnpm golden` 静默覆盖） |
| 示例/测试 | examples/ 20 + arch/ 1（共 21 份 .cvn.yaml）需迁移；测试按新模型重定基线 | P2 迁移工具 + 示例批量批准（甲方抽检） |

### 3.4 旧数据策略（三选一，推荐 L1+L3 组合）

| 方案 | 做法 | 风险 | 结论 |
|---|---|---|---|
| L1 迁移 | 转换器 v0.1→v0.2；示例/测试迁移；旧文件只留在 git 历史 | 转换丢失（views/pins/annotation） | ✅ 主方案 |
| L2 换代 | 只支持 v0.2，旧文件不可读 | 用户旧文档报废 | ❌ 排除 |
| L3 双格式 | 读 v0.1+v0.2，**只写 v0.2**；旧文档可编辑（转换后存 v0.2） | 双解析/双校验成本 | ✅ 兼容期采用；**Q9：P4 删除 v0.1 读取** |

**推荐（Q7 已批准）**：**L1+L3**——双读单写；迁移工具 + 示例批量迁移（甲方抽检）；**Q9 已裁决：P4 后删除 v0.1 读取支持（不长期只读，与建议默认不同）**。

### 3.5 注释规范（R5 决定②+迁移清理，甲方 2026-12-13 补充裁决）

**口径**：图文件是**数据**，不是手写文档——**不支持注释**（新文件禁写 `#` 注释）；原因：注释无法被 schema/校验/agent/patch 可靠消费，且保留注释需新增 `yaml@2` Document/CST 依赖，甲方已否决。

| 项 | 规则 |
|---|---|
| 新文件 | 禁止注释；serialize 只输出数据字段（确定性键序、无注释、无空行装饰） |
| 写回 | 不保留注释（**R5 决定②**，不新增 `yaml@2`；继续用 `js-yaml`）；写回不得把注释"顺带"带回 |
| 现有注释迁移 | Lead 已核实 examples/+arch/ 共 21 份 `.cvn.yaml` 中 **20 份有注释**（各 1–6 行，约 20 行说明性文字）→ 迁移时**清理**；注释文本**逐条归档进迁移报告**（`migrate --report` 的 `comments[]`，含 file/line/text），确保信息不丢 |
| 校验/验收 | 新文档含注释 → L1 schema/loader 报 `graph/comment-not-allowed`（error）；迁移报告必须包含全部注释归档条目（数量与原文对账），作为 G3/G6 验收项 |
| 语义去向 | 注释若含真实设计信息，人工评估后迁入 `meta.purpose/non_goals`、`semantic.summary` 或 annotation/ADR；不允许丢弃 |

> 影响：graph spec（arch-owner 写域）需同步一句"文件不支持注释/迁移清理"；P2 迁移验收新增"注释归档完整"检查；原"注释保留（yaml Document/CST）"从验收 G6 移除，改为"注释不存在 + 迁移报告归档完整"。

## 4. 自动写回管线（Q5）

### 4.1 流程

```
pointer/keyboard → L3 command → fast validate(L1/L2) → mutate memory(rev+1, undo stack) → schedule write(400ms idle)
  → lock acquire → external-change check(mtime+sha) → write tmp → fsync → rename → backup(rotate 20) → audit append(fsync) → unlock → 冲突则不写+备份冲突稿+toast
```

### 4.2 并发/冲突/备份/审计/撤销

| 项 | 规则 |
|---|---|
| 锁 | 同目录 `.covenant.lock`（pid/host/time/heartbeat 10s）；拿不到锁→只读提示，不写 |
| rev/CAS | `meta.rev` 单调递增；写前校验 rev 与内存 base 一致；外部 mtime+sha 变化→冲突 |
| 冲突 | 内存无未写改动→自动重载；有改动→**不覆盖**，把冲突稿存 `*.conflict-<ts>.cvn.yaml` + toast；不做自动 merge（**Q10 已裁决**：冲突不自动合并、冲突稿+提示） |
| 原子写 | 同目录 tmp + fsync + rename（跨平台）；写失败保留内存态+重试队列，崩溃恢复清 tmp |
| 备份 | `.covenant/backups/<doc>/<rev>-<ts>.cvn.yaml`，保留最近 20 份；P4 提供恢复命令 |
| 审计 | `.covenant/audit.jsonl` append-only：`{ts,doc,actor(ui|agent|cli),rev,opsDigest,summary}`；与 dispatch-log 区分（文档审计≠派发审计） |
| 撤销 | 内存 command 栈（上限 100）+ redo；撤销即反向 command 写入；**不持久化 undo 历史**（Q5）；重载后 undo 清空 |
| agent/CLI | 走 patch-check → L3 command（同一写回管线，审计记 actor=agent/cli）；禁止绕过 L3 写文件 |

### 4.3 图片策略两选项（Q6，待甲方）

| 选项 | 优点 | 缺点/影响 |
|---|---|---|
| **A 全内嵌**（data URL，沿用 image-svg-m2 上限 2MB/200KB） | 单文件交付、零外部请求、离线可读、审计/备份自包含、golden 可复现 | 文档体积大、git 历史膨胀；patch/写回单次变大；大图影响渲染性能 |
| **B 网络地址**（URL 引用） | 文档小、图片可复用 | 破坏"单文件/零外部请求"边界；离线/CSP/隐私/失效链接；validate 需网络（不确定性）；审计/备份不完整 |

**建议**：默认 A（与现有交付边界一致），B 作为显式开关（profile 允许时），并在 schema 记录 `ref`；**Q8 已裁决：A 默认内嵌 + B 显式开关**（B 需 profile 允许，schema 记录 ref；A 沿用 2MB/200KB 上限）。

## 5. 复杂节点重做（Q3：设计先行）

### 5.1 重做清单（10 类）

| 类 | 现状（12-13） | v1 处置 |
|---|---|---|
| life_line / activation | 甲方已认可（M5 落地） | **冻结为回归基线**（不重做，只回归验证） |
| table / table_uml / table_er / combined_fragment | M1 共用结构已实现，设计未闭环 | **重做设计**（4 类共用 Table 机制 + 变体语义），优先级最高（一次覆盖 4 类） |
| group | M3 归属树已实现 | **重做设计**（容器语义/归属策略/与 frame 统一） |
| image / svg | M2 内容负载已实现 | **重做设计**（结合 Q8 图片策略；安全清洗保留） |
| mind_map | M4 7 布局已实现 | **重做设计**（树模型/布局投影/与自由连线关系） |
| paint / 分段文本 / 48 形状 | 非复杂节点但用户评价区 | 交互体验在 P1 引擎移植中保真，不单列重做 |

### 5.2 设计先行流程（每类）

`能力矩阵（[DS] 官方字段 + 甲方期望，逐条）→ G1 设计文档（9 节模板，含交互/视觉/数据/验收场景）→ 甲方确认设计（原型/线框）→ G2 评审 → 实现 → G3/G4 自检 → G5 独立复验（真实 Edge + DOM/数据）→ 甲方点检（L6）`。**设计未确认不实现；设计文档不完整不进 G2（**Q11 已裁决：逐类设计稿确认**）。**

## 6. 阶段路线与门禁（重排：引擎+格式优先）

| 阶段 | 范围 | 交付物 | 验收门 | 粗估 |
|---|---|---|---|---|
| **P0 架构/格式定稿** | 分层文档、graph v0.2 spec、迁移 PoC（3 个旧示例）、写回原型（锁/rev/备份/审计/undo）、引擎骨架 + 纵切 demo（10 节点/3 边/table 样例） | `docs/design/porting-architecture-v1.md`、`graph-v0.2-spec.md`、`packages/board-engine` 骨架、PoC 报告 | G0 原话入 `todo/requests.md`；G1 设计 + G2 评审批准；**Q7–Q13 已裁决**；P0 交付设计文档经 **Lead G2 复审**通过；demo 甲方点检；`pnpm verify` | 15–20 pd |
| **P1 引擎移植** | 18 模块 TS 移植（60–80 文件）；场景 harness；60 核心场景；web app 画布接入 | `packages/board-engine/src/**`、engine 场景报告 | G3 自检（typecheck/test/granularity/场景）；G4；G5 独立复验（每 2 周一批）；甲方中期点检 | 30–40 pd |
| **P2 格式重构/数据层** | graph v0.2 model/parse/serialize/migration；patch/diff/validate/indexer 适配；golden 新基线；自动写回全链 | 数据层包 + 迁移工具 + 新 gate + 写回层 + 审批记录 | G3–G6；patch-check 全绿；迁移示例甲方抽检；golden 显式审批（**Q12：Lead 审批 + 甲方抽检**，禁静默覆盖） | 25–35 pd |
| **P3 复杂节点重做** | 按 §5.2 逐类设计→确认→实现；优先级 table 族→group→mindmap→image/svg | 每类设计文档 + 实现 + 验收场景 | 每类 G1→G2→G3→G5→甲方点检；不通过不进入下一类 | 20–30 pd |
| **P4 联调/验收/发布** | 全量 192+ 场景、旧示例回归、双轨删除（旧 viewer）、性能、发布 | 全量报告（≥2 次独立）、终稿文档、单文件产物 | G5×2 PASS；G6 Lead 亲跑；G7 提交（Decision/Why）；**甲方 L6 点检 OK** | 10–15 pd |

**并行建议**：P1（diagram-owner）与 P2（core-owner/tools-owner）在 P0 定稿后可并行；P3 设计线（arch-owner/甲方确认）与 P2 实现线并行，避免墙钟叠加。合计 **100–140 人日；3 条执行线并行后墙钟 ~16–20 周**（P1/P2 并行、P3 设计线与实现线并行）。

## 7. Q7–Q13 甲方裁决（2026-12-13，已拍板）

| # | 问题 | 甲方裁决（2026-12-13） | 落地影响 |
|---|---|---|---|
| **Q7** | 图格式 v0.2 方向 + 旧数据策略？ | **批准**：v0.2 方向；旧数据双读单写 + 迁移工具 + 示例批量迁移；P4 后处置见 Q9 | P0 按 §3 草案出 graph-v0.2-spec；迁移工具进 P2 |
| **Q8** | 图片 A 全内嵌 vs B 网络地址？ | **A 默认内嵌 + B 显式开关** | 默认 data URL（2MB/200KB 上限）；B 需 profile 允许并记录 ref（§4.3） |
| **Q9** | 旧格式读取保留时长？ | **P4 后删除**（不长期只读，按甲方；与 v1 建议默认不同） | P4 删除 v0.1 解析/校验/迁移入口；旧文档须在 P0–P3 迁移完成 |
| **Q10** | 自动写回去抖/冲突策略？ | **接受**：400ms 去抖写盘、冲突不自动合并、冲突稿+提示 | 按 §4.2 管线实现；本版不引入三方 merge |
| **Q11** | 复杂节点重做确认方式？ | **逐类设计稿确认**：每类先设计稿给甲方确认，再实现 | §5.2 流程生效；未确认不实现 |
| **Q12** | golden/示例基线重定批准流程？ | **Lead 审批 + 甲方抽检**；禁止静默覆盖 | P2 基线变更需审批单 + 抽检记录；`pnpm golden` 只能在审批后显式运行 |
| **Q13** | 语义层保留范围？ | **全保留、字段可重构**：图定义/校验/FRAS/agent 约定全保留；字段形状重构 | L5 契约层职责不变；旧 element/relation 字段形状可重构（Q2） |

> **生效后立即动作（2026-12-13）**：Q1–Q13 全部拍板 → P0 可开工。**P0 第一交付物 = `docs/design/porting-architecture-v1.md` + `docs/design/graph-v0.2-spec.md`（arch-owner 撰写）；Lead 做 G2 定点复审，通过后 P0 才动代码**（engineering-expert 按 §8 组织流程监督）。

## 8. 规范落实（与 v0 一致，按新架构执行）

设计先行（P0 两文档 G1/G2）｜按文件夹派发写域（`packages/board-engine/src/<子目录>`、`packages/core/src/graph`）｜新文件 ≤300 行/测试 ≤400 行、子目录 README（L12）｜禁止脚本批量改模板串（E2）｜G5 独立复验真实 Edge + DOM/数据双判据、禁自证｜门禁 `typecheck/test/verify/granularity` + golden 零 diff（旧）+ 新基线审批｜`pnpm agent:audit` 无新增 FAIL｜每阶段更新 `todo/plan.md`、commit 带 `Decision:`/`Why:`｜甲方四次点检（P0/P1 中期/P3 每类/P4）。

## 9. 不做项

N1 不保留旧 `.cvn.yaml` 字段形状（Q2 授权重构，但语义/校验/agent 约定保留）；N2 不重写 html.ts（冻结至 P4 删除）；N3 不做多人实时协作；N4 不引入前端框架；N5 board-reference JS 不直接进产品（必须 TS 移植）；N6 不做自动 merge（**Q10 已裁决**：不自动合并、冲突稿+提示）。
