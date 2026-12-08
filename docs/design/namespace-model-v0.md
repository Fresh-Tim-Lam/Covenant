# 命名空间模型 v0（元素命名空间 / 图命名空间）

> **用途**：定义 Covenant 的「元模型 + 可自定义命名空间 + 12 件套作为示例」范式：双层命名空间、项目级继承、词表冲突、图间关系、跨项目发布与存/取/查看。
> **目标读者**：Lead、arch-owner、profile/CLI owner；人决策者。
> **状态**：概念草案（2026-12-08），**不含 schema 变更**；schema 待细化到"歧义可判定"后另走 Ask First。
> **关联**：[diagram-taxonomy.md](diagram-taxonomy.md)（元模型论证 §3–§4）、[profiles-catalog-v0.md](profiles-catalog-v0.md)（预置剖面，本版降为示例）、[format-spec-v0.md](format-spec-v0.md)（格式契约，未改）、[open-questions.md](open-questions.md)（裁决记录）、[cdv-v0.5.0-plan.md](cdv-v0.5.0-plan.md)（CDV 对齐）。

---

## 1. 裁决背景（2026-12-08）

`diagram-taxonomy.md` §3 已论证「穷举图类型是错的」；但既有实现仍是**预置剖面注册表**（10 个 + `kernel@1`）。本轮裁决把它演进为：

> **元模型 + 可自定义命名空间 + 12 件套作为示例。**

即：预置图种从"必学概念 / 内置代码包"降级为 **可选示例命名空间**；用户（人 + agent）可自己声明命名空间。

已定决策（D3）随之修订：MVP 12 件套从"必须预置"变为"示例集"。

## 2. 双层命名空间（概念边界）

| | **元素命名空间**（Element NS） | **图命名空间**（Graph NS） |
|---|---|---|
| 作用对象 | **图**（一张图用什么语言画） | **工程项目**（项目有哪些图、图之间怎么组织） |
| 声明内容 | 元素类型、关系类型、必填字段、约束、（可选）图种模板 | 图间关系类型（展开/互补/引用…）、图组织 |
| 作用域 | 图（项目配置后全部图继承） | 工程项目（项目级配置） |
| 类比 | 类型定义 / 接口 | package / module 结构 |
| 现有对应 | 现有 `profile` 机制（升级为可自定义） | 新概念（`covenant.yaml documents` 为雏形） |
| 图间关系类型放哪 | 不放这里 | **放这里** |

**关键区分（用户裁决）**：图内关系（调用/读写/数据流）归元素命名空间；图间关系（展开/互补/引用）归图命名空间。二者不是同一概念。

### 2.0 声明段（语义唯一来源，程序不预设）

> **裁决（2026-12-08）**：语义由**程序完善元素声明**产生，框架不预设语义词表。`attack/priority/story_points` 等只是示例声明，用户/agent 可自定义。

| 声明段 | 内容 | 谁消费 |
|---|---|---|
| `elements` | kind + shape（形状） | 元素工厂/渲染 |
| `relations` | kind + line（线型）+ **roles（开放词表）** | 工厂/渲染/校验 |
| `requiredProps` / `propEnums` | 属性名/枚举（领域语义，如 story_points） | 工厂/校验 |
| `contact` | 空间语义（adjacent=同层 / overlap=共享职责…） | 投影/alignment |
| `projection` | intent/impl 字段分类（人-agent 接口） | CDV alignment/bridge |
| `diagramRelations`（图命名空间） | 图间关系类型（展开/互补/引用 + 自定义） | 图间关系校验 |

**原则**：机制（原子/结构关系/交互/投影计算）由程序固定；**语义（kind/role/属性/接触/图例）全部来自声明**。程序读声明 → 校验/渲染/投影；agent 可写声明（经门禁/人确认）——这就是"程序自己完善元素声明"。

### 2.1 项目级配置与继承

