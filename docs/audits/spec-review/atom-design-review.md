# 原子模型 + 机制/语义分离 规范评审（Atom Model v0）

> **评审对象**：`docs/design/atom-model-v0.md`（AM，四原子/5 关系/交互矩阵/G1–G7/§9）、`docs/design/namespace-model-v0.md` §2.0（NS-2.0，声明段）、`docs/design/element-factory-v0.md`（EF）、`docs/audits/atom-model-fgh.md`（FGH，U2 补验）。
> **评审方式**：只读（未改任何文件、未跑代码）；外部标准于 2026-12-08 在线核对（见 §7）。本文是评审建议，不替人拍板。
> **版本锚点**：commit `15a7bcb`。sha256 前 12 位：AM `34995ad2ee09`、NS `2d65daab8513`、EF `35abfaa21a25`、FGH `ec8042935a72`。若文档继续演进，以本表做 diff 复核。
> **限制**：概念草案评审；不评审 schema 字段值（AM/NS/EF 均声明"不含 schema 变更"）。

## 0. 方法

- 对照四原子与 ISO 42010、C4 model、UML、SysML 的核心抽象；判定"机制 vs 语义"是否与行业实践一致；逐条判定 G1–G7；用真实图/语义做反例检验；给可信度评级。
- 覆盖判断分两层：**记法层**（画布原语：形状/线/容器/文字）与**模型层**（viewpoint/concern/correspondence、part/port、n 元关系等）。混层是本次评审要防的核心风险。

## 1. 四原子对软件工程图核心抽象的覆盖

| # | 标准概念 | 四原子+声明的承载 | 判定 | 依据 |
|---|---|---|---|---|
| 1.1 | ISO 42010 **view 内容**（模型元素/关系/记法） | 节点/线/标签直接承载 | ✅ 覆盖（记法层） | AM §1；[ISO42010] |
| 1.2 | ISO 42010 **viewpoint / concern / stakeholder**（视图由视点约束） | 无原子；仅 `meta.purpose`/`non_goals` 等文档元数据，无 viewpoint 一等对象 | ❌ 未覆盖（模型层，且无承载） | NS/FS 均无 viewpoint 实体；[ISO42010] |
| 1.3 | ISO 42010 **correspondence**（视图间一致性） | 图命名空间的 expand/complement/references（部分承载） | ◐ 原子层不覆盖；依赖 NS §4 且其形式语义未定 | NS §4；[ISO42010-FDIS] |
| 1.4 | C4 **model vs view**：抽象（system/container/component/code）是模型，diagram 是视图 | 原子=diagram 记法原语；C4 抽象由 `kind`+声明承载 | ✅ 概念一致（形状≠语义） | AM §5；[C4] |
| 1.5 | C4 全部图种（context/container/component/code/dynamic/deployment） | 四原子+布局/投影可结构表达；仓库示例可证 | ✅ 结构覆盖 | AM §5；`examples/` 15 文档统计见 `docs/audits/atom-model-expressiveness.md` §1 |
| 1.6 | UML 结构图（class/component/deployment/composite/package） | 节点/线/区域可画主体；**port、节点内 part、n 元关联**无落点 | ◐ 部分（见 §4 C1/C3） | [UML]；[SysML-IBD] |
| 1.7 | UML 行为图（sequence/state/activity） | 节点/线/区域可画主体；**组合片段（region 含线）、正交区域、消息顺序**无落点 | ◐ 部分（见 §4 C2） | [UML]；AM §3 |
| 1.8 | SysML BDD/IBD/requirement/parametric（Block 的 Parts/Ports/Connectors/Compartments） | 节点/线/标签近似；Parts/Ports 语义无声明机制 | ◐ 部分（见 §4 C1/C3） | [SysML-IBD] |

**判定**：四原子是**记法/画布原语**（node/edge/region/label ≈ 图形记法的 4 个基本构件），不是**模型抽象层**。对"结构上能画出"覆盖良好（记法层 ~✅）；对"模型层抽象"（viewpoint、part/port、n 元关系、fragment 包含）覆盖不全（◐/❌）。建议把"覆盖软件工程图核心抽象"收窄为"覆盖图的记法原语；模型层由命名空间声明+文档层承载"。

## 2. "机制 vs 语义"分离是否符合行业实践

