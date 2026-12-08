# 命名空间范式规范评审（Namespace Model v0）

> **评审对象**：`docs/design/namespace-model-v0.md`（NS）、`docs/design/profiles-catalog-v0.md`（PC）、`docs/design/diagram-taxonomy.md`（DT）、`docs/design/format-spec-v0.md`（FS）、`docs/design/open-questions.md`（OQ）。
> **评审方式**：只读（未改仓库任何文件、未运行构建/门禁）；外部标准依据于 2026-12-08 在线核对。本文是**评审建议**，不替人拍板。
> **版本锚点**：commit `a9bb1fd`（working tree clean）。各文档 sha256 前 12 位：NS `45f744f350c5`、PC `b69258ee26a6`、DT `99ffafd4399f`、FS `4161e88c2d87`、OQ `5e6b197d2045`。若文档继续演进，以本表为评审对象做 diff 复核。

## 0. 方法

- **范围**：概念是否与软件工程规范/行业先例一致、是否"歧义可判定"、是否遗漏必备概念；不评审具体 schema 字段（NS §10.2 尚未进入 schema）。
- **证据口径**：仓库文档给路径+节；外部标准给官方链接（见 §6）。未以模型记忆单独支撑结论。
- **限制**：概念草案阶段，部分结论是"可判定性"风险而非实现缺陷；外部标准只核对到概念/条款名层面（未逐句引用付费标准正文）。

## 1. 已验证设计（与行业一致/有先例）

| # | 结论 | 依据 |
|---|---|---|
| V1 | 双层拆分（元素命名空间=图内词表；图命名空间=项目/图组织）在概念上不重复，等价于"建模语言（元模型层）"与"视图组织（架构描述层）"的分工，和 FS §2 的 Tier-0/1/2 + MOF 类比同构 | NS §2；FS §2（Tier-0/1/2，明确对应 OMG MOF 四层）；[MOF] |
| V2 | "图是视图不是类型、不应穷举图种"与 C4 官方一致：C4 是分层抽象+分层图、同一模型的不同缩放级别 | DT §3；NS §1；[C4-home][C4-diagrams]（"hierarchical abstractions / hierarchical diagrams"、"different levels of zoom"） |
| V3 | 图间三关系有先例：`expand`≈C4 缩放/UML `«refine»`，`complement`≈同一架构的多视图（合起来才完整），`references`≈UML 一般 Dependency；C4 明确"不必用全 4 层"支持"图间关系"而非硬层级 | NS §4；[C4-diagrams]；[ISO42010-2022]（viewpoint/model kind）；[UML-2.5.1]（Standard Profile 构造型 `«refine»`/`«realize»`） |
| V4 | 词表冲突方案（全限定名 + 项目别名 + 裸名歧义报错）与 C++ namespace 的限定查找/别名同构；与 DDD bounded context 对多义词（Customer/Product）"显式上下文边界"的处理一致 | NS §3；[CppRef-NS]；[DDD-Fowler]（bounded context 与上下文映射） |
| V5 | "名称+版本+内容哈希+lockfile+本地/git 来源"与 npm/Cargo 的 lock+git/path 依赖模型同构；"同 lock 同图"对应可复现构建目标（注：npm/Cargo 仍有中央 registry，故"不建 registry"是取舍而非同构，OQ N7 已注明 v1 再议） | NS §5；[Cargo-lock]（lock 记录精确 git revision）；[Cargo-deps]（git/path 依赖与 update 语义）；[npm-lock][npm-spec]；[SemVer] 规则 3（已发布版本内容不可再改） |
| V6 | `name@主版本` + "主版本=破坏性" 与 FS §11 既有约定一致，并由 semver 支撑；精确内容由 lock 再钉一层 | NS §2.1；schema/kernel.schema.json `profileRef`（仅允许 `@[0-9]+`）；FS §11；[SemVer] 规则 8 |
| V7 | 项目级继承避免每图重复声明，与 Cargo workspace 依赖继承、npm workspaces 的"根声明、子级复用"同构；对 A4 单一事实源有利 | NS §2.1；FS 公理 A4；[Cargo-deps]（workspace 继承） |
| V8 | 构建期内嵌、离线查看，与 ADR-0001 自包含 HTML 一致；"联网只发生在 `ns add/publish/update`"是可测试断言（比"完全离线"更可判定） | NS §5–§6；ADR-0001；[Cargo-lock]（本地 lock 复现思路） |
| V9 | "12 件套降为示例 + v0 显式边界（不做合并/多归属/registry/传递校验）"符合"先定最小可判定集"的工程做法 | NS §7、§1；OQ N1；[C4-diagrams]（不必全用 4 层） |