```yaml
# covenant.yaml（项目级，示意；非最终 schema）
use:
  element:
    - order-team@1      # 元素命名空间
    - c4-context@1      # 可选：示例命名空间
  graph:
    - order-project@1   # 图命名空间（项目作用域）
alias:
  苹果: fruit::苹果      # 项目级别名（见 §3）
```

- 项目配置后，**项目下全部图默认继承**该配置（图不重复声明命名空间）；
- **v0 不做图级多归属**（图只属于本项目；跨项目共享走"同一命名空间被多个项目引用"）；
- 图只声明自己用的**图种模板**（如 `context` / `sequence`），词表来自项目配置。

### 2.2 元素定义（两层，当前实现）

**层 1：内核通用字段**（所有命名空间共享，`packages/core/src/types.ts` 的 `ElementDef`）：

| 字段 | 必填 | 含义 |
|---|---|---|
| `id` | ✅ | 稳定标识（`e.xxx`），跨图/补丁/批注引用 |
| `kind` | ✅ | 元素类型（命名空间私有词表，见层 2） |
| `name` / `summary` | ✅ | 显示名 / 职责（人-agent 读懂的关键） |
| `tech` / `tags` / `props` | | 技术栈 / 标签 / 命名空间专有属性 |
| `constraints` / `links` / `parent` / `ports` | | 约束 / 锚点 / 层级归属 / 连接点 |
| `impl_status` / `evidence` | | 实现状态（CDV alignment）/ 实现证据 |

**层 2：命名空间声明**（`packages/profile/src/index.ts` 的 `ProfileDef`，v0 即元素命名空间）：

```yaml
elements: [person, container, datastore, queue, external-system]   # 允许的 kind
requiredProps: { container: [tech], datastore: [tech, storage_kind] }
propEnums: { datastore: { storage_kind: [rdbms, kv, object, search, file] } }
relations: { calls: { from: [person, container], to: [container, external-system] } }
rules: []   # 剖面专有可判定规则
```

**现有 11 个已实现命名空间**（内置示例三件套加粗）：

| 命名空间 | 元素类型（kind） |
|---|---|
| **c4-context@1** | person, software-system, external-system |
| c4-container@1 | person, container, datastore, queue, external-system |
| c4-component@1 | component, interface, container-ref |
| dfd@1 | external-entity, process, data-store |
| **er@1** | entity, attribute |
| flowchart@1 | start, end, process, decision, io, predefined, subprocess |
| **sequence@1** | actor, participant |
| state@1 | initial, final, state, choice, composite |
| deployment@1 | node, artifact, datastore, external-system |
| graph@1 | module, package, file, function, external |
| mixed@1 | 全部（ALL_KINDS，混合图） |

**关键**：`kind` 是命名空间私有词，通用字段保证跨命名空间可统一处理（CDV/bridge/校验对任何命名空间的元素都成立）；人不必背类型清单——agent 建议 + 默认值。

## 3. 词表冲突与别名（C++ 命名空间方案）

冲突场景：两个命名空间都声明 `苹果`。

| 规则 | 行为 |
|---|---|
| 裸名有歧义 | **报错并列出候选**（`fruit::苹果` / `brand::苹果`），不自动合并 |
| 全限定名 | `fruit::苹果` 永远可用 |
| 项目别名 | `alias: 苹果: fruit::苹果` 后裸名按别名解析 |
| 合并命名空间 | 属于**编辑层面**（命名空间编辑），v0 不做（v1） |

v0 只落地**使用层面**：全限定引用 + 项目别名 + 歧义报错。

## 4. 图间关系（图命名空间声明，v0 内置三类型）

> 设计依据（用户裁决）：图间关系的核心不是"抽象层级"，而是**同一对象的多视角，合起来才完整**。

| 类型 | 语义 | 例子 |
|---|---|---|
| **展开（expand）** | B 是 A 的展开/明细 | 上下文图 → 容器图；概览 → 细节 |
| **互补（complement）** | A 与 B 是同一对象的不同侧面，**合起来更全面** | 同一服务的：结构图 + 时序图 + 状态机（三张拼起来才完整） |
| **引用（references）** | A 引用 B，但既不展开也不互补 | 文档里引一张参考图 |