| 类型 | 案例 | 与 AM §9 的关系 | 依据 |
|---|---|---|---|
| 正例 | **UML Profile / SysML**：内核元模型+Profile 扩展机制固定，stereotype/tagged value 提供领域语义；SysML v1 即 UML 2 的 profile | 与"机制固定、语义声明"同构 | [UML]；[SysML] |
| 正例 | **ISO 42010**：ADF/ADL（框架/语言机制）与 architecture viewpoint/model kind（语义约定）分开规定 | 支持"机制/语义"分层 | [ISO42010] |
| 正例 | **JSON-LD**：处理器机制固定，`@context` 按文档声明词项语义（"disambiguate keys shared among different JSON documents by mapping them to IRIs via a context"） | 与命名空间声明段同构 | [JSON-LD] |
| 正例 | **JSON Schema**：通用校验机制 + 声明式类型/枚举约束 | 与 G3（requiredProps/propEnums）同构 | [JSON-Schema] |
| 反例 | **UML Profile 只能扩展、不能新增内核元类或改变内核结构**；要新结构必须改元模型 | 与 AM G2/G7 需新增 schema 字段同理：语义需求会反向要求机制扩张 | [UML] |
| 反例 | **纯声明式校验只做实例结构/局部断言**，无法表达派生/跨文档事实（crossings、路径分组、消息顺序） | 与 AM G5/G6 同理：派生语义必须由机制（投影/规则）提供 | [JSON-Schema]；AM §8 |
| 反例 | **无类型 props 兜底反模式**：FGH G1 现状用 `props.threat/line` 承载角色，不可校验 | AM §8 G6 又提出 `relation.props.chain_id`，复制同一反模式 | FGH §2；AM §8/§9 |
| 反例 | **"机制无领域语义"表述过强**：connect/contain/attach 本身承载二元关系、部分-整体、附着的语义，却被 §9 列为"机制" | 机制=最小固定内核语义，而非"无语义" | AM §3/§9；[ISO42010] |

**判定**：分离方向符合行业实践（profile/context/声明式配置都是"内核机制固定、扩展语义声明"），✅ 成立。但须把表述从"机制（程序预设，无语义）"修正为"**内核固定语义（最小、可校验）+ 领域可扩展语义（声明）**"；同时承认**结构机制必须可扩展**（schema Ask First），否则 G2/G7 一类需求无法落地。

## 3. G1–G7 机制/语义逐条判定

| # | 缺口 | 机制/语义划分（AM §8） | 判定 | 依据/理由 |
|---|---|---|---|---|
| G1 | 线角色 | 机制=开放 `role` 字段；语义=`roles` 词表 | **成立**（补 role↔kind 声明约束，否则自由字符串不可判定） | AM §8；FGH G1 |
| G2 | 区域嵌套/重叠/轴序 | 机制=`frame.parent/overlap/axis+order`；语义=接触含义 | **成立**（但一行混了纯结构：parent/axis 不需要语义声明；overlap 含义才属 contact；应拆开） | AM §8、§3.1；FGH G2 |
| G3 | 节点领域属性 | 机制=工厂消费 `requiredProps/propEnums`；语义=属性名/枚举 | **成立**（与 JSON Schema 同构；但 enum/required 不足以表达范围/引用/唯一性，属机制能力扩展） | EF §3.1/§4；[JSON-Schema] |
| G4 | 无独立图例 | 机制=图例容器+渲染；语义=条目/文案 | **成立**（但图例是视图投影、不是原子；"机制层 vs 视图层"归属需写明） | AM §8；FGH G4 |
| G5 | 线穿区域（cross） | 机制=投影派生 `crossings`；语义="跨边界必须脱敏"声明/约束 | **依据不足**：机制成立，但语义落点缺——现有规则为闭集（12 类），无 crossings 谓词 | AM §8；`profiles-catalog-v0.md` §12；FGH G5 |
| G6 | 多跳路径无整体 | 机制=`relation.props.chain_id` 分组+path 投影；语义=分组语义名 | **不成立**：`props` 的字段名本身属于语义（NS-2.0/AM §9），且路径可由图遍历派生、无需存储；该划分把机制放进语义槽，复制 G1 反模式 | AM §8 G6、§9；NS-2.0 |
| G7 | 泳道无方向/顺序 | 机制=`frame.axis+order`；语义=轴含义/顺序值 | **依据不足**：机制成立，但"视图/声明"二选一未定；所有权决定顺序值是否可校验 | AM §8；FGH G7 |

**汇总**：成立 4（G1–G4，均附条件）· 不成立 1（G6）· 依据不足 2（G5/G7）。另：AM §7 与 `docs/audits/atom-model-expressiveness.md` §3 U3 对空间关系语义的 v0/v1 表述冲突（前者"v0 就必须有"，后者"v1 必须有"），需统一。

## 4. 反例检验：现有四原子+声明无法表达的真实图/语义

