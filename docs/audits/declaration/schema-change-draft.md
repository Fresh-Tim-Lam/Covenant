# schema 变更草案 v0（原子模型落实：9 项）

> 状态：草案（2026-12-08），用户已授权 schema 变更；Lead 审后落地。
> 依据：docs/design/atom-model-v0.md §7（空间语义）/§8（G1–G7）/§10（C1–C3）/§11（标签附着）；docs/audits/spec-review/atom-design-review.md §3–§4；docs/audits/interaction/atom-interaction-feasibility.md §2/§5；docs/audits/declaration/declaration-schema-draft.md §3。
> 约束：本文件只写 docs/audits/declaration/；下列字段落地前逐项 Ask First + Lead 亲跑门禁。

## 0. 结论（9 项 = 7 kernel + 2 namespace，分两批）

| 批次 | 变更 | 兼容性 | 前置 |
|---|---|---|---|
| A（先做） | 1 representation、2 role、3 labels[]、6 frame.parent、7 frame.overlap、8 frame.axis、9 frame.order | 全部可选字段；15 文档零改动；golden 零 diff | schema 授权（已有） |
| B（随后） | 4 projection 段、5 contact 段 | 只进 namespace.yaml，不进 kernel；无 namespace 时=现状 | namespace 文件身份 P0-1 + loader（task-1 后） |

## 1. 变更清单（字段/默认/校验/错误码）

| # | 项 | 载体/类型 | 默认 | 校验规则 | 错误码 | 兼容 |
|---|---|---|---|---|---|---|
| 1 | `relation.representation` | kernel；`"line"`\|`"contact"` | line | enum；contact 仅 element↔element，禁止 routing/waypoints；contact 不入 layout 的 rank/端点/edges | L1 `schema/enum`；L3 `relation/contact-endpoint`、`relation/contact-routing` | 省略=现行为 |
| 2 | `relation.role` | kernel；slug 字符串 | 无 | pattern；namespace `relations[kind].roles` 已声明则必须 ∈ 表，未声明则开放 | L1 `schema/pattern`；L3 `profile/unknown-role` | 省略=无 role |
| 3 | `labels[]` | kernel；`LabelDef[]`（id `l.*`、text、attach、anchor、offset、x/y） | 无 | 见 §2 行 3；attach=null ⇔ x/y；anchor 按 attach kind；id 全局唯一 | L1 `schema/*`；L2 `kernel/duplicate-id`、`kernel/dangling-ref`、`label/anchor-invalid`、`label/position`、`label/offset` | 不写=不渲染 |
| 4 | `projection` | namespace.yaml；`{intent: string[], impl: string[], level?: Record<kind,L0..L4>}` | 无 | 字段路径可解析；intent/impl 不重叠；level kind 已声明 | `ns/projection-unknown-field`、`ns/projection-conflict`、`ns/projection-level` | 无 namespace 时不生效 |
| 5 | `contact` | namespace.yaml；`{adjacent?: string, overlap?: string, flush?: string}` | 无 | 键=闭集；值=非空文本 | `ns/unknown-contact` | 未声明=空间关系无语义 |
| 6 | `frame.parent` | kernel；frame id | 无 | 必须存在、非自身、无环；与 element.parent 不同义 | `kernel/dangling-ref`、`frame/parent-cycle` | 省略=扁平 |
| 7 | `frame.overlap` | kernel；frame id[] | 无 | 目标存在、非自身、去重；仅声明"允许重叠"（v0 不做几何校验） | `kernel/dangling-ref`、`frame/overlap-self` | 省略=不重叠 |
| 8 | `frame.axis` | kernel；`"horizontal"`\|`"vertical"` | 无 | enum；非 swimlane 使用给 warning | L1 `schema/enum`；L2 `frame/axis-kind`（warning） | 省略=按领域惯例 |
| 9 | `frame.order` | kernel；string[]（member id 有序） | 无 | ⊆ members、无重复、须同时有 axis | `frame/order-members`、`frame/order-duplicate`、`frame/order-axis` | 省略=数组序 |

> 依据：schema/kernel.schema.json（relation/frame/element）、packages/core/src/types.ts（RelationDef/FrameDef/CovenantDoc）、packages/patch/src/gate.ts（typed-field 校验先例）、packages/render/src/index.ts（frameBox/edgePaint）、packages/layout/src/index.ts（relations→edges）。

## 2. 正反例（可判定）

