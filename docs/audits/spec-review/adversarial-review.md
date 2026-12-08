# 对抗性交叉评审：命名空间规范评审（Namespace Model v0）

> **评审对象**：`docs/audits/spec-review/namespace-spec-review.md`（锚 commit `a9bb1fd`）及其被评审文档（`docs/design/namespace-model-v0.md`、`open-questions.md` N1–N10、`diagram-taxonomy.md`、`profiles-catalog-v0.md`）。
> **当前基线**：HEAD `4f2343d`（工作区 clean）。`4f2343d` 是"收下规范评审并同步裁决矛盾（P1-5/R12 文档修复）"提交，因此本评审在**当前树**上复核，而非复述报告写就时的状态。
> **方式**：只读；未改源码/schema/其他文档。仓库依据写到文件；外部标准只给官方链接，不逐句引正文。
> **限制**：概念草案阶段；本评审只判"结论是否成立/可判定"，不替人做取舍。

## 1. R1–R12 逐条判定

| # | 判定 | 独立理由 / 反例 / 依据 |
|---|---|---|
| R1 | **成立** | 文档级 `profile:` 仍必填（`schema/kernel.schema.json` L7、L13），而 NS §2.1 允许项目 `use.element` 列多个命名空间且"图只声明图种模板"；"模板 → 命名空间"的绑定算法未写。反例：项目同时 `use` 两个命名空间时，同一 `kind` 合法性与关系矩阵校验对象不唯一。风险成立，但根因是"v0 是否允许一项目多元素命名空间"未裁决，而非格式本身。 |
| R2 | **成立（需限定）** | C4 三档是同一模型的不同缩放（官方 [C4-diagrams]），而 `profiles-catalog-v0.md` §1 注与 `diagram-taxonomy.md` §2 注自述"同一家族"；`namespace-model-v0.md` §2.2 却把 c4-context/container/component 并列为 3 个元素命名空间。风险真实，但影响面被同一文档 §8 收窄（示例只取 c4-context）——**仅在项目混用 C4 三档时**触发，且与 R1 同根（P0-5），不应重复计为独立 P0。 |
| R3 | **成立（措辞应修正）** | NS §2 表把图命名空间的作用域写成"工程项目"，§7 又称"同一命名空间被多个项目引用"；同一术语同时指项目内配置实例与可分发包。判为"自相矛盾"略强，更准确是**未区分 instance 与 package 两层身份**；P0-2 的拆分方向正确。 |
| R4 | **成立** | NS §4 的图间关系实例用 `d.*` 端点，但 `schema/kernel.schema.json` 仅有 `docId` 路径型、`e./r./a.` 前缀规则，全文无 `d.*` 身份定义。后果可判定：这些端点无法进 L1/L2，只能停在散文档。建议先定义图端点与关系实例 id，再谈语义。 |
| R5 | **成立（部分依据不足）** | "无方向/对称/唯一性规则"成立：complement 若不对称，就与"同一对象的两侧面"语义冲突。但报告列出的 expand 传递、references 非传递**缺少直接标准依据**——[UML-2.5.1] 的 `«refine»` 与 [ISO42010-2022] 的 correspondence 均未规定传递/非传递闭包。建议 v0 只要求：方向、complement 对称、同对图唯一键；传递性显式留 v1。 |
| R6 | **成立** | NS §3 的冲突规则只处理元素 kind 裸名；`profiles-catalog-v0.md` 中 `storage_kind` 同时在 c4-container/dfd/mixed 声明（§3.2/§4/§9），`tech` 被多命名空间共用；包名跨来源冲突（NS §5）也无裁决。多命名空间并置时属性 required/enum 的合并规则确实缺失。 |
| R7 | **成立（V6 被高估）** | NS §5 只有"包名+版本+内容 SHA-256"，无版本格式/范围/升级/回滚；`schema/kernel.schema.json` 的 `profileRef` 仅允许 `@主版本`（L31–35），无法表达 NS 包完整版本或来源。因此报告 V6 称"与 schema 一致"只在主版本层面成立，**不能支撑分发协议**。 |
| R8 | **成立（影响面应限定）** | 哈希规范化未定义属事实（NS §5 只写 SHA-256）。但 git 来源已有 lock revision 可钉字节；真正无解的是本地目录来源与 vendored 树，风险应限定到这两类，否则会扩大前置条件。 |
| R9 | **成立，但"必须执行第三方代码"依据不足** | 冲突真实：v0 命名空间是 TS 常量 `ProfileDef`（`packages/profile/src/index.ts`，rules 为函数闭包），而目标形态是 `namespace.yaml` 数据包。但若规则保持 `profiles-catalog-v0.md` §6 的闭集规则类型 + 参数，则**可纯数据化、无需执行第三方代码**；缺口是"规则表示格式 + loader + 从静态注册表演进"，不是必然的安全执行模型。 |
| R10 | **成立** | 根 `covenant.yaml`（236 B）与 `examples/covenant.yaml` 只是示例；`packages/**` 中检索无该文件消费者（本评审复核为空），schema 只覆盖 `.cvn`。NS §2.1 的 use/alias 与 §5 的 lock 当前均无可执行落点。 |
| R11 | **成立** | `schema/kernel.schema.json` L29 的 `docId` 描述为"命名空间路径"，`docs/reference/glossary.md` 无"命名空间"词条，而 NS §2 另立"元素/图命名空间"。三义并存会成为 agent 与门禁的解析歧义源，建议 glossary 先消歧。 |
| R12 | **过时（主证据已被修复，但残留同步）** | HEAD `4f2343d` 已给 D3 加 superseded 注（`open-questions.md` L35）、N6 标"已确认 2026-12-08"（L137）、头部补 N1 状态（L5），故报告列举的"T 型矛盾"当前不成立。**残留**：`diagram-taxonomy.md` L207 仍"MVP 已定 D3=12 件套"，`profiles-catalog-v0.md` L13 仍"实现顺序即交付顺序"，`engine-architecture-v0.md` L275 仍"12 件套锁 MVP"——M11 只完成一半。 |

