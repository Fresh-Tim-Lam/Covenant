# F/G/H 类表达性补验（U2：需求 / 风险 / 组织）

> **用途**：用现有 schema（不扩展）画三张 F/G/H 类真实图，验证四原子（节点/线/区域/标签）覆盖度与缺口；补 `atom-model-expressiveness.md` 中 U2 未验证项。
> **方法**：`examples/atom-fgh/` 三张 `mixed@1` 图 → `pnpm exec tsx packages/cli/src/index.ts check examples/atom-fgh` + `render` 目检；不扩展 schema、不改源码。
> **结果**：3/3 图 `check` **0 error / 0 warning**；`render` 成功（story 2486×304·9 节点/8 边；threat 1526×418·9/7；team 1206×602·9/8）。

## 1. 三张图与四原子归类

| 图 | 节点（9） | 线（8/7/8） | 区域 | 标签 | check |
|---|---|---|---|---|---|
| `story-map.cvn.yaml` 用户故事地图 | 7×`process`（故事卡片：登录/OAuth/评审/SSO/MFA/上线/监控）+ 2×`person`（产品/开发） | 6×`flow`（优先级线）+ 2×`calls`（认领线） | 4×`swimlane`：Backlog/Ready/Doing/Done | 9 元素名 + 9 摘要 + 8 线摘要 + 4 区域名 + 3 批注 | ✅ 0/0 |
| `threat-model.cvn.yaml` 威胁模型 | 2×`person`（攻击者/合法用户）+ 1×`external-system`（CDN）+ 4×`container`（WAF/Web/API/认证）+ 2×`datastore`（用户库/审计库） | 2×`flow`（攻击线，props.threat）+ `uses`/`calls`×2/`reads`/`writes`（数据流） | 2×`trust-boundary`：DMZ / 核心可信区 | 9 元素名 + 9 摘要 + 7 线摘要 + 2 区域名 + 3 批注 | ✅ 0/0 |
| `team-topology.cvn.yaml` 团队拓扑 | 1×`person`（CTO）+ 8×`container`（交易 Web/移动/API/平台/数据/SRE/安全/架构 Guild） | 6×`message`（协作线）+ 2×`calls`（汇报线） | 2×`system-boundary`：交易域 / 平台域 | 9 元素名 + 9 摘要 + 8 线摘要 + 2 区域名 + 3 批注 | ✅ 0/0 |

**汇总**：27 节点 / 23 线 / 8 区域 / 9 批注；四原子在各图**均有落点**，没有第 5 类东西（`canvas`=0、未知字段=0）。

## 2. 无法表达 / 需绕过的点（逐条：现象 → 缺什么 → 最小扩展）

| # | 现象（图内落点） | 现有字段缺什么 | 最小扩展建议（可判定） |
|---|---|---|---|
| G1 线角色 | 攻击线、优先级线、协作线、汇报线在渲染上都是普通有向线；只能靠 `summary`/`props.line` 区分（`threat` 图攻击线 `flow` 与数据流线同线型） | `mixed@1` 的关系 kind 是各剖面并集闭集，没有"角色/子类型"维度；`props` 会保存但 schema/渲染/规则都不读 | 线原子加 `role` 维度（如 utility/attack/priority/collaboration/reporting），或允许命名空间声明 relation 词表；v0 最小：`relation.props.role` 约定 + 图例（`present.legend`），规则可校验 role↔kind 一致性 |
| G2 区域嵌套/重叠 | 故事地图需要"活动列 × 发布行"两轴；团队拓扑中交易域与平台域包围盒相交（含交叉团队成员）；区域都退化为成员包围盒 | `frames` 无 `parent`（L2 只允许 element.parent 且父必须是元素）；无嵌套、无重叠声明、无区域顺序 | 区域原子 v0.1 增加 `frame.parent`（嵌套）或 `frame.overlap`/`frame.group` 语义；渲染按区域树分层，而非各自算包围盒 |
| G3 节点词表/属性 | 故事卡片是 `process` + `props.story_points/priority`；团队是 `container` + `tech:"Feature Team"`（把团队类型塞进技术栈）；`mixed@1` 的 `requiredProps/propEnums` 基本为空 | 没有 `story/team/release` 等领域 kind；节点专有属性无类型/枚举，不能校验、不参与渲染 | 元素工厂消费命名空间 `requiredProps/propEnums`；mixed 示例至少声明 `props.story_points`/`priority`/`team_type` 的枚举与必填，否则领域语义只存在于文字 |
| G4 独立标签/图例 | 优先级 P0/P1、阶段列头、发布切片等"无主文字"只能塞进 `frame.name` 或线摘要；`canvas` 的 `ink/embeds` 之外没有文字 | `canvas` 无 `labels/text`；annotation 必须 attach 到图元（无 view 级自由标签的轻量表达） | 标签原子补独立标签（view 级 `canvas.labels[]` 或 `present.legend[]`），遵循 atom-model §7 待确认项③；否则图例无法进语义层 |
| G5 线穿区域（cross） | 攻击线穿过 DMZ / 核心区边界，但"跨信任边界"只能靠人看；无法表达"跨边界数据流必须脱敏"这类规则 | atom-model §3 的 `cross` 只是布局期计算，无显式投影/规则输入；`frames` 成员与关系端点没有交叉判定 | 不改 schema：在构建投影里派生 `crossings`（关系端点/线段 × frame 成员），供 L6/alignment 消费；若需人工声明再加 `relation.props.crosses` |
| G6 多跳攻击路径 | `attacker → CDN → WAF → web` 是一条攻击路径，但只能逐边批注；没有"路径"可整体标注/着色 | 线只连两点；区域是成员容器；无 path/chain 组合原子 | 线序列的最小扩展：`relation.props.chain_id`（同一路径分组）+ 批注 target 支持 `view`（已有）或新增 path 视图投影；不新增第 5 原子 |
| G7 区域方向/泳道轴 | 故事地图阶段应为竖向列/横向泳道，但 frame 渲染为通用边界框（story PNG 中四列是四个浮动虚线框），没有列序/轴向 | `frames` 只有 kind/name/members，无 order/axis/orientation | 区域加 `frame.axis: x|y` 与 `frame.order`（或 `present.lane_style`），布局据此排泳道；纯渲染/布局扩展，不动语义 |