## 2. 冲突或风险

| # | 冲突/风险 | 依据 | 后果 |
|---|---|---|---|
| R1 | **图级 profile 与项目级继承的冲突未裁决**：FS 要求文档 `profile:` 必填、视图可覆盖 profile；NS 说"图不重复声明命名空间、只声明图种模板" | FS §4、§5.6；NS §2.1；schema `required: [covenant,id,profile]` | 项目 `use.element` 列 ≥2 个命名空间时，"模板→命名空间"绑定算法未定义 → L3 词表/关系矩阵校验无法唯一判定；旧文档迁移规则缺失 |
| R2 | **元素命名空间粒度与"C4=同一模型多缩放"冲突**：仓库自己写明 c4-context/container/component 是同一家族不同缩放（不是三种记法），C4 官方亦然；NS §2.2 却把 11 个 profile 各自=一个命名空间 | PC §1 注；DT §2 注；NS §2.2；[C4-home][C4-diagrams] | 同一 C4 模型被拆成多套词表；kind（person/container…）重复定义、跨命名空间元素共享规则缺失；`expand` 的"上下文→容器"目标无法校验 |
| R3 | **"图命名空间=工程项目作用域"与"可被多项目引用"自相矛盾**：作用域是项目级配置，却又作为可分发包被跨项目引用；scope 与 artifact 被混为一个概念 | NS §2 表、§2.1；对比 C++ namespace（纯作用域，无版本）与 npm/Cargo package（分发单元，有版本）[CppRef-NS][npm-lock] | lock 语义、复用边界、版本一致性无法定义；"同 lock 同图"不可落地 |
| R4 | **图间关系实例缺 ID 契约**：示例用 `d.order-seq --complement--> d.order-ctx`，但 FS/schema 只定义 e./r./a. 等前缀，文档身份是路径 id | NS §4；FS §4（`id: payments/containers`）、§5.1；schema `docId`/`annotation` id 规则 | 图间关系端点不可解析，无法进 L1/L2 门禁，只能停留在散文层 |
| R5 | **三关系无形式性质**：expand 应有向/非自反/传递，complement 应对称，references 应有向非传递；NS §7 只排除"传递校验"，方向/自反/环/重复均未声明 | NS §4、§7；[ISO42010-2022]（correspondence 表达视图一致性）；[UML-2.5.1]（refine/realize 既定语义）；DT §4 | expand 环、A complement B 但 B 不对称、同对图重复边都能静默通过，与"消歧义"目标相反 |
| R6 | **冲突规则只覆盖 kind 裸名**，未覆盖 props/规则/命名空间名本身；现有多个 NS 重复声明同名属性（`storage_kind` 在 c4-container/dfd/mixed 枚举相同、deployment 只要求不枚举；`tech` 被多 NS 共用） | NS §3；PC §3.2、§4、§9；packages/profile/src/index.ts（`ProfileDef.propEnums`/`requiredProps`）；NS §5（包名跨来源） | 跨命名空间合并/导入时属性类型与 required 的合并规则缺失；两个 git 源都提供 `order-team@1` 时无命名冲突裁决 |
| R7 | **版本语义未定**：只写"包名+版本+内容 SHA-256"，未定义版本格式（X.Y.Z?）、解析规则（每 name@major 单版本？range？）、升级/回滚、同名同版本多来源优先级 | NS §5、§8；schema `profileRef`；FS §11；[SemVer] 规则 3/8；[Cargo-deps]（版本范围语义） | `covenant.lock` 字段与"同 lock 同图"无法写出；semver 的兼容承诺无法判定 |
| R8 | **内容哈希未定义规范化**：未说对什么做哈希（仅 namespace.yaml？含 examples/README？文件序/换行/符号链接）、何时校验（vendor 加载/build） | NS §5；[Cargo-lock]（lock 精确记录）；[npm-lock]（integrity） | 与"字节级可复现"不可比；篡改/漂移无法判定，vendored 与 git 树可能不等价 |
| R9 | **"命名空间是数据"与"当前实现是代码"冲突**：NS §2.2 说 v0 元素命名空间=TS 常量 `ProfileDef`；NS §5 的 namespace.yaml 包意味着运行期加载数据；FS §6 早已把剖面定义为文件 | NS §2.2；FS §6；packages/profile/src/index.ts（`ProfileDef`、`ProfileRule` 为 TS 函数）；packages/validate（静态依赖 @covenant/profile） | 自定义命名空间需新 loader + L1 schema；若规则仍用 TS 函数则必须执行第三方代码（安全模型缺失）；只允许闭集规则则表达力受限，需先二选一 |
| R10 | **项目清单无 schema、无消费方**：`covenant.yaml` 只有示例（根/examples 各一份），包代码中无读取；schema 只覆盖 `.cvn` 文档 | 根 `covenant.yaml`；`examples/covenant.yaml`；grep `packages/**/*.ts` 无 `covenant.yaml`/project manifest 引用；schema 目录仅 kernel | NS §2.1 的 `use/alias` 与 §5 的 lock 均不可执行、不可校验，错误只会静默 |
| R11 | **术语"命名空间"三义**：文档 id 被注释为"命名空间路径"、element id 被注释为"命名空间 slug"、NS 又定义"元素/图命名空间"；glossary 无"命名空间"条目 | FS §4、§5.1；NS §2；docs/reference/glossary.md | 同一词指 doc 路径/词表/项目组织，叠加 A2 稳定 ID 后容易把 doc id 当命名空间解析 |
| R12 | **裁决记录互相矛盾**：N1 修订 D3，但 D3 正文仍标"12 件套已定"且未注 superseded；N6 说 complement"待复核"而 NS §8 说"已确认"；OQ 头部"Q5–Q9 待定"与 §二"全部已定"冲突 | OQ D3、N1、N6、N9、头部；NS §8 | 读者/AI 可能按旧 D3 预置 10 剖面，直接违背 N1；"单一事实源"失效 |