## 2. P0×5 判定

| ID | 判定 | 可判定理由 |
|---|---|---|
| P0-1 歧义检查单 | **合理（应最先做）** | 10 条 Ask-First 前置项是 schema 讨论的防漏网；但它与 P0-2/3/4/5 产物重复，建议合并为一份"决策表 + 正反例"，避免 5 份文档各自漂移。 |
| P0-2 身份/作用域统一 | **合理** | 4 类身份（project / graph NS / document / element NS）不统一则 R1/R3/R4 无解；验收要求"4 个反例给唯一结论"是可判定的。 |
| P0-3 版本与锁协议 | **合理** | `name@major` 与包 X.Y.Z、lock 字段、来源冲突都需要先定；建议拆两段验收（版本语义 / 来源与锁），避免一项阻塞全部。 |
| P0-4 图间关系形式语义 | **应降级为 P1** | NS §7 明写 v0"不做图间关系传递校验"；Ask-First 只需最小表：方向、complement 对称、唯一键。把"闭包/环/asymmetry 检查"整体列 P0 会把 v0 边界推翻，与 NS §7 冲突。 |
| P0-5 元素命名空间粒度 + viewpoint 归属 | **合理且应升级为最高优先**（与 P0-2 合并） | A/B 选择直接决定 `kind` 是否跨命名空间共享、expand 是否可校验；viewpoint 归属决定 NS 与 view 的边界（`diagram-taxonomy.md` §7 已把剖面/视图/文档分层）。该裁决不落，R1/R2 无解。 |

## 3. 原报告未提、但更重要的跨层问题（评审新增）