| # | 项 | 合法片段 | 非法片段 → 错误码 |
|---|---|---|---|
| 1 | representation | `{representation: contact, from: e.a, to: e.b}` | `{representation: wire}` → `schema/enum`；`{representation: contact, waypoints: [[1,2]]}` → `relation/contact-routing`；`{representation: contact, to: f.zone}` → `relation/contact-endpoint` |
| 2 | role | `{role: attack}`（namespace roles 含 attack） | `{role: "by pass"}` → `schema/pattern`；`{role: bypass}`（未声明）→ `profile/unknown-role` |
| 3 | labels 附着 | `{id: l.t1, text: 订单, attach: {kind: element, id: e.order}, anchor: inside-top}` | `{attach: {kind: frame, id: f.none}}` → `kernel/dangling-ref`；`{attach: {kind: element, id: e.a}, anchor: mid}` → `label/anchor-invalid` |
| 3 | labels 独立 | `{id: l.p0, text: P0, attach: null, x: 320, y: 80}` | `{id: l.x, text: X, attach: null}` → `label/position`；`{attach: null, x: 1, y: 2, offset: {dx:1, dy:1}}` → `label/offset` |
| 4 | projection | `{intent: [summary, props.story_points], impl: [impl_status, evidence]}` | `{intent: [nope]}` → `ns/projection-unknown-field`；`{intent: [summary], impl: [summary]}` → `ns/projection-conflict` |
| 5 | contact | `{adjacent: 同层模块，可直连}` | `{nearby: x}` → `ns/unknown-contact`；`{adjacent: ""}` → `ns/unknown-contact` |
| 6 | frame.parent | `{id: f.in, parent: f.zone}` | `{parent: f.self}` → `frame/parent-cycle`；`{parent: f.none}` → `kernel/dangling-ref` |
| 7 | frame.overlap | `{id: f.a, overlap: [f.b]}` | `{overlap: [f.a]}` → `frame/overlap-self`；`{overlap: [f.none]}` → `kernel/dangling-ref` |
| 8 | frame.axis | `{id: f.lane, kind: swimlane, axis: vertical}` | `{axis: diagonal}` → `schema/enum`；非 swimlane + axis → `frame/axis-kind`（warning） |
| 9 | frame.order | `{id: f.lane, axis: vertical, order: [e.a, e.b]}` | `{order: [e.none]}` → `frame/order-members`；`{order: [e.a]}` 无 axis → `frame/order-axis` |

- gate 侧复用同一 helper（先例 packages/patch/src/gate.ts `validateTypedObjectFields`），错误码前缀 `gate/` 镜像（如 `gate/label-position`）；新增 patch 路径 `/labels/-`、`/labels/<id>`（packages/patch/src/parse.ts 的 PATH 常量同构扩展）。

## 3. 现有 15 个示例影响（文档集：docs/audits/atom-model-expressiveness.md §1）

| 文件 | profile | 影响 | 说明 |
|---|---|---|---|
| examples/covenant-deps | graph@1 | 无 | 未用新字段；role 可选 |
| examples/covenant-self | c4-container@1 | 无 | 无 labels/frames |
| examples/impl-status-demo | mixed@1 | 无 | impl_status 语义不变 |
| examples/multi-view | c4-container@1 | 无 | 视图选择器不变 |
| examples/order-dfd | dfd@1 | 无（frame 可选迁移） | 1 frame；可选 parent/axis/order，当前无嵌套 |
| examples/order-er | er@1 | 无 | C1/C3 不适用 |
| examples/order-flow | flowchart@1 | 无 | — |
| examples/order-sequence | sequence@1 | 无 | C2 组合片段未用 |
| examples/order-state | state@1 | 无 | C3 组合状态现用 element.parent，保持 |
| examples/payments-arch | c4-container@1 | 无 | — |
| examples/payments-components | c4-component@1 | 无 | C1：未使用 ports[] |
| examples/payments-context | c4-context@1 | 无 | — |
| examples/payments-deployment | deployment@1 | 无 | — |
| examples/topology-junction | graph@1 | 无 | junction 是 node_style，非新字段 |
| arch/system | c4-container@1 | 无 | 44 elements/84 relations，无新字段 |

> 另：`examples/quickstart/mini` 与 `examples/atom-fgh/*`（task-28 新增 3 张）同样零改动；atom-fgh 建议**可选迁移**：props 中的角色语义 → `relation.role`（需 namespace roles 声明）、8 个 frames → `frame.parent/axis/order`。

## 4. C1–C3 v0 建议（依据 atom-design-review.md §4 + feasibility §5）

| 缺口 | v0 建议 | 理由 |
|---|---|---|
| C1 port | **不做** first-class port；保留 `element.ports[]` + `from/to: e.x:port.y` 为兼容近似；P1 增加便宜校验（port 必须在目标元素 ports[] 声明 → `kernel/dangling-port`） | 需 port 类型/方向/接口声明与 Schema，feasibility 未列 P0；现状 L2 只校验元素存在（packages/validate/src/index.ts 的 baseEndpoint） |
| C2 区域含线 | **不做**；明确 frame.members 只允许元素 id（保持现状 L2），v0 用"区域+标签+段批注"近似 | 允许线需 layout/render/gate/批注全链路改（feasibility §2 区域行、§5-4） |
| C3 节点内 region | **不做**；v0 用 `element.parent` 近似（语义弱，已知坍缩） | 需节点内 compartment 机制；`frame.parent` 只解决区域嵌套，不等于 C3 |

## 5. 实施顺序与测试清单