## 3. 遗漏（范式缺失的必备概念）

| # | 缺失概念 | 为何必备（依据） |
|---|---|---|
| M1 | 命名空间版本/兼容语义：semver 规则、解析范围、升级/回滚、deprecate/yank、对 kernel/规范最低版本的要求（namespace 依赖内核字段与规则闭集） | 版本是分发的前提；FS §11 已给"主版本=破坏性"先例；[SemVer] 规则 3/8；[Cargo-deps] |
| M2 | 图间关系的形式语义与一致性规则：方向/对称/传递/自反/环/重复；跨视图 correspondence 规则 | [ISO42010-2022] 用 viewpoint/model kind 与 correspondence 描述视图间一致性；[UML-2.5.1] 的 refine/realize 有既定语义；DT §4 S3 要求跨图一致 |
| M3 | 命名空间与 C4 model/view、42010 viewpoint 的对应：谁定义 viewpoint（关注点/受众/purpose）？当前 profile 只管词表/矩阵，view/include 属文档 | DT §7 已区分剖面/视图/文档；FS §5.6；[ISO42010-2022]（视图由视点约束）；否则"图间关系"没有视点锚 |
| M4 | 跨命名空间引用解析：限定名可出现于哪些字段（kind、parent、ref、from/to、links?）、解析顺序（本地>alias>命名空间）、imports 与 namespace 的关系、alias 链/环、大小写与 Unicode NFC/NFD（中文名 `苹果`） | NS §3 只给了"冲突时"的规则，未给"解析算法"；FS §4 imports；[CppRef-NS]（限定查找） |
| M5 | 四类身份的关系：project / graph namespace（包）/ document（路径 id）/ element namespace（词表）；以及图-图端点解析 | schema `docId`；NS §4 的 `d.*`；FS §4；否则 R3/R4 无法收敛 |
| M6 | 命名空间包的安全与许可：namespace.yaml 的 YAML 口径（FS §3 的 CORE_SCHEMA+禁锚点必须同样适用）、哈希规范化、无 registry 时的信任/所有权、HTML 内嵌元数据转义、第三方包许可与 AGPL+商业双许可兼容 | FS §3；NS §5；packages/render/README（XML/JSON 转义约定）；OQ Q8 |
| M7 | 生命周期与可审计：build 产物内嵌 resolved manifest（name@version+sha256）、命名空间升级的 breaking 检测（covenant diff）、主版本迁移脚本 | FS §11 已要求 profile 主版本迁移；NS §6 声称"可审计"需落点 |
| M8 | 项目清单/工作区模型：`covenant.yaml` schema（use/graph/alias/documents/lock）、一仓多 project？graph NS 包与 project 的包含关系、lockfile schema 与合并冲突策略 | R10；FS §3 只有示例；NS §5 lock 无 schema |
| M9 | 多命名空间并存时的关系矩阵组合：`use.element` 列多个 NS 时 kind 集合、关系矩阵、requiredProps、propEnums 如何合并/冲突；`mixed@1` 是否保留 | NS §2.1 示例同时列 2 个 NS；PC §1（mixed@1）；否则 R2/R6 无法判定 |
| M10 | 发现性与最小包契约：无 registry 时第三方命名空间如何发现/校验（git tag 约定、README 模板、namespace.yaml 必填字段、示例有效性）；`ns list/show` 离线语义 | NS §5"不做官方列表"的代价需用约定补偿；[Cargo-deps]（git 依赖无中央列表的先例与代价） |
| M11 | 文档同步：N1 之后 PC §14"实现顺序即交付顺序"、DT §5"12 件套 MVP 已定 D3"、FS §13"决策均已拍板"均与 N1 不再一致，需标注 superseded | OQ N1；PC §1/§14；DT §5；FS §13；否则方案是新、契约是旧 |