- 三个内置类型的**语义重叠最小**（细化 / 补全 / 指向），可作为用户 DIY 的示例；
- 用户可在图命名空间里**声明自定义图间关系类型**（DIY），图里实例化；
- 图间关系实例形如 `d.order-seq --complement--> d.order-ctx`（图 ↔ 图），后续可扩展"图 ↔ 元素"。
- **注意区分**：本节的"展开/互补/引用"是**图间关系类型**；`c4-context@1` 等是**元素命名空间示例**（§8），二者不是同一层面（前者=图与图的关系，后者=图内词表）。

## 5. 存储与发布（v0：本地目录 / git URL，无官方列表）

| 层 | v0 方案 |
|---|---|
| 包格式 | `namespace.yaml`（声明内容）+ 可选 `examples/` + `README`；包名 + 版本 + 内容 SHA-256 |
| 来源 | **本地目录** 或 **git URL**（`covenant ns add <name>@<ver> --from <path-or-git-url>`） |
| 锁定 | `covenant.lock`：来源 + revision/commit + sha256（同 lock 同图） |
| 缓存 | 项目内 `conventions/vendor/`（vendored，完全离线可复现）或用户级缓存 |
| 发布 | `covenant ns pack` 打包 → `covenant ns publish <git-url>`（= 发布/共享到 git 仓库或共享目录） |
| 查看 | `covenant ns list` / `covenant ns show <name>@<ver>` |
| **不做** | **官方命名空间列表 / 中央 registry 服务**（v1 再议） |

联网只发生在 `ns add / ns publish / ns update`；**查看与编辑图仍完全离线**（命名空间内容在 build 期解析并内嵌 HTML）。

## 6. 交互载体（裁决：保留三件套）

| 现有决策 | 保留理由 | 跨项目带来的变化 |
|---|---|---|
| ADR-0001 自包含 HTML | 离线可看、零安装、可审计 | 命名空间 build 期解析内嵌，HTML 仍离线 |
| ADR-0004 短时编辑服务 | 写回走门禁/备份/审计，human-only | 不变 |
| 本地端口 | 仅本地编辑写回 | 不用为命名空间开新端口 |

不引入新载体（Web 应用 / IDE 插件 / 桌面端）作为 v0；命名空间管理 = CLI 命令 + HTML 内只读「命名空间」面板（查看当前项目用了哪些、图间关系有哪些）。

## 7. v0 边界

**做**：双层命名空间概念、项目级配置继承、词表冲突+别名（使用层面）、图间关系三类型 + DIY 声明、本地/git 存发布、CLI 命令、HTML 只读面板。

**不做**：图级多归属、命名空间合并/编辑、官方列表/中央 registry、图间关系传递校验、自动合并冲突命名空间。

## 8. 待复核默认值（用户可改）

> **概念澄清（2026-12-08）**：**图间关系类型**（展开/互补/引用）与**元素命名空间示例**（`c4-context@1` 等）是两个不同层面的概念——前者定义"图与图怎么关联"，后者定义"图里能有哪些元素/关系类型"。不要把内置示例当成图间关系名称。

| # | 项 | 状态 |
|---|---|---|
| 1 | 图间关系第三类型命名 | **已确认（2026-12-08）**：`互补（complement）`；三类型 = 展开（expand）/ 互补（complement）/ 引用（references） |
| 2 | 内置示例**元素命名空间** | **已确认（2026-12-08）**：`c4-context@1`（结构）+ `sequence@1`（时序）+ `er@1`（数据） |
| 3 | 发布命令中文别名 | `ns publish` 英文为主；需要时加中文别名（**待定**） |

## 9. 与现有设计的关系