| 步 | 改动 | 测试/门禁 |
|---|---|---|
| 1 schema | 7 个 kernel 字段 + `$defs`（label/labelAttach/labelAnchor）；batch B 另加 namespace schema | kernel 正反例（packages/validate/src/validate.test.ts 新增或 schema-fields.test.ts）；`pnpm exec tsx packages/cli/src/index.ts check arch examples` = 0 error 不回归 |
| 2 core types | LabelDef、RelationDef.representation/role、FrameDef.parent/overlap/axis/order、CovenantDoc.labels | `pnpm typecheck`；packages/core/src/parse.test.ts |
| 3 gate + validate L2/L3 | gate helper + patch `/labels/` 路径；L2 label 引用/anchor/frame 环；L3 role 对照 namespace | packages/patch/src/patch.test.ts、apply-relations.test.ts；packages/validate/src/validate.test.ts 正反例 |
| 4 layout（render 前置） | contact 排除 rank/端点/edges；label anchor 几何；frame 嵌套/有序 lane | packages/layout/src/layout.test.ts；`pnpm golden` 零 diff（无字段文档） |
| 5 render | labels 渲染层 + contact 边界标记 + nested frame；无 labels 时输出字节不变 | packages/render/src/render.test.ts、label-online.test.ts、golden.test.ts（零 diff）；新增 labels 单测 |
| 6 viewer | 标签选择/编辑/拖拽（anchor/offset）、frame 点边界选择、contact 贴条点选 | packages/render/src/html.dom.test.ts、viewer.verify.test.ts、viewer/cdv.test.ts；L5.5 新增 `scripts/interaction/feature7-atoms.json`（`node scripts/interaction/run.mjs ...`） |
| 7 收尾 | 索引/文档 | `pnpm index --write` + `pnpm verify`（Lead 统一跑）；`pnpm modules` |

- 每批完成须贴：typecheck、scoped vitest、golden 零 diff、check 0/0；L5.5 必须真实浏览器（jsdom ≠ 浏览器，AGENTS.md §4）。

## 6. 与现有契约兼容策略

- **新字段全可选**：不写 → L1/L2/L3 结果与现状一致，黄金 SVG 零 diff（依据 schema/kernel.schema.json 的 additionalProperties:false + packages/render/src/index.ts 无字段分支）。
- **`.cvn.yaml` `profile` 不变**：namespace 身份复用内核 `profileRef` pattern `^[a-z][a-z0-9-]*@[0-9]+$`（schema/kernel.schema.json；docs/audits/declaration/declaration-schema-draft.md §3），旧文档 `profile: c4-container@1` 零改。
- **两载体分离**：representation/role/labels/frame.* 进 kernel schema（每篇文档可用）；projection/contact 只进 namespace.yaml（项目声明），无 namespace 时=现状。
- **frame.parent ≠ element.parent**：前者 frame→frame 嵌套，后者 element→element 层级；文档与错误码显式区分，禁止互借。
- **gate 镜像**：patch 侧沿用 `gate/*` 前缀（先例 gate/impl-status），判定语义与 L2/L3 一致。
- **接受即消费**：每字段落地批次内必须有消费者（validate/gate/layout/render/viewer 至少其一），禁止 schema 接受但全链路静默忽略（docs/design/format-spec-v0.md A5「未知即错误」精神）。
- **版本**：加性变更，`covenant: "0.1"` 与 schema `$id` 不变；如需 minor 版本由 Lead 决策（**P1**）。

## 7. 待裁决/风险

- **P0 labels anchor 枚举**：v0 取最小集（element: inside-top；relation: mid；frame: title-bar，docs/design/atom-model-v0.md §11 v0 范围）；segment[k].mid 需 pattern 留 v1。若要全表 v0，schema 需 enum+pattern 混合且渲染全实现。
- **P0 frame.overlap 语义**：v0 仅"允许重叠"声明，无几何校验（frames 无显式 bounds，frameBox 以成员包围盒推导；docs/audits/interaction/atom-interaction-feasibility.md §2）；几何校验留 v1。
- **P0 namespace 文件身份 P0-1 未决**：projection/contact 的 schema 载体取决于元素/图命名空间是否同文件（docs/design/namespace-model-v0.md §10.1）；batch B 需先拍板。
- **P1 C1–C3**：结构性缺口需独立 schema 提案（port 原语/区域含线/节点内 region），不在本草案。
- **P1 labels attach 范围**：本草案仅 element/relation/frame（§11）；view/document attach 留 v1（annotation target 支持 view/document，二者协议不同）。
- **最大兼容风险**：`frame.parent` 改变 `frameBox` 语义（嵌套/有序 lane）可能引起 order-dfd、atom-fgh 渲染回归；缓解：新字段存在才启用嵌套分支，旧文档走原分支 + golden 回归。labels anchor 依赖布局几何，若 layout 未输出锚点则 render 需自行计算（可复用 placeLabels 机制，packages/render/src/index.ts）。