## 4. 建议（可判定、最小改动，P0/P1/P2）

| ID | 建议 | 验收判据（可判定） |
|---|---|---|
| P0-1 | 先产"歧义可判定"检查单：把 NS §10.2 的 Ask First 前置条件写成 10 条核对项，每项对应一个 finding code 或明确"v0 不校验" | 10 条每项都有正例/反例与对应错误码；缺项即为未达 schema 前置 |
| P0-2 | 先统一身份/作用域：一页表定义 project / graph NS / document / element NS 的标识与作用域，并消除 NS §2 与 §2.1 关于"graph NS 是项目作用域还是可分发包"的矛盾（二选一，或拆成 project-config 与 graph-package 两个概念） | 4 个解析反例（跨项目引用、doc id、d.* 端点、同名包冲突）都能给出唯一结论 |
| P0-3 | 定版本与锁协议：`name@major` 与包版本 X.Y.Z、lock 字段（source/revision/sha256/resolvedVersion）、解析规则（每 name@major 单版本、显式 update、冲突报错），与 FS §11 对齐 | 3 个 lock 正例 + 4 个失败例（版本不兼容/来源冲突/哈希不符/离线缺失）判定明确 |
| P0-4 | 定图间关系形式语义：expand=有向/非自反/传递闭包，complement=对称，references=有向；v0 至少实现自反/环/重复/对称性检查并给 finding code（跨图语义一致性留 v1） | 4 类反例（自反、expand 环、asymmetric complement、重复边）被拒；示例图通过 |
| P0-5 | 定元素命名空间粒度与 view/viewpoint 归属：选 A"一 NS=一门语言/记法家族（c4@1 内含 context/container/component 模板）"或 B"一 NS=一种图（现状 11 个）"；若选 B 必补"同模型跨 NS 元素共享/expand 校验"规则；并定义 viewpoint 归属（42010） | 一段 C4 三视图示例（context/container/component）能通过所选方案的校验；切换方案时有明确迁移说明 |
| P1-1 | 命名空间加载链与安全模型：namespace.yaml schema（L1）+ loader（project/vendor/cache）+ 规则只允许闭集 12 类 + x- 扩展、禁止执行第三方代码；与静态 `ProfileDef` 的兼容/迁移路径 | 自定义 NS 正例 + 未知规则/重复 kind/篡改 hash 三类反例各有 finding |
| P1-2 | 跨命名空间解析规范：限定名字段范围、解析顺序、alias 链/环、Unicode 归一化、错误码；以 DT §4 S2 为消歧目标 | 歧义/别名/前向引用/alias 环各 1 例，输出唯一结论或明确报错 |
| P1-3 | 项目清单 schema + 门禁：`covenant.yaml` schema（use/graph/alias/documents/lock）；`covenant check` 覆盖；lockfile 离线/tamper 校验 | 坏清单 exit≠0 且 finding 可读；好清单 `pnpm verify` 不变 |
| P1-4 | 哈希规范化与离线校验：定义 namespace 目录规范化哈希（文件集/顺序/换行）、vendor 校验、`ns update`/`ns verify` 语义 | 两种等价目录同 hash；篡改目录被 `ns verify` 拒绝 |
| P1-5 | 裁决与文档同步：OQ D3 标注 superseded by N1；N6 complement 状态与 NS §8 统一；OQ 头部 Q5–Q9 状态修正；PC §14/DT §5/FS §13 同步"降为示例" | grep 不再出现"已定/待定"冲突；三份文档各自指向 N1 |
| P2-1 | 术语表：glossary 增"元素命名空间/图命名空间/命名空间包/项目清单"，澄清与 doc id"命名空间路径"的区别 | 术语表 4 条 + 与 FS §4/§5.1 用词一致 |
| P2-2 | build 内嵌 resolved manifest（审计），并扩展 `covenant diff` 检测命名空间升级 breaking | 产物可查 name@version+sha；升级破例被 diff 标 breaking |
| P2-3 | 命名空间面板的转义/许可/归属标注（复用 render 的转义与 CSP 约定），并给第三方命名空间许可兼容说明 | HTML 注入元数据不产生可执行脚本；面板显示来源与许可字段 |
| P2-4 | 迁移与兼容矩阵：11 个内置 profile ↔ namespace ref 映射；v0 保持 `profile:` 字符串兼容（内部映射到 element NS），旧文档零改动 | 全部 examples 不改文件通过 check；映射表 11 行 |

