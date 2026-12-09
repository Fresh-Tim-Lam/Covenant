# 术语表（glossary）v0

> **用途**：统一命名空间/原子模型相关术语；特别是 **元素命名空间 / 图命名空间 / 命名空间包 / 项目清单** 与既有"命名空间路径"的区分（P2-1）。
> **关联**：[namespace-model-v0.md](namespace-model-v0.md)、[atom-model-v0.md](atom-model-v0.md)、[format-spec-v0.md](format-spec-v0.md)、[migration-compat-matrix.md](migration-compat-matrix.md)。

## 1. 命名空间相关（P2-1 四条 + 辨析）

| 术语 | 定义 | 存放/标识 | 不混淆点 |
|---|---|---|---|
| **元素命名空间**（element namespace） | 一组**元素/线/区域声明**（kind、shape、roles、requiredProps/propEnums、contact、projection）：决定"图里能出现哪些形状、名字、必填项、空间语义" | `conventions/<name>.namespace.yaml`；项目 `covenant.yaml` 的 `use.element: [name@major]` | 是**图内词表**；与文档 id 无关 |
| **图命名空间**（graph namespace） | 一组**图与图之间关系**的声明（diagramRelations：expand/complement/references 等类型、方向、对称性） | `conventions/<name>.graph.yaml`；`use.graph: [...]` | 是**项目级图组织**；与文档 id 无关 |
| **命名空间包**（namespace package） | 可发布/可引用的命名空间单元（`name@major` + 文件）；v0 支持本地目录/git URL 引用，无官方注册表 | `name@major`；`covenant.lock` 记录 source+revision+sha256 | 不是 npm 包；不强制官方发布 |
| **项目清单**（project manifest） | 项目根 `covenant.yaml`：项目名、roots、`use`（引用哪些命名空间）、`alias`、旧 `profiles`、documents、index、adr_dir | 项目根文件 | 旧 `profiles` 仍兼容 |

**与"命名空间路径"的辨析**：文档 id（如 `orders/dfd`）里的斜杠是**路径/分组**（doc id 的一部分，用于视图/分组），**不是**上述任何命名空间；不要用"命名空间"称呼 doc id 路径。

## 2. 原子模型相关

| 术语 | 定义 |
|---|---|
| **原子**（atom） | 只有四种：节点（node）/ 线（edge）/ 区域（region）/ 标签（label）；图不是类型，只是原子组合 + 布局 |
| **结构关系**（5 种） | `connect`（线→节点）、`contain`（区域→节点/区域）、`attach`（标签→任意）、`cross`（线×区域，布局派生）、`share`（线×线，布局派生） |
| **空间关系** | `adjacent/overlap/flush`：默认视觉/布局；v0 由命名空间 `contact` 段声明语义（`relation.representation: line|contact`） |
| **contact 关系** | 不画线、用几何毗邻表达的连接；alignment 状态：drifted>unknown>impl_status>aligned>planned |
| **crossings** | 线穿越区域边界的构建期派生结果（`DATA.docs[*].crossings`），viewer 在关系/区域窗口显示 |
| **投影**（projection） | 命名空间 `projection` 段（intent/impl/level）驱动 CDV 双区字段分类（设计意图 vs 实现投影） |
| **标签附着**（label attach） | `labels[]` + `attach: {kind, id} | null`（null=独立标签）+ `anchor`（位置规则）+ `offset`；与批注共用 attach 协议但语义不同（内容 vs 意图） |

## 3. 机制 vs 语义（v0 裁决）

| 术语 | 定义 |
|---|---|
| **机制**（mechanism） | 程序固定：四原子、5 种结构关系、交互规则、几何/布局、投影派生。**机制不是"无语义"**——connect/contain/attach 本身带二元/部分整体/附着语义 |
| **语义**（semantics） | 命名空间声明：kind 名、role 词表、属性名/枚举、contact 含义、projection 分类、图例文案等（用户/agent 可扩展） |

## 4. 其他常用

| 术语 | 定义 |
|---|---|
| **剖面**（profile） | 内置的预置组合（11 个：c4-*/dfd/er/flowchart/sequence/state/deployment/graph/mixed）；**不是框架枚举**，是示例声明 |
| **对齐**（alignment） | CDV 双区计算：implemented/planned/drifted/unknown；`covenant/alignment/v1` |
| **L5.5 剧本** | 真实浏览器交互验收脚本（scripts/interaction/feature*.json），逐步截图 |
| **快照**（snapshot） | L5.5/人验结果沉淀（docs/audits/snapshots/<name>/），可回放比对 |
| **B3** | CDV 计划第三批（profiles/示例），当前**冻结**直到用户 L6 指令 |
