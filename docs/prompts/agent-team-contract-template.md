# Agent 团队契约模板（AGENTS.md 可复制版）

> **用途**：新项目多 Agent（人 + AI 混合）协作的**强制契约模板**。把它复制为新仓库根的 `AGENTS.md`，替换 `<项目名>` 与写域表即可。**每一条都对应一个机器检查项或工具拒绝**——写进文档靠"记住"的规则遵守率是随机的。
> **目标读者**：项目负责人（人）、Lead Agent、所有模块 owner。
> **状态**：v1（2026-11-11），提炼自 Covenant 仓库实战（AGENTS.md + scripts/agent/team_audit.mjs + 派发日志基线）。
> **关联**：[范式宣言 v2](paradigm-declaration-v2.md)（为什么）、[规范 v2](paradigm-spec-v2.md)（三契约）、[初始化 Prompt v2](new-project-kickoff-v2.md)（0→1 步骤）。

---

## 0.5 Lead 派发不变量（每次对话强制注入，违反即返工）

> **设计依据**：写在文档里靠"记住"的规范，遵守率就是随机数；只有让违规在**物理上做不到**的规则才稳定生效。因此本节每条必须有对应的机器检查项（见 §6）或工具拒绝。

```
L1. spawn 前必须先建任务并声明 write_scopes；与存活成员写域重叠 ⇒ 排队，不许并行
L2. 执行者自报 PASS 不算验收：R1 级（打包/发版/改 tag/强推/改 schema）必须 Lead 亲跑门禁并贴输出
L3. 关闭任务必须有 evidence（产物路径）；退役成员名下任务必须同轮收口，否则变幽灵 owner
L4. 版本号（package.json/模型版本/schema version）与生成产物属人权限：Lead 只在人明确授权后动，且回报中披露
L5. 不可逆操作（删除/强推/发版/改 schema 破坏兼容）先给回滚方案再执行；发版前必须核对【远端】tag 是否存在
L6. 任何"看起来成功其实没做"的路径，修法是【让失败可见】，不是"改对就完"
L7. 对话被压缩后不凭记忆回答"还剩什么"：一律重查任务板 + 审计 + git log
L8. 版本级规划（某版本做什么/顺序/范围）必须由需求解读角色产出并写进计划文件；Lead 不得凭记忆排期
L9. spawn 必须【显式】传工作模式：扫一遍/跑一条命令得出结果的用 mechanical；不传 = 静默默认 = 没做决策
L10. 决策必须留索引：可回退决策在提交内写 `Decision:` + `Why:`（发版/回退另加 `Alternatives:`）；
     无提交的决策写入决策索引。无法指到现行条款的"发现"只能作为建议，不得直接变成检查（防过拟合）
L11. 工作区边界：本会话只写 <项目名> 工作区。其他有独立团队的工作区只读；确需写入必须三件套：
     用户当轮授权 + 逐文件回报 + 改他人团队产物前先问
L12. 文件粒度：文件夹承载高一级语义，文件只承载一个可命名职责。新文件源码≤300行/测试≤400行；
     存量文件冻结当前行数、只许减不许增（棘轮）；子文件夹必须有 README 五段语料。
     引用写「文件夹/文件」，禁止「文件:行号」
```

**为什么是这些条**：它们只覆盖已经发生过的违规，仍是静态记忆。真正稳定的修法是**插件级强制**——把义务做成工具返回值（preflight）与工具拒绝（无 plan_ref 的版本任务直接拒绝），因为"文档是我应该看"，而"工具返回值是我必然看到"。

---

## 0. 平台硬约束（不可绕过）

- **派发权单一**：只有 Lead 能识别触发条件并 spawn teammate；teammate 不得 spawn 其它 teammate（可同级 `send_message`）。
- 每个 teammate 拥有**独立隔离上下文**；跨 Agent 交接只能通过「磁盘产物 + 共享任务板」，**禁止依赖对话记忆**。
- **写域是建议锁，不是真锁**：文件系统对 Lead 与所有 teammate 同一份，写入立即互相可见。写域重叠必须靠 L1 排队。
- **脚本/生成器/格式化器不受版本守卫保护**：用脚本批量改大文件必须 Lead 事后审 diff + 跑全量测试（见 E2）。

---

## 1. 单一事实源（Single Source of Truth）