## 5. 结论

- **方向与行业一致**：元模型+命名空间+示例的组合，与 ISO 42010 的 viewpoint/view、C4 的分层缩放、UML/MOF 的 profile/元模型分层、npm/Cargo 的 lock+git 分发模型可逐条对上（§1）。
- **尚未达到自己设定的 schema 前置条件**：身份/作用域（R3/M5）、版本与锁（R7/M1/M8）、图间关系形式语义（R5/M2）、命名空间粒度与 viewpoint 归属（R2/M3）、命名空间加载与安全模型（R9/M6）五处仍是"歧义不可判定"，按 NS §10.2 不应进入 Ask First。
- **最小收敛路径**：先做 P0-1~P0-5（文档级，不写代码），产出"决策表+正反例"；P1 再谈 schema 与 loader；P2 收尾术语/审计/迁移。

## 6. 依据索引

**仓库文档**：`docs/design/namespace-model-v0.md` §1–§10；`docs/design/profiles-catalog-v0.md` §1/§3.2/§4/§9/§12/§14；`docs/design/diagram-taxonomy.md` §2/§3/§4/§5/§7；`docs/design/format-spec-v0.md` §2/§3/§4/§5.1/§5.6/§6/§11/§13；`docs/design/open-questions.md` D3/N1/N6/N9/Q8；`docs/design/adr/0001-single-file-self-contained-html.md`；`schema/kernel.schema.json`；`packages/profile/src/index.ts`；`packages/render/README.md`；`covenant.yaml`、`examples/covenant.yaml`、`docs/reference/glossary.md`。

**外部标准/官方页**（2026-12-08 核对）：
[C4-home] https://c4model.com/ ·
[C4-diagrams] https://c4model.com/diagrams ·
[ISO42010-2022] https://www.iso.org/standard/74393.html ·
[UML-2.5.1] https://www.omg.org/spec/UML/2.5.1/ ·
[MOF] https://www.omg.org/spec/MOF/ ·
[SysML] https://www.omg.org/spec/SysML/2.0/（抓取时 OMG 站点 TLS 异常；SysML 作为 UML profile 的事实另见 https://sysml.org/） ·
[DDD-Fowler] https://martinfowler.com/bliki/BoundedContext.html ·
[CppRef-NS] https://en.cppreference.com/w/cpp/language/namespace ·
[SemVer] https://semver.org/ ·
[Cargo-lock] https://doc.rust-lang.org/cargo/guide/cargo-toml-vs-cargo-lock.html ·
[Cargo-deps] https://doc.rust-lang.org/cargo/reference/specifying-dependencies.html ·
[npm-lock] https://docs.npmjs.com/cli/v11/configuring-npm/package-lock-json ·
[npm-spec] https://docs.npmjs.com/cli/v11/using-npm/package-spec