| 现有 | 处理 |
|---|---|
| `diagram-taxonomy.md` §3–§4 | 不重复，直接引用（元模型论证） |
| `profiles-catalog-v0.md` 10 个预置剖面 | **降为示例**（标注已更新） |
| `format-spec-v0.md` 的 `profile` 字段 | 概念上映射为"元素命名空间引用"，**格式未改** |
| `covenant.yaml documents` | 图命名空间组织的雏形，v0 复用 + 扩展图间关系 |
| `bridge chorus`（CDV B1） | 批注→任务通道不变；命名空间可作为任务上下文（v1） |

## 10. 评审收敛记录（2026-12-08，两份交叉评审）

> 评审报告：[arch-guard 规范评审](audits/spec-review/namespace-spec-review.md)（12 风险 / 11 遗漏 / P0×5）· [arch-owner 对抗评审](audits/spec-review/adversarial-review.md)（逐条判定 + E1–E5）。Lead 验收结论如下，**不改变 §10.1 的待拍板状态**。

**交叉一致成立（可信）**：R1 图级 `profile:` 与项目级继承冲突 · R2 元素命名空间粒度与 C4 多缩放需限定 · R3 图命名空间 instance/package 未区分 · R4 图间关系端点无 ID 契约 · R6 属性/包名冲突规则不全 · R7 版本语义未定 · R8 内容哈希规范化未定 · R10 项目清单无 schema/消费者 · R11 术语"命名空间"三义。

**经对抗修正**：R12（裁决矛盾）**过时**——主证据已由 `4f2343d` 修复，残留三处已随 `401dda4` 同步；R9"必须执行第三方代码"**依据过强**（闭集规则可纯数据化）；R5 的 expand 传递性/references 非传递**缺标准直接依据**（v0 只做方向、complement 对称、同对图唯一键）。

**重排后的优先级（待用户拍板）**：
1. **P0-A（最高）**：身份/作用域统一（project / graph NS / document / element NS 四类身份）+ 命名空间粒度 A/B 选择；
2. **P0-B**：版本与锁协议（`name@major` + 包 SemVer + lock 字段）；
3. **P1**：图间关系形式语义（方向/对称/唯一键）、命名空间加载与安全模型、跨命名空间解析、项目清单 schema、哈希规范化；
4. **P2**：术语表、审计内嵌、迁移矩阵。

**跨层新增问题（对抗评审提出，真实风险）**：
- **E1** 命名空间专有属性与 CDV alignment 脱节：B2 用 `relation.props.duration/closeReason` 做投影，但命名空间二层无"哪些属性属于 intent/impl"的声明，alignment 只读内核字段 → pack 上线后可能"形式绿、语义空"。**待决**：v0 只投影内核字段 + props 约定，或 namespace.yaml 增 `projection` 段。
- **E2** Chorus bridge 记录缺命名空间身份（跨命名空间同名 kind 验收歧义）→ 建议 `x-namespace` 承载。
- **E3** 无 `ns describe`/词表投影 → agent 自定义命名空间后只能猜 kind。
- **E4** 项目级 alias 不在交付物内（单文件 HTML 不自解释）→ build 时内嵌 resolved namespaces + aliases。
- **E5** CDV B3 计划与命名空间修订不同步 → 已在 `cdv-v0.5.0-plan.md` §3 B3 标注 superseded。

## 10.1 下一步（未启动）

1. **待用户拍板**：P0-A 身份/作用域口径 + 命名空间粒度 A/B（决定 R1/R2 能否解）、P0-B 版本与锁方向、E1 投影契约（v0 只投影内核字段 vs 加 `projection` 段）；
2. 细化到"歧义可判定"后，再讨论 schema（`namespace.yaml` 格式、`covenant.yaml` 扩展、`.cvn.yaml` 图间关系段）→ Ask First；
3. B3 范围随之修订：原"5 个预置 profile pack"→"命名空间引擎 + 3 个示例 + 六层视图示例"。B3 仍待用户「CDV B2 L6 OK，开 B3」。
