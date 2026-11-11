# 新项目初始化 Prompt v2（可复制）

> **用途**：面向「新建软件项目」的**严格初始化提示词**。把它整体粘给新项目的 Agent（空仓库 / 新会话），Agent 按此搭出「目录骨架 + 三契约（目录/索引/图示）+ Agent 团队契约 + 验收阶梯」，让项目从第一天就具备可校验、可交接的规范体系。
> **目标读者**：用户（复制 §2 代码块开启任意新项目）；Agent（按代码块内要求执行）。
> **状态**：v2（2026-11-11）。v1 为 `new-project-init-prompt.md`（2026-09-08，无索引/图示/团队契约层），已标历史。
> **关联**：[范式宣言 v2](paradigm-declaration-v2.md)（为什么）、[规范 v2](paradigm-spec-v2.md)（三契约细则与判定编号）、[团队契约模板](agent-team-contract-template.md)（AGENTS.md 全文）、[初始化自检清单](#3-自检清单definition-of-done)。

---

## 1. 使用说明

1. **新项目**：把 §2 代码块整体复制，粘贴到新项目 Agent 会话第一条消息。
2. **必填占位符**：`<项目名>`、`<技术栈>`、`<包管理器>`、`<是否打包分发>`、`<是否多 Agent 团队>`。Agent 开工前会用事实清单确认。
3. **产物形态**：Agent 交付目录树 + 文件清单 + 待确认项，**等你确认后才进入开发**。
4. **裁剪**：单人/无 GUI/纯库项目可按 `[可选]` 标记裁剪（打包、resources、团队契约简版）。
5. **v2 相对 v1 的增量**：索引契约（FRAS）、图示契约（语义图 + 校验 + 批注）、Agent 团队契约（派发/写域/审计/记忆）、验收阶梯（L0–L6 含真实浏览器剧本）。

---

## 2. 任务提示词（可直接复制）

````markdown
# 任务

你是「项目初始化与治理 Agent」。用户要开启一个新软件项目。请按下述规范，在当前（可能为空的）仓库中搭建：

① 目录骨架 + 每目录职责语料（目录契约）；
② 索引契约：FRAS 基线 + 新鲜度门禁；
③ 图示契约：1 张可校验的语义图 + 批注规范（如项目有架构边界需求）；
④ AGENT.md 接入指南 + 团队契约（如多 Agent/多人协作）；
⑤ 验收阶梯与自检清单。

**原则：先对齐后动手。任何拿不准的取舍先列选项问用户；默认值只在用户授权后采用。规范里只写可判定的句子（CI / Review / Self），无法判定的不写进规范。**

---

# 第一步：项目事实清单（先问，简短作答）

1. 项目名（目录名即项目名？）：`<项目名>`
2. 技术栈 / 语言：`<语言与技术栈>`
3. 包管理与依赖清单：`<pyproject.toml / package.json + 锁文件 / go.mod …>`
4. 是否打包分发（GUI/CLI）？：`<是 / 否>` `[可选]`
5. README 是否需要中英双语？：`<是 / 否>`
6. 项目性质：库 / 应用 / 知识库容器 / 其他：`<…>`
7. 默认语言（注释/文档/提交信息）：`<中文 / 英文>`
8. 已存在约束（许可证、git 远端、CI）：`<…>`
9. **是否多 Agent/多人协作**（决定团队契约深度）：`<是 / 否>`
10. **是否有架构边界需求**（决定是否需要图示契约）：`<是 / 否>`

> 默认值（用户未指定时采用）：docs 全中文、README 中英双语、`src/` 源码布局、`scripts/` 放可复用工具、`artifacts/` 为唯一临时区、`.gitignore` 区分生成物/临时物。

---

# 第二步：目录骨架（目录契约，每个一级目录建 README 首行即职责）

只创建以下目录及其 README（README = 该目录职责一句话 + 子项明细）。**仓库根只放顶层配置。**

```
<项目名>/
├─ AGENT.md              # Agent 接入指南（八节，见第三步）
├─ AGENTS.md             # [多 Agent 时] 团队契约（见第四步；单人可省）
├─ README.md             # 项目总览（可配 README.cn.md 双语互链）
├─ LICENSE
├─ <包清单/构建入口>
├─ .gitignore / .gitattributes
├─ src/                  # 正式源码（模块化，见目录契约 §2.4）
│   └─ README.md
├─ tests/                # 正式测试
│   └─ README.md
├─ docs/                 # 文档中心（见第三/三步 docs 体系）
│   └─ README.md
├─ scripts/              # 可复用开发工具（启动/基准/生成/审计）；不放临时脚本
│   └─ README.md
├─ resources/            # 随应用分发的静态资源
│   └─ README.md
├─ config/               # [可选] 本机配置样例（真实配置 gitignore）
├─ packaging/            # [可选] 打包发布，唯一入口 build_release.cmd（或等价）
│   └─ README.md
├─ arch/                 # [有架构需求时] 语义图契约（.cvn.yaml 等）
│   └─ README.md
├─ artifacts/            # 全仓唯一临时区（必须 gitignore）
├─ logs/                 # 调试日志（gitignore，命名含时间/场景）
└─ benchmarks/           # [可选] 基准数据与结果
```

**临时文件铁律**（写入目录组织规范）：
- 名字带 `tmp`/`debug`/`diag`/`repro`/`test`/`_` 前缀且非正式产物、一次性脚本、截图、诊断输出 → 一律 `artifacts/`
- **禁止**出现在：仓库根、`src/`、`scripts/`、`packaging/`、`docs/` 正文、`arch/`
- `.gitignore` 增加根级兜底模式（如 `/cdp-*.mjs`、`/test-*.html`、`/diag-*.json`、`/shot-*.png`）

**模块语料**：每个 `src/` 下的业务模块目录必须有 README，含职责/边界/依赖三段（一句话独立可读，禁止"详见 xxx"）。

**根目录白名单**：`README*`、`AGENT.md`、`AGENTS.md`、`LICENSE`、包清单/构建入口、`.gitignore`、`.gitattributes`、CI 配置。其他一律归位。

---

# 第三步：docs 文档中心（单一事实源体系）

## 3.1 子目录职责（每个子目录建 README 导航/索引）

| 目录 | 职责 | 内容示例 |
|---|---|---|
| `docs/conventions/` | 契约性规范（人机都遵守） | 目录组织、docs 管理、meta-rules、版本、日志、命名 |
| `docs/guides/` | 操作指引 how-to | 协作方式、开发/发布操作、验收剧本 |
| `docs/reference/` | 参考说明 understand | 架构总览、术语表、硬约束 |
| `docs/design/` | 设计文档与决策记录（ADR） | system-design、重构方案、决策归档 |
| `docs/sessions/` | 历史对话/交接记录 | 各会话摘要 |
| `docs/prompts/` | [可选] 可复用提示词模板 | 本文件的同类 |
| `docs/example/` | [可选] 示例数据/测试语料 | showcase、fixture |
| `docs/refs/` | [可选] 参考摘录 | 官方文档摘录、论文笔记 |
| `docs/tmp/` | 少量诊断记录 | 调试会话 |

**docs 根只允许**：`README.md`（总索引）+ `to-dolist.md`（活跃待办）。

**决策表**：`契约规则?→conventions | how-to?→guides | 理解?→reference | 设计决策?→design | 示例?→example | 会话?→sessions | 提示词?→prompts | 参考?→refs`

## 3.2 文档书写规范

1. **命名**：kebab-case 小写；中文文件名先转英文语义再 kebab-case。
2. **头部三要素**：每份文档前 1–3 行必须含 `用途 / 目标读者 / 关联文档`，用途独立可读，禁止"详见"式用途。
3. **状态与日期**：规范/决策类标注 `状态：生效中（核验于 YYYY-MM-DD）`；草稿/废弃同理。
4. **单一事实源**：同一知识只维护一份权威文档；需要摘要时标注"同步自 X，冲突以 X 为准"。
5. **索引自维护**：新增/移动/删除文档后**必须**同步父目录 README 索引；新增 docs 子目录须登记到 docs-management 的登记表。生成物自动维护，不等用户提示。

## 3.3 首批规范文档（可先骨架 + 待细化标记）

- `docs/conventions/`：`directory-organization.md`（§二内容）、`docs-management.md`（3.1+3.2+登记表）、`meta-rules.md`（第五步）、`version.md`、`logging.md`、`naming.md`[可并入]
- `docs/reference/`：`architecture.md`（初始目录结构 + 数据流一句话）、`glossary.md`（术语表）
- `docs/guides/`：`collaboration.md`、`operations.md`（启动/测试/构建命令）

---

# 第四步：AGENT.md（接入指南，八节结构）

仓库根创建 `AGENT.md`，作为 AI Agent 与新维护者第一站。**详细规则不在此重复，一律指针 docs/ 单一事实源。**

1. **Role**：本仓库是什么、Agent 职责（协作/开发/测试/审查）、改动前必须遵守的规范。
2. **TechStack**：语言/框架/关键库/打包方式表。
3. **Commands**：安装、开发态启动、测试、构建、运行命令表（详源在 operations.md）。
4. **Architecture**：目录导航表（每个一级目录职责 + README）+ 核心数据流/模块职责一句话。
5. **Conventions**：何时必读哪份规范的表。
6. **Boundaries**：三类——
   - **Always**：文档增删后同步索引；生成物过期则重新生成、不手改、不提交；任务收尾做"文件组织自检"（文件是否落位、根目录是否出现兜底模式产物、索引是否同步）。
   - **Ask First**：结构性重构、移动/删除正式文件、改目录组织、打包/发布/加依赖/改构建、动示例数据一致性逻辑。
   - **Never**：不手改构建产物；版本只出自唯一事实源；不提交 secrets；不擅自 push/强推/破坏性 git。
7. **Common Pitfalls**：已知陷阱清单（随项目填写；新项目可直接抄团队的 E1–E8，见第六步）。
8. **References**：docs 索引与关键链接。

---

# 第五步：团队契约（AGENTS.md，多 Agent 时）

若事实清单第 9 项为「是」，把 `AGENTS.md` 完整落地（模板见 [团队契约模板](../../prompts/agent-team-contract-template.md)），核心四件套：

1. **L1–L12 派发不变量**：任务先行/自报不算验收/证据关闭/人权限/回滚方案/失败可见/压缩后重查/版本级规划/显式 mode/决策留痕/工作区边界/粒度棘轮。
2. **验收阶梯 L0–L6**：typecheck → 单测 → 黄金 → 索引 verify → 构建 → **L5.5 真实浏览器剧本** → L6 用户点检。铁律：`index --write` 先于 `verify`；自报全绿必须贴输出；jsdom 不等价浏览器。
3. **漂移审计 A1–A9**：spawn 带 mode/task、done 带 evidence/verdict、tag 存在、计划不落后、决策留痕、幽灵 owner、版本一致。基线机制：存量债务如实呈现，新违规必须 FAIL。
4. **记忆机制**：成员记忆卡（`team/memory/<member>.md`，有界、带证据、非客观事实）+ 派发日志（append-only）+ 决策索引。跨会话交接读「索引 + 模块 README + 决策」，不读聊天记录。

单人项目裁剪：只保留 L2/L3/L5/L6/L10/L11/L12 中适用的部分，删掉 spawn/审计/记忆卡章节。

---

# 第六步：索引契约（FRAS 基线）

1. 建 `arch/index.yaml`：每个受管源文件一条 `file / f / r / a / s / source_sha256`。
   - `f`：文件职责（≤60 字，独立可读）；`r`：必读依赖；`a`：上层调用者；`s`：代码推不出的隐性约束。
2. 建索引生成/校验脚本：`scripts/index.mjs`（或等价）——
   - `--write` 只更新 `source_sha256`；语义由人/Agent 撰写，机器不改语义；
   - 校验：I1 覆盖（每个源文件有条目）、I2 无 stale/orphan、I3 `f` 非空可读。
3. 接入 `pnpm verify`（或等价门禁），**改文件后先 `index --write` 再 verify**（E6）。
4. 索引写入独占：Indexer 角色；其他协作者只读，改动代码后触发重新生成。

**实战教训（直接抄进 Common Pitfalls）**：
- 脚本批量改大模板文件 = 语法破坏（E2）；只用 edit 工具逐处改。
- 状态机新增状态必须审计所有事件通道（E5）。
- 多文档结构下 `querySelector` 限定到激活文档（E4）。
- 验证页必须随修复重建，否则假阴性（E8）。

---

# 第七步：图示契约（有架构需求时）

1. 建 `arch/` 与 1 张图（系统上下文或容器图，二选一，不预铺）：元素必填 `id/kind/name/summary`；关系必填 `id/kind/from/to/summary`；文档必填 `purpose/non_goals`。
2. 校验分级 L0–L4 必须通过：语法 → 结构 schema → 完整性（ID 唯一/引用不悬空）→ 记法（kind 词表/关系矩阵）→ 跨文档引用。
3. 批注规范写入 conventions：`ai_hint` 必须是祈使句（动词开头/优先/禁止/必须），≤200 字，禁模糊词；AI 只能追加 thread，不得改人工批注 status/body。
4. finding 必须可执行：每个 finding 带 `code/level/severity/element_id/message/fix_hint`，**禁止"请检查配置"式空话**。
5. 图码互链：至少一条链（图元素 → 代码路径或 ADR）；无任何链接的元素视为装饰，CI 给 warning。

---

# 第八步：执行步骤（按序执行，完成后自检并汇报）

1. 按事实清单与用户对齐（或用户授权默认值）。
2. 建 §二 目录骨架 + 每目录 README。
3. 建根目录文件：README(.cn)?、LICENSE、.gitignore（生成物/临时物/兜底模式）、包清单骨架、AGENT.md。
4. 建 §三 docs 体系：子目录 README + 首批规范文档。
5. [多 Agent] 建 AGENTS.md 团队契约 + team/owns.yaml + todo/ 四件套。
6. 建索引契约：`arch/index.yaml` + 生成/校验脚本 + 接入 verify。
7. [有架构需求] 建 1 张图 + 校验 + 批注规范。
8. 跑自检清单（§3），向用户汇报目录树 + 文件清单 + 待细化项，**等待确认后再进入开发**。

---

# 第九步：自检清单（Definition of Done）

**仓库级**
- [ ] 每个一级目录有 README 且首行即职责；根目录无越权文件
- [ ] 临时文件规则已写入 conventions；.gitignore 含 artifacts/ logs/ 与兜底模式
- [ ] docs 根只有 README + to-dolist；所有文档有头部三要素；索引已登记
- [ ] AGENT.md 八节齐全，Boundaries 三分类（Always/Ask First/Never）清晰
- [ ] 单一事实源落实：版本文件存在、包清单不硬编码版本、无重复维护正文
- [ ] 索引：每个源文件有条目、无 stale/orphan、`f` 非空可读、门禁接入 verify
- [ ] [有图] 图示 L0–L4 全绿；每条 `ai_hint` 通过句式检查；finding fix_hint 可执行
- [ ] [多 Agent] L1–L12 不变量、验收阶梯、漂移审计、记忆机制落盘
- [ ] 不存在的配置/依赖未虚构；生成物未手动编辑、未提交
- [ ] 汇报含：可裁剪项标注、待用户确认事项、下一步建议

**变更级（每次提交）**
- [ ] 改了代码 → 索引已 `--write` 且 verify 绿
- [ ] 改了结构 → 图已更新且校验通过
- [ ] 有架构决策 → 写了 ADR 并在图上链接
- [ ] 有破坏性变更 → 有批准记录 + 回滚方案

**开工前没有用户确认 = 尚未开始。**
````

---

## 3. 自检清单（Definition of Done）

即 §2 代码块内「第九步」；作为 Agent 交付前的硬门槛，逐项打勾。

---

## 4. 与 v1 的关系

| 层 | v1（2026-09-08） | v2（本文件） | 差异 |
|---|---|---|---|
| 目录契约 | ✅ 有 | ✅ 有（新增 `arch/`） | 图示契约落位 |
| 文档体系 | ✅ 有 | ✅ 有 | 无实质变化 |
| AGENT.md | ✅ 有 | ✅ 有 | 补充经验教训 |
| 索引契约 | ❌ 无 | ✅ FRAS + 门禁 | 新增 |
| 图示契约 | ❌ 无 | ✅ 图 + 校验 + 批注 | 新增 |
| 团队契约 | ❌ 无 | ✅ L1–L12 / 阶梯 / 审计 / 记忆 | 新增 |
| 验收阶梯 | ❌ 无 | ✅ L0–L6（含剧本） | 新增 |

> v1 两份原文件（`new-project-init-prompt.md`、`纯agent团队开发基础设施新范式.md`）保留为历史，不再更新。