## 3. 覆盖度结论

| 原子 | 判定 | 理由 |
|---|---|---|
| 节点 | **部分** | 27 个节点全部可归为"节点+形状"，但 F/G/H 需要的领域 kind（故事/团队/发布）只能借 `process/container`，专有属性（点数/优先级/团队类型/SLA）无类型、无校验、无渲染。 |
| 线 | **部分** | 23 条线全部可连节点，但攻击/优先级/协作/汇报四种"角色"在现有 kind 闭集里没有位置，只能写 `summary` + `props`，渲染与规则都不可判定。 |
| 区域 | **部分** | 8 个区域全部可建、`check` 通过，但只有"扁平成员包围盒"：无嵌套、无重叠语义、无方向/顺序；故事地图两轴与团队矩阵被压成一组平铺框。 |
| 标签 | **部分** | 名称/摘要/批注四类附着标签可用（9 批注均合法）；无独立图例/自由文字，story 的 P0/P1 与发布切片只能寄生在区域名/线摘要里。 |

**总体：部分（够沟通、不够校验/自动化）**。四原子能"画出"三张 F/G/H 图（check 0/0、渲染成功），但语义强度不足以支撑 AI 生成/规则校验：领域角色与区域结构大量靠 `props`/`summary` 兜底。建议将 U2 结论写成"结构覆盖✅、语义覆盖⚠️"，而不是宣称 F/G/H 已充分验证。

## 4. 对 atom-model-v0 的修订建议

1. **线原子增加 `role` 维度**（与 8 种线型正交），把 attack/priority/collaboration/reporting 作为首批 role；`kind` 仍表矩阵语义，`role` 表图内角色，二者可校验组合。
2. **区域原子补嵌套/重叠/轴序**：`frame.parent`（或 region tree）、`frame.overlap` 声明、`frame.axis/order`；否则"矩阵组织/故事地图"这类真实图只能近似。
3. **节点原子挂接命名空间属性 schema**：元素工厂必须消费 `requiredProps/propEnums`，让故事点数、团队类型、SLA 从"文字"变成"可校验属性"（对应 G3/G1）。
4. **标签原子补独立标签/图例**：把 `present.legend` 或 `canvas.labels` 纳入四原子的 label 实例，避免关键语义只存在于不可校验的摘要。
5. **`cross` 明确为派生投影**：由 frame 成员 × 关系端点/线段在投影期计算，输出 `crossings` 供规则/alignment；不新增源字段、不引入第 5 原子（与 §7 的"cross 无显式"一致，但补上消费方）。

## 5. 复现

```bash
pnpm exec tsx packages/cli/src/index.ts check examples/atom-fgh
pnpm exec tsx packages/cli/src/index.ts render examples/atom-fgh/story-map.cvn.yaml -o dist/story.svg
```
三文件：`examples/atom-fgh/story-map.cvn.yaml`、`threat-model.cvn.yaml`、`team-topology.cvn.yaml`。