| 类别 | 唯一来源 | 写权限 |
|---|---|---|
| 边界 / 禁止行为 | `AGENT.md` §7、本文件 §0/§0.5 | 人（Agent 只读） |
| 格式契约 | schema 文件 + 格式规范文档 | Lead（**Ask First**） |
| 成员与写域 | `team/owns.yaml`（机器）+ `team/README.md`（人读） | Lead |
| 派发记录 | `team/dispatch-log.jsonl`（append-only） | Lead（追加） |
| 任务板 | 共享任务系统 | 各 owner（自己任务） |
| 计划 / 决策 / 开放问题 | `todo/plan.md` / `todo/decisions.md` / `todo/open-questions.md` | 需求解读角色 |
| 用户原话 | `todo/requests.md`（只追加，不改写） | 需求解读角色 |
| 索引 | `arch/index.yaml`（`pnpm index --write` 生成） | Lead（合并后统一跑） |
| 架构图 | `arch/**/*.cvn.yaml` | 架构 owner |
| 版本号 | 根包清单 + 各包（必须一致） | 人（doctor 校验） |
| 生成产物 | `dist/**`（可再生物，gitignore） | 构建脚本，**不手改** |

- 新增事实源必须先在本表登记；**禁止并行事实源**。`todo/` 是过程记录区，不是产品事实源。

---

## 2. 角色与写域

| 角色 | 语义 | 写域 |
|---|---|---|
| **Lead** | 拆解目标、派单、验收、发布决策 | 共享文件（索引/根包清单/文档索引） |
| **模块 Owner** | 独占某几个模块目录的写权限 | 自己的模块 |
| **需求解读** | 用户原话 → 结构化需求/约束/验收 | `todo/` |
| **架构守卫** | **只读**审计：耦合、边界、README 缺失、索引失败、重复劳动 | `docs/audits/` |
| **Indexer** | 独占索引维护（`index --write`）与覆盖巡检 | 索引文件 |
| **验收者** | 只读验收（交互/视觉/剧本），产出报告 | `docs/audits/` |

- **一人一模块**：跨域修改走 Lead 转派，owner 不得越界。
- 任何两个 Agent 的写域不得重叠；重叠即停手，交 Lead 调度。

---

## 3. 派发记录契约（`team/dispatch-log.jsonl`）

每行一条 JSON，**append-only，不改写**：

| 字段 | 必填 | 说明 |
|---|---|---|
| `ts` | ✅ | ISO-8601 UTC |
| `actor` | ✅ | `lead` 或成员名 |
| `phase` | ✅ | `spawn` / `message` / `done` / `model` / `task` / `retire` |
| `target` | ✅ | 派发对象 |
| `desc` | ✅ | 一句话意图 |
| `task` | spawn/done 必填 | 关联任务 id（L1/L3 检查项） |
| `mode` | spawn 必填 | `mechanical` / `standard` / `deep`（L9 检查项） |
| `evidence` | done 必填 | 产物路径数组（L3 检查项） |
| `verdict` | done 必填 | `pass` / `fail` / `partial` |

### 3.1 Lead 必须自记 verdict 行（插件不捕获字段的兜底）

插件写入的 `spawn`/`done` 行可能只含基础字段，**不捕获 mode/task/evidence/verdict**。因此 Lead 必须在日志里追加**自己的一行**，phase 用 `lead-spawn` / `lead-verdict`，字段同上。这两行是让 L1/L3/L9 从"自报"变成"机器可证"的唯一路径。

---

## 4. 验收阶梯（Lead 亲跑，按改动性质选级）

| 级 | 命令 | 何时必跑 |
|---|---|---|
| **L0 静态** | `pnpm typecheck` | 任何 `.ts` 改动 |
| **L1 单测** | `pnpm test`（基线数字记录在本文件） | 任何代码改动 |
| **L2 黄金** | `pnpm golden` | 改了渲染/布局输出 |
| **L3 索引** | `pnpm verify`（含索引/ADR/模块文档/测试） | 任何改动提交前；**改文件后必须先 `index --write`** |
| **L4 构建** | `pnpm build` | 改了构建链 |
| **L5.5 剧本** | `node scripts/interaction/run.mjs <scenario.json>` | 任何交互/视觉改动交付前（真实浏览器逐步截图） |
| **L6 人验** | 用户在浏览器点检 | 交互/视觉改动，剧本绿后仍需用户确认，**Agent 不得替代** |

**铁律**：
1. `index --write` 之后再跑 `verify`，否则报索引 stale（高频踩坑）。
2. 自报"全绿"必须贴出 `Test Files / Tests` 与 verify 四行输出。
3. **jsdom 不等价于浏览器**：交互改动即使 DOM 测试全绿，仍需剧本 + 用户验收。
4. 基线测试数字随新增更新本文件；新增测试不更新 = 下一个人无法判断回归。

---

## 5. 写域隔离（示例，按项目重写）

| 组 | owner | 写域 |
|---|---|---|
| core-semantics | core-owner | `packages/core` `packages/validate` |
| visualization | diagram-owner | `packages/layout` `packages/render` |
| authoring | tools-owner | `packages/patch` `packages/diff` |
| interfaces | iface-owner | `packages/cli` `packages/mcp` |
| architecture | arch-owner | `arch/` `examples/` |
| governance | arch-guard | `docs/audits/`（只读代码） |