| # | 风险 | 依据 | 建议 |
|---|---|---|---|
| E1 | **命名空间专有属性与 CDV alignment 脱节**：CDV B2 已用 `relation.props.duration`/`closeReason` 实现 D8（渲染线型/隐藏），但这是自由 `props`，NS 二层只有 `requiredProps/propEnums`，没有"哪些属性属于 intent / impl projection"的声明；alignment 只读内核 `impl_status`/`evidence`/`links`。命名空间 pack 上线后，其专有投影字段不会被 alignment/层级切换识别，D8/D3 可能"形式绿、语义空"。 | `packages/render/src/viewer/script-cdv.ts` L136–154、`projection.ts` L18；`packages/validate/src/alignment.ts` L36–130；`docs/design/cdv-v0.5.0-plan.md` §3 B2 D8 | 在 namespace.yaml 增 `projection` 段（field→intent/impl/level），或明确 v0 只投影内核字段与 `props` 约定并加 finding 限制。 |
| E2 | **Chorus 交接丢命名空间身份**：bridge 记录只带 `target.kind/id` 与 acceptance，Chorus schema 无命名空间字段；跨命名空间出现同名 kind 时，任务验收语义不可判。 | `packages/cli/src/bridge.ts` L21–68；`docs/design/cdv-v0.5.0-plan.md` §2（StoredTask 字段） | bridge 记录增 `namespace`/`profile@version`（或以 `x-` 扩展承载），acceptance 使用全限定类型名。 |
| E3 | **agent 词表发现机制缺失**：NS §2.2 声称"agent 建议 + 默认值"，但 CLI/MCP 无 `ns describe`/词表投影，仓库也无 namespace loader（`packages/cli` 无 ns 命令）。自定义命名空间后 agent 只能猜 `kind`，L3 失败率会上升。 | `docs/design/namespace-model-v0.md` §2.2；`packages/cli` 命令面 | `covenant brief`/MCP 增加离线词表投影（kinds + requiredProps + relation matrix）；HTML 只读面板复用同一份数据。 |
| E4 | **别名解析不在交付物内**：项目级别名存于 `covenant.yaml`（当前无消费者，见 R10），单张 `.cvn`/单文件 HTML 交付时无法自解释裸名与别名，agent 重建"人-agent 约定"会断。 | `docs/design/namespace-model-v0.md` §3/§2.1；根 `covenant.yaml` | build 时把 resolved namespaces + aliases 内嵌 HTML 元数据（NS §6 面板的必备字段），并在 digest/brief 输出。 |
| E5 | **CDV B3 计划与 NS 修订不同步**：CDV 计划 §3 B3 仍列 5 个 profile pack，NS §10 已改为"命名空间引擎 + 3 个示例 + 六层视图示例"；且 B3 受用户 L6 门禁约束。按旧计划开工将多做 5 个 pack。 | `docs/design/cdv-v0.5.0-plan.md` §3 B3、§3.1；`docs/design/namespace-model-v0.md` §10 | 计划中显式标注 B3 范围 superseded，或单开一条"B3 范围重定"待用户确认。 |

## 4. 结论与可信度

**可信度：中。** 方向判断与多数风险成立、证据密度高（R1–R11 均可复核），但存在三类可改进：① R12 已被后续提交修复仍被当作现行矛盾（报告未核对 HEAD 漂移）；② R9 的"必须执行第三方代码"推论过强、R5 的传递性依据不足；③ P0 数量偏多且 P0-4 与 NS §7 的 v0 边界冲突、P0-1/2/5 产物重叠。建议按"合并 P0-1/P0-2/P0-5 为最高优先、P0-3 保留、P0-4 降 P1"重排后进入 Ask First。

**外部依据**：[C4-diagrams] https://c4model.com/diagrams · [ISO42010-2022] https://www.iso.org/standard/74393.html · [UML-2.5.1] https://www.omg.org/spec/UML/2.5.1/ · [SemVer] https://semver.org/ · [CppRef-NS] https://en.cppreference.com/w/cpp/language/namespace