- **C1 SysML IBD 的 Parts/Ports/Connectors（最有力）**：IBD 显示 Block 内部的 Parts、Connectors、Ports、Interfaces；Port 是"接口连接点"（first-class）。格式层仅以 `from/to: e.x:port.y` 字符串兜底，但四原子无 port 原语、NS-2.0 无 port 类型/方向声明、EF 的 ElementSpec 无 port 字段 → 连接"到哪个 port、provided/required、类型"不可声明/校验。证据：[SysML-IBD]；`format-spec-v0.md` §5.1/§5.2；AM §1/§3；NS-2.0。
- **C2 UML 时序图组合片段（alt/loop/opt）+ InteractionOperand**：片段是区域、消息是线，但 AM §3 `contain` 基数只有"区域→节点/区域"，**不能包含线**；片段 operator/guard 只能塞标签，消息顺序仅靠数组隐式顺序（无 relation/atom），激活期无原子。→ "片段包含消息"的结构与顺序语义不可表达。证据：[UML]（SequenceDiagram/CombinedFragment）；AM §3；FGH §1（现状未用片段）。
- **C3 节点内部隔间/正交区域（UML 类隔间、SysML Block compartments、UML 组合状态 region）**：region 是"把节点圈成一组"的外部容器，`contain` 方向固定为区域→子节点；节点内部的 compartment/orthogonal region 无承载（实现可借 `element.parent` 绕过，但语义坍缩为"容器成员"，无法校验"每 region 恰一 initial"等规则）。证据：AM §1/§3；`profiles-catalog-v0.md` §8；[UML]；[SysML-IBD]。
- 补充（不单列）：UML **n 元关联**/ER 三元联系只能二元线+reification，声明无法区分"关联类 vs 实体"。

**结论**：能"画出"（结构近似）不等于"能表达语义"；C1–C3 是三类结构性缺口，不能仅靠"多写声明"解决，需在 schema 前补机制（port、part/节点内 region、边可入 region）。

## 5. 可信度评级

**评级：中**。理由一句话：方向（原子+声明、机制/语义分离）与 UML Profile、ISO 42010、JSON-LD 等先例一致，且结构覆盖有 15 文档+F/G/H 实证；但"覆盖"混淆了记法层与模型层，ports/parts/edges-in-region 三类结构性缺口 + G6 误判 + "机制无语义"过强，使该模型尚不足以支撑"agent 可生成/可校验"的宣称。

## 6. 建议（最小改动）

- **P0-1** 收窄覆盖声明：改为"四原子覆盖记法层；模型层抽象由命名空间声明+文档层承载"，并补 ISO 42010 concept→carrier 映射表（viewpoint/correspondence 标 missing）。验收：每个 42010 概念有唯一 carrier 或显式"不做"。
- **P0-2** 修 G6 与关系计数：`chain_id` 改为派生 path（不存储）或显式结构字段；AM §3 的"5 种结构关系"与 9 行关系表（junction/adjacent/overlap/flush）对齐并说明空间关系 v0 语义承载。
- **P0-3** schema 前补三类结构机制：port（引用+类型/方向声明）、节点内 part/region、线可入 region；用 C1–C3 做验收反例（改前不可表达、改后可校验）。
- **P1** 把 §9 改为"内核固定语义 vs 声明扩展语义"；G5 补 crossings 规则谓词（或明示 v0 不校验）；统一空间语义 v0/v1 表述。

## 7. 依据索引

**仓库**：`docs/design/atom-model-v0.md` §1/§3/§3.1/§5/§7/§8/§9；`docs/design/namespace-model-v0.md` §2.0；`docs/design/element-factory-v0.md` §2/§3.1/§4；`docs/design/format-spec-v0.md` §5.1/§5.2；`docs/design/profiles-catalog-v0.md` §8/§12；`docs/audits/atom-model-fgh.md`；`docs/audits/atom-model-expressiveness.md`。

**外部标准/官方页**（2026-12-08 核对）：
[ISO42010] https://www.iso.org/standard/74393.html ·
[ISO42010-FDIS] http://www.iso-architecture.org/ieee-1471/docs/_PRIVATE/ISO-IEC-FDIS-42010.pdf（公开草案，correspondence 术语） ·
[C4] https://c4model.com/ ·
[UML] https://www.omg.org/spec/UML/2.5.1/ ·
[SysML] https://sysml.org/ ·
[SysML-IBD] https://sysml.org/sysml-faq/what-is-internal-block-diagram.html ·
[JSON-LD] https://www.w3.org/TR/json-ld11/ ·
[JSON-Schema] https://json-schema.org/ ·
[MOF] https://www.omg.org/spec/MOF/
