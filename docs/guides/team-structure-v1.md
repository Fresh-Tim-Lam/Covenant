# 团队编制 v1：声明机制为上的 Agent Team 组织 + 过程可见性（2026-12-14）

> **状态**：v1 讨论稿/生效建议（engineering-expert，2026-12-14；写域 docs/guides，**team/** 由 Lead 落**）。依据：甲方 2026-12-14 定位与 8 条红线（Lead 复述核对）、`docs/guides/porting-plan-v1.md`、`docs/design/{atom-model-v0,namespace-model-v0,element-factory-v0,porting-architecture-v1,graph-v0.2-spec}.md`、`docs/audits/declaration/declaration-schema-draft.md`、`docs/guides/engineering-process-v1.md`（G0–G7/EP-5.x）、`team/{owns.yaml,README.md,dispatch-log.jsonl}`、`AGENTS.md` §0.5/§3/§6。
> **一句话**：Covenant 不是画板产品，是"让 agent team 的开发被一张图管住"的机制；**声明层是本体，引擎是交互层**；组织、流程、验收都围绕"声明可判定 + 证据可核对 + 过程可查看"重建。

## 0. 结论摘要（先看 6 条）

1. **定位重排**：最上层是**声明层**（三段式声明 + 校验器 + 提示词生成 + 命名空间/迁移 + 证据校验规则），其下才是契约执行（schema/validate/FRAS/agent 约定）、应用/命令/数据/引擎；**引擎 owner 服从声明层，不得反向定义语义**（红线⑧）。
2. **零新增成员，7 项职责重排/正式化**：arch-owner 兼声明层内容 owner；core-owner 兼声明机制+校验器；tools-owner 兼提示词生成+写回/证据校验执行；diagram-owner 职责收敛为引擎执行；iface-owner 补声明/提示词 CLI/MCP 出口；scenario-tester 正式化声明一致性/回归验收；engineering-expert 正式化过程可见性与批次报告（建议 Lead 落 `owns.yaml`/README）。
3. **声明固定三段**：**形状**（长什么样、可编辑什么）、**连接**（能和谁连/怎么连/连接语义）、**语义**（本身表示什么 + 实现状态/证据要求）；声明是数据不是代码，规则只用闭集类型+参数（红线①②）。
4. **默认命名空间最小化**：`kernel@1` 只放普通元素/连线/分区容器；其余项目用 `namespace@major` 声明扩展（`extends` 链、版本化文件、可迁移）；**图与图关系放图命名空间、作用于项目**（红线④⑤）。
5. **流程加固 6 点**：G1 必须产出/更新三段式声明 → G2 可判定性复审（正反例 fixture/prompt 漂移检查）→ G3 禁止绕过声明硬编码 → G4 证据文件自动校验 → G5 独立复验含声明一致性 → G6 验收附过程产物；AI 直接写回、版本回退/对比靠 git，不逐次人工批准（红线⑦）。
6. **过程可见性五件套**：`dispatch-log.jsonl` 字段规范 + `team_snapshot` 快照 + `team_trajectory` 轨迹审计（含"未读先写/门禁失败仍继续"风险动作）+ 每批「过程摘要」模板 + 阶段汇报节奏；甲方 60 秒查看路径见 §4.6；**下一批真实执行并交甲方核对**（§5）。

## 1. 定位对齐与分层职责（声明在上、引擎在下）

```text
D 声明层（本体，最上）: 三段式声明文件（形状/连接/语义）· 默认/项目命名空间@major（版本化、可迁移）
                        · 图命名空间（图与图关系，作用于项目）· 校验器（拿声明判对错）· 提示词生成器（声明→agent prompt）
                        · 证据校验规则（标"已落实"必须有真实证据文件）
─────────────────────────────────────────────────────────────────────────────
C 契约执行层: schema/graph-0.2 · validate L1–L3 · FRAS · agent 约定（MCP/CLI/patch）
A 应用层:    packages/web（画板 UI）· CLI · MCP
W 命令层:    packages/command（命令/undo/自动写回/备份/审计/patch-check）
G 数据层:    packages/core/src/graph（graph v0.2 唯一文档模型/迁移）
E 引擎层:    packages/board-engine（渲染/命中/连线/锚点/形状/复杂节点执行；**不定义语义**）
```

**依赖方向**：D → C/W/A/E（声明被所有层消费）；E/W/G 不得反向声明 kind/角色/样式；**引擎硬编码语义 = 违例**（见 §3 G3）。

### 1.1 声明固定三段（内容契约）

| 段 | 必含内容（可判定） | 消费方 |
|---|---|---|
| **形状** | `kind`（语义词表内）、`shape` 机制闭集枚举、可编辑字段/defaults、渲染样式（仅数据） | 引擎渲染/创建表单/校验 |
| **连接** | 允许的 `relations.kind`、`line/arrow` 闭集、`roles` 开放词表、`from/to` 允许的 kind、包含/层级规则、contact/diagramRelations | 引擎连线判定/校验/布局 |
| **语义** | `kind` 的含义（name/summary 必填规则）、`props/required/枚举`、约束闭集、**实现状态与证据要求**（已落实须带真实文件路径） | 校验器/提示词/FRAS/验收 |

规则约束（红线②）：声明是**数据**，规则只能用闭集类型+参数（现有 `ProfileRule` 函数闭包属 P1 待收敛，见 declaration-schema-draft §1 设计约束/P1-1）；未知字段/未知枚举必须报错；同一 namespace 内 kind 唯一；`extends` 链禁环、主版本破坏需迁移。

### 1.2 命名空间与迁移（红线④⑤）

- 默认命名空间 `kernel@1`：**只含普通元素/连线/分区容器**（最小集，不放业务 kind）。
- 项目扩展：`namespaces/<name>@<major>.yaml`，`namespace`/`extends`/`elements`/`relations`/`requiredProps` 等六段（沿用 declaration-schema-draft），版本化文件、`extends` 链、major 破坏性迁移。
- **图与图关系**：写在**图命名空间**（项目级 `covenant.yaml documents` 关系/组织），作用于项目；不得混入元素命名空间（namespace-model-v0 §2 的关键区分）。
- 迁移：`covenant namespace migrate`（建议命令，P0 定义）输出报告；registry 记录已注册 namespace；图文件 `profile`/`namespace` 引用必须可解析。

### 1.3 证据与"已落实/只在设计"（红线⑥）

- 声明/实例的每个 `implemented` 标记必须带 `evidence[]`（真实存在的实现文件/测试/报告路径）；校验器检查**路径存在 + 可解析**，缺失报 `decl/evidence-missing`（error）。
- 样式区分：`implemented`（已落实，可用实心/常规样式）与 `planned/design`（只在设计，降级/虚线/标记）；样式来源必须是声明字段，不允许引擎自带第二套判定。
- 证据失效（文件被删/移动）→ 校验 FAIL；Lead 验收时逐条打开 evidence 路径（沿用 process-v1 §5.5 第 7 条）。

## 2. 角色与写域建议（team/** 由 Lead 落）

**建议：不新增成员**；把声明机制拆成职责加在现有 owner 上，避免角色膨胀（process-v1 §6 结论：缺的是机制不是人头）。

| 职责 | 建议 owner（现成员） | 写域建议（Lead 登记） | 依赖方向 |
|---|---|---|---|
| 声明层内容（三段式声明规范、默认 kernel@1、项目命名空间、图间关系） | arch-owner | `namespaces/**`、`docs/design/`、`arch/**`、`examples/**`（含 covenant-self） | 被所有层读取，不下依赖 |
| 声明机制（loader/schema/registry/迁移引用） | core-owner | `packages/profile`、`packages/core/src/graph`、`packages/validate`（新增 `declaration/` 子目录） | D→C 内实现 |
| 校验器（声明→校验规则执行：必填/允许连接/包含层级/证据） | core-owner（规则定义）+ tools-owner（写回门禁接入） | `packages/validate`、`packages/patch` 接入 | 读声明，不读引擎实现 |
| 提示词生成（声明→agent prompt，单一来源，禁止另写一份） | tools-owner | `packages/ai`（prompt builder）、`packages/cli` 暴露（iface-owner 评审） | 只读声明 |
| 命名空间文件与迁移 | core-owner（机制）+ arch-owner（内容） | `packages/core/src/graph/migrate`、`namespaces/**` | 双签，写域分离 |
| 引擎执行（渲染/命中/连线/复杂节点，服从声明） | diagram-owner | `packages/board-engine` | 只读声明，禁定义语义 |
| 写回/证据校验执行（自动写回、审计、证据文件存在性） | tools-owner | `packages/command`、`packages/indexer` 证据检查接入 | 读声明+文件系统 |
| CLI/MCP 出口（declaration check/prompt/graph 命令） | iface-owner | `packages/cli`、`packages/mcp` | 调用 D/C |
| 验收（声明一致性场景 + 回归基线） | scenario-tester | `board-reference/evidence/**`、场景/验收报告（**当前 owns.yaml 未登记，需补**） | 只读实现 |
| 过程可见性/批次报告/轨迹审计 | engineering-expert | `docs/guides/**`（**当前未登记，需补**） | 只读全仓 |
| 派发/合并/放行/甲方接口 | lead | 共享文件、`team/**`、发布 | — |

**跨域规则**（沿用 AGENTS L1/写域）：一个文件夹同一时刻一个 writer；跨域修改走 Lead 转派并在任务 `write_scopes` 精确到文件夹；新增写域（`namespaces/`、`docs/guides`、`board-reference/evidence`）由 Lead 更新 `owns.yaml`+`README` 后生效；P0 起任务必须声明 `domain`/`borrow`（v9 工具强制）。

## 3. 流程强化（G0–G7，声明先行）

| 阶段 | 新增强制项（与 process-v1 合并执行） | 退出判定 |
|---|---|---|
| G0 需求澄清 | 需求先判定：**新增/变更声明？还是仅实例**；甲方原话入 `todo/requests.md`；声明变更必须写明三段（形状/连接/语义） | 原话+声明需求四项（名词/交互/范围/验收）清晰 |
| **G1 设计（声明先行）** | 必须产出/更新**三段式声明**（namespace 文件 diff）+ 可判定规则（必填/允许连接/包含层级/证据要求）+ 声明→prompt 样例；不得先改引擎 | Lead 通过；三段齐全、规则可判定 |
| **G2 技术评审（可判定性）** | 校验器正/反例 fixture（至少缺必填、非法连接、层级违例、证据缺失各 1）；prompt 与声明一致性（同源 diff=0）；命名空间版本/迁移影响；**无声明变更却改引擎语义/文案 → 驳回** | Lead「方案批准」；fixture 通过；prompt 漂移 0 |
| G3 实现 | 引擎/UI 只执行声明：kind/shape/line/roles/样式从声明 registry 读取；**禁止硬编码 kind 列表/文案/样式判定**（新增 lint：engine 内出现声明词表外 kind → FAIL） | 自检含声明 lint |
| G4 自检 | 门禁 + `declaration check` + `validate` + **证据文件存在性检查**（implemented 必须带真实文件） | 门禁原文 + 证据路径可打开 |
| G5 独立复验 | scenario-tester：真实浏览器 + **声明一致性场景**（正向按声明创建/连线；反向非法连接被拒）；engineering-expert：M1 过程审计（snapshot/trajectory，见 §4） | 复验报告 PASS；风险动作有解释/清零 |
| G6 Lead 验收 | 门禁 + 写域核对 + **过程三件套**（dispatch-log 核对、snapshot、trajectory 风险）+ 批次摘要；甲方点检项列出 | 全绿；风险 0 未解释 |
| G7 提交 | AI 读写**直接落地、不逐次批准**（红线⑦）：编辑即写回 + 备份/审计；版本对比/回退靠 git（`git revert`/`git diff`）；提交信息带任务 id/`Decision:`/`Why:` | 提交可回退；无未追责 FAIL |

**红线落实映射**：①三段式见 §1.1；②可判定见 G1/G2/G4；③prompt 单一来源见 §2/G2；④默认命名空间见 §1.2；⑤图间关系见 §1.2；⑥证据校验见 §1.3/G4；⑦直接写回+git 见 §3 G7（与 porting Q5/Q7 一致）；⑧引擎服从声明见 §1/G3。

## 4. 过程可见性机制（甲方"我要看过程"）

### 4.1 派发日志规范（`team/dispatch-log.jsonl`，append-only）

**现状问题**：插件写入的 `spawn` 行不含 `mode/task/write_scopes`（AGENTS §3.1 实测；2026-11-03 行可见仅 ts/actor/phase/target/desc），`done` 行近期含 `task/outcome/report/evidence` 但**无验收字段（verdict/gate）**，须 Lead `lead-verdict` 补齐。截至 2026-12-13 实测：**16 spawn / 225 done，但仅 5 `lead-spawn` / 4 `lead-verdict`** → "看起来做了、过程不可证"。**规范**：

| phase | 必填字段（Lead/成员追加） |
|---|---|
| `lead-spawn` | `ts/actor=lead/phase/target/task/mode/write_scopes/desc` |
| `lead-verdict` | `ts/actor=lead/phase/target/task/verdict(pass|fail|partial)/gate/evidence[](路径)/desc` |
| 成员 `done` | `task/outcome/report/evidence[]`（成员自报，不等于验收） |
| `message`/`borrow`/`preflight` | 保留插件字段；消息不替代任务/证据 |

规则：**每个 spawn 必须同轮追加 lead-spawn；每个任务收口必须追加 lead-verdict**（process-v1 EP-5.5），批次摘要中做数量对账（spawn=lead-spawn、任务完成=lead-verdict）；无法证明的字段写 `unknown`，禁止回填伪造。

### 4.2 任务板快照（`team_snapshot`）

- 每批**开工时 + 收口时**各导出一次：`team/snapshots/<batch>-start.json` / `<batch>-end.json`（schema `team-board-snapshot/v3`，Lead 执行，机读）。
- 字段用途：owner/依赖/状态/写域/evidence/ready；验收核对"任务-owner-证据"是否一致；快照文件进入批次摘要证据列表；**禁止手写/编辑快照**。

### 4.3 成员轨迹审计（`team_trajectory`）

- G5/G6 前对批次成员按任务导出轨迹（`team_trajectory --member X --task Y`；风险筛选 `--risk_only`）。
- 必查风险动作：**未读先写（write-without-read）**、门禁失败仍继续（gate failed then continued）、破坏性操作（delete/reset/force push）、claim 越域；每项须在批次摘要写"为何可接受/已修正"，未解释 → G6 不 PASS。
- 轨迹是"如何做"的元数据（工具调用/读写/门禁/失败/重试），不含消息正文；作为过程证据留存路径。

### 4.4 每批交付「过程摘要」模板（≤1 页/约 80 行；engineering-expert 写，Lead 审）

```md
# 批次过程摘要：<batch-id>（<日期>）
## 1 目标与声明变更（链接声明 diff/namespace 版本）
## 2 执行与证据（任务→owner→状态→evidence 路径，一行一条）
## 3 门禁原文（typecheck/test/verify/golden/场景：命令+结果摘要）
## 4 过程审计（dispatch 数量对账、snapshot 路径、trajectory 风险动作与解释）
## 5 风险 / 未覆盖 / 排期（含"已落实"证据缺失项）
## 6 下一步与甲方针点项（≤3 条）
```

存放：`docs/guides/batch-reports/<batch>.md`；`docs/guides/batch-reports/INDEX.md` 汇总（批次/日期/链接/结论），由 engineering-expert 维护、Lead 提交。

### 4.5 汇报节奏

每批**开工**：1 行目标+声明变更+T 排序（Lead 在任务板/snapshot）；**中段**：阻塞/风险/变更预警（≥1 次）；**收口**：过程摘要+snapshot+trajectory 审计（提交/G6 前）；**甲方点检前**：一页摘要 + 60 秒路径；**每周**：开放缺口/排期/风险复盘（supervision-gap-register 机制延续）。

### 4.6 甲方 60 秒查看路径

`INDEX.md` → 本批过程摘要（§2 证据、§3 门禁、§5 风险）→ snapshot JSON（谁负责/状态）→ trajectory 风险动作与解释 → 声明 diff（这次改了什么语义）→ 需要拍板的 ≤3 项。所有链接均为仓库内路径，可点开；不做"口头过程"。

## 5. 验收（文档 + 下一批真实执行）

- **文档验收**：本文件过 Lead 审查；`team/owns.yaml`/README 按 §2 建议更新（Lead 落）；`dispatch-log` 规范与 EP-5.5 对齐；batch-reports 目录与模板建立（Lead/engineering-expert）。
- **下一批真实执行验收**（甲方"看过程"的实测）：下一批 P0 任务按 §3 G0–G7 跑；交付必须同时含：过程摘要（§4.4）+ 起止 snapshot + 至少 1 个成员 trajectory 审计（含风险解释）+ dispatch 数量对账 + 声明变更 diff（若有）；甲方按 §4.6 路径核对，**缺任一项 = 该批验收不通过**（机制先于功能）。
- **指标**：本批 lead-spawn/task 补充率 100%；lead-verdict/完成任务 100%；风险动作解释率 100%；摘要/快照/轨迹可打开率 100%；AI 直接写回无逐次批准（红线⑦）。

## 6. 给 Lead 的落盘建议（team/** 不在我写域）

1. `owns.yaml` 新增：`namespaces/`→arch-owner（内容）、`docs/guides`→engineering-expert、`board-reference/evidence`/场景验收→scenario-tester；声明机制写入 core-owner 包组说明；提示词/证据校验写入 tools-owner 说明。
2. `README` 成员表加"职责列"：声明内容/声明机制/提示词/命名空间迁移/引擎执行/写回证据/验收/过程可见性；规则加"引擎服从声明层"。
3. `AGENTS.md §3` 字段表补 `write_scopes/gate/evidence`；§6 补"批次过程审计"检查（可在 §5 验收清单加第 12 条）；`agent:audit` 增可选 A10（批次摘要存在性）留待 Lead 决定。
4. 下一批任务模板加"声明影响（三段）/证据清单/过程产物（摘要+snapshot+trajectory）"三项，纳入 task 完成 evidence。

> **不做项**：不新增团队成员；不为过程可见性另建第二套日志（复用 dispatch-log+snapshot+trajectory）；不让过程摘要替代证据文件（摘要只索引，不复制证据内容）；不在引擎/UI 里复制声明词表。