**共享文件（只有 Lead 可写）**：索引文件、根包清单、文档索引、`team/**`。

---

## 6. 漂移审计（机器兜底）

```bash
pnpm agent:audit            # 全量检查，非零退出 = 有 FAIL
pnpm agent:audit --json     # 机器可读
pnpm agent:audit:selftest   # 自测：注入基线后假违规，断言 audit 仍 FAIL（防永久绿灯）
```

**基线机制**：字段契约自 `cutoff_ts` 起生效，此前记录是存量债务，A1/A2/A3 三分：

| 情况 | 状态 |
|---|---|
| 基线后**有**违规 | **FAIL**（退出码 1） |
| 基线后无、但存量有 | WARN（存量债务如实呈现，不追溯、不回填） |
| 两者皆无 | PASS |

检查项（泛化版）：

| 编号 | 检查 | 对应不变量 |
|---|---|---|
| A1 | 每个 `spawn` 条目是否带 `mode` | L9 |
| A2 | 每个 `spawn` 条目是否带 `task` 关联 | L1 |
| A3 | 每个 `done` 条目是否带 `evidence` 与 `verdict` | L3 |
| A4 | 每个版本 tag 是否指向存在的 commit；是否与远端一致 | L5 |
| A5 | 计划文件是否落后于最后一次 spawn（mtime） | L7 |
| A6 | 最近提交中触及源码/格式契约的是否含 `Decision:` | L10 |
| A7 | 成员表里的 owner 是否都在派发日志出现（幽灵 owner） | L3 |
| A8 | 根包清单与各包版本是否一致 | L4 |

> **审计的意义不是绿灯，是让失败可见（L6）**。存量债务如实报出，不回填、不豁免。

---

## 7. 已知失效点（实战教训，新项目直接避免）

| # | 症状 | 根因 | 教训 |
|---|---|---|---|
| E1 | 拆分任务连续失败且无关闭消息 | 任务过大（1900+ 行），单 Agent 上下文不够 | 拆分按"单文件 ≤300 行、一次只拆一个"派 |
| E2 | 脚本批量改大模板文件，48/52 测试全挂（连续 3 次） | 2000 行模板字符串，文本替换破坏 JS 语法 | **禁止脚本批量改大文件**；只用 edit 工具逐处改，每改一次跑一次测试 |
| E3 | 按钮"名存实亡"：点了没样式、图上没勾 | 补丁脚本重复插入同一段绑定代码 | 改动后必须 grep 关键标识出现次数 |
| E4 | 打勾在非首篇文档上画不出 | 只取第一个 SVG，而看板是多文档结构 | 多文档结构下 `querySelector` 都要限定到激活文档 |
| E5 | 拖拽小窗触发其他元素悬停/点击 | 状态机只覆盖 click，漏了 pointerenter/leave | **新增状态后审计所有事件通道**，不是只补报错的那个 |
| E6 | 每次改文件后 `verify` 报索引 FAIL | 索引需先 `--write` | **写进验收阶梯**，不靠记忆 |
| E7 | CI 失败但本地绿 | 本地生成产物已构建，CI 干净环境从头构建 | **CI 绿才算验收**；本地绿只是必要条件 |
| E8 | 交互修复"验证无效" | 验证页为修复前旧构建 | **验证页必须随修复重建**；剧本断言前确认版本 |

---

## 8. 记忆机制（知识不靠口头交接）

| 载体 | 内容 | 写入者 |
|---|---|---|
| `team/memory/<member>.md` | 成员有界记忆卡：确认的事实（带证据）/失败路径/留下的坑/推翻的假设 | 退役或任务完成时自动追加 |
| `team/dispatch-log.jsonl` | 派发与收口流水（谁、何时、做了什么、证据） | Lead |
| `todo/decisions.md` | 决策索引（D-xxx，含被推翻记录） | 需求解读 |
| 模块 README 五段语料 | 职责/依赖/接口/设计取舍/约束 | 模块 owner |
| 索引（FRAS/AOCI） | 每个文件的 F/R/A/S + 源哈希 | Indexer |

**铁律**：成员记忆卡不是客观事实，注入时必须带"先验证再采信"提示；跨会话交接优先读「索引 + 模块 README + 决策索引」，不读聊天记录。

---

## 9. References

- [AGENT.md](AGENT.md) —— 项目接入指南（八节）
- [team/README.md](team/README.md) —— 成员表与写域规则
- [team/owns.yaml](team/owns.yaml) —— 机器可读编制
- [todo/plan.md](todo/plan.md) —— 任务板与验收标准
- [todo/decisions.md](todo/decisions.md) —— 决策索引（D-xxx）
- [docs/design/format-spec-v0.md](docs/design/format-spec-v0.md) —— 格式契约
- [docs/design/ai-trust-boundary.md](docs/design/ai-trust-boundary.md) —— AI 信任边界（T1–T7）
