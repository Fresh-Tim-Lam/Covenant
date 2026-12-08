# 声明段格式草案：namespace.yaml v0

> 状态：**格式草案**（2026-12-08），不含 schema 变更；待用户拍板后按 N10 走 Ask First。
> 依据：docs/design/namespace-model-v0.md §2.0（声明段表）、docs/design/atom-model-v0.md §9（机制vs语义）、docs/design/element-factory-v0.md §3–§4；格式前身 docs/design/format-spec-v0.md §6。
> 本文只描述格式、不含实现；每条结论给出仓库路径依据。

## 1. 设计约束（先于字段）

1. **机制固定、语义声明**：四原子/结构关系/几何布局/投影计算由程序固定；kind、role、属性、接触语义、图例由声明提供（docs/design/atom-model-v0.md §9）。
2. **声明是数据，不是代码**：规则只允许闭集类型 + 参数，禁止执行第三方 TS（docs/audits/spec-review/namespace-spec-review.md P1-1；现状 `ProfileRule` 是函数闭包，见 packages/profile/src/index.ts）。
3. **解析口径沿用内核**：YAML 1.2 CORE_SCHEMA + 禁锚点/别名，未知字段非 `x-` 即错（packages/core/src/parse.ts；docs/design/format-spec-v0.md §3）。
4. **版本**：`name@major`，主版本破坏性变更（docs/design/format-spec-v0.md；`profileRef` pattern 见 schema/kernel.schema.json）。

## 2. 完整示例

### 2.1 元素命名空间 `order-team@1`

```yaml
namespace: order-team@1        # 文件身份；pattern 同内核 profileRef
extends: kernel@1              # 公共基线（docs/design/profiles-catalog-v0.md §2）
title: 订单团队画图语言
elements:                      # 段1：kind + shape（shape=机制枚举，kind=语义）
  - { kind: service,  shape: rounded-rect }
  - { kind: story,    shape: stadium }
  - { kind: decision, shape: diamond }
relations:                     # 段2：kind + line + roles（开放词表）
  - kind: calls
    line: solid
    arrow: target
    roles: [request, command]
    from: [service, gateway]   # 省略 from/to = 不限，等价旧矩阵
    to: [service]
  - { kind: priority, line: dotted, roles: [blocks, informs], from: [story], to: [story] }
requiredProps:                 # 段3a：领域必填（语义由声明提供）
  service: [tech]
  story: [story_points]
propEnums:                     # 段3b：领域枚举；形状同现 ProfileDef
  story: { story_points: ["1","2","3","5","8","13"] }
contact:                       # 段4：空间语义（键=机制闭集，值=语义文本）
  adjacent: 同层模块，可直连
  overlap: 共享职责，需主管确认
projection:                    # 段5：人-agent 投影契约（E1）
  intent: [summary, props.story_points]
  impl: [impl_status, evidence, props.actual_points]
  level: { story: L1, service: L2 }   # 可选：kind → L0–L4
```

### 2.2 图命名空间 `order-project@1`（段 6）

```yaml
namespace: order-project@1
diagramRelations:
  - { kind: expand,     symmetric: false, description: B 是 A 的展开/明细 }
  - { kind: complement, symmetric: true,  description: 同一对象的不同侧面 }
  - { kind: references, symmetric: false, description: 仅引用，不展开不互补 }
```

> 元素命名空间作用于图（词表），图命名空间作用于工程项目（图间关系），二者分层（docs/design/namespace-model-v0.md §2），故示例拆两个文件；单文件承载两段为 P0-1。

## 3. 六段字段表

| 段 | 字段 | 类型 | 必填 | 校验规则 | 错误码建议 |
|---|---|---|---|---|---|
| 文件级 | `namespace` | string `^[a-z][a-z0-9-]*@[0-9]+$` | ✓ | 全局注册唯一；与包名/目录一致 | `ns/namespace-ref` |
| 文件级 | `extends` | 同上 pattern | | 必须已注册；继承链禁止环 | `ns/extends-cycle` |
| 文件级 | `title` | string 1–80 | | | — |
| 文件级 | `notation` | `{variants: string[], default: string}` | | default ∈ variants；变体名 slug | `ns/notation-variant` |
| 文件级 | `x-*` | any | | 扩展位（format-spec-v0.md A10） | — |
| elements | `kind` | slug `^[a-z][a-z0-9-]{0,62}$` | ✓ | 文件内唯一；不得与 extends 链重复 | `ns/duplicate-kind` |
| elements | `shape` | `rect｜rounded-rect｜stadium｜diamond｜parallelogram｜circle` | ✓ | 机制闭集；未知值报错 | `ns/unknown-shape` |
| relations | `kind` | slug | ✓ | 文件内唯一；与 elements 词表分开 | `ns/duplicate-relation` |
| relations | `line` | `solid｜dashed｜dotted` | | 缺省 solid；机制闭集 | `ns/unknown-line` |
| relations | `arrow` | `none｜target｜both` | | 缺省 target；机制闭集 | `ns/unknown-arrow` |
| relations | `roles` | string[] | | 开放词表；去重；实例 `props.role` 必须 ∈ 本表 | `ns/unknown-role` |
| relations | `from`/`to` | string[] | | 每项必须是本文件元素 kind；省略=不限 | `ns/relation-endpoint` |
| requiredProps | `Record<kind, string[]>` | | | kind 已声明；属性名 slug；不得与内核必填 id/kind/name/summary 冲突 | `ns/required-unknown-kind` |
| propEnums | `Record<kind, Record<prop, string[]>>` | | | kind 已声明；枚举值非空且互异 | `ns/prop-enum` |
| contact | `Record<adjacent｜overlap｜flush, string>` | | | 键=机制闭集（atom-model-v0.md §3/§7）；值为非空语义文本；未声明=该空间关系不承载语义 | `ns/unknown-contact` |
| contact | `relation.representation: line｜contact`（实例侧） | | | schema 待授权（atom-model-v0.md §7）；未授权前声明仅文档化 | — |
| projection | `intent` | 字段路径 string[] | | 路径 ∈ 内核字段或已声明 props；不得与 impl 重叠 | `ns/projection-conflict` |
| projection | `impl` | 字段路径 string[] | | 同上；impl 是 alignment/bridge 读取面 | `ns/projection-unknown-field` |
| projection | `level` | `Record<kind, L0｜L1｜L2｜L3｜L4>` | | kind 已声明；层级闭集（CDV 层级切换） | `ns/projection-level` |
| diagramRelations | `kind` | `expand｜complement｜references` 或自定义 slug | ✓ | 文件内唯一；内置三类必须保留 | `ns/duplicate-diagram-relation` |
| diagramRelations | `symmetric` | boolean | | 缺省 false；v0 仅记录不推导传递性 | — |
| diagramRelations | `description` | string | | 独立可读 | `ns/diagram-relation-description` |

> v0 不在 elements 声明 fill/dash：渲染 `THEME` 保留（packages/render/src/index.ts），v1 迁入声明（docs/design/element-factory-v0.md §5）。
> 实例侧行为不变：缺值不报 enum、required 缺失报 error（现状见 packages/validate/src/index.ts）。

## 4. 与现有契约的兼容性

- **`profile` 字段**：pattern 已是 `^[a-z][a-z0-9-]*@[0-9]+$`；概念上映射为"元素命名空间引用"，故 `namespace` 沿用同 pattern，`.cvn.yaml` 与 schema 均不需改（schema/kernel.schema.json；docs/design/namespace-model-v0.md §9）。
- **词表位置**：`ElementDef.kind`/`RelationDef.kind` 是开放 string，词表校验在 L3（schema/kernel.schema.json 的 `element`/`relation`）；声明文件即 L3 数据源，实例 finding 码保持 `profile/*` 不变（packages/validate/src/index.ts）。
- **与 `ProfileDef` 逐字段对应**：`ref→namespace`、`elements[]→elements[].kind`、`relations{kind:{from,to}}→relations[]`、`requiredProps`/`propEnums` 原样、`rules→` 闭集规则（待表示，P1-1）。依据 packages/profile/src/index.ts。
- **格式前身**：docs/design/format-spec-v0.md §6 的 profile 文件草案（vocabulary/required/relation_matrix/style.tokens）即本草案前身；本草案拆成六段并补 line/roles/contact/projection/diagramRelations。

### 4.1 现有 11 个 profile → 声明文件

| # | 现有 `ProfileDef.ref` | 声明文件 | elements（kind → shape） | relations | rules 迁移 |
|---|---|---|---|---|---|
| 1 | c4-context@1 | namespaces/c4-context.yaml | person/software-system/external-system → rounded-rect | uses | 3 条：1 条→exactly-one-of-kind，2 条需新类型 |
| 2 | c4-container@1 | namespaces/c4-container.yaml | person/container/queue/external-system → rounded-rect；datastore → rounded-rect | calls/reads/writes/publishes/subscribes | 无剖面规则（store 规则在 validate 通用层） |
| 3 | c4-component@1 | namespaces/c4-component.yaml | component/interface/container-ref → rounded-rect | calls/implements/depends-on | cycle→acyclic；orphan 需新类型 |
| 4 | dfd@1 | namespaces/dfd.yaml | process/data-store/external-entity → rounded-rect | flow/bidir-flow | 无（notation 保留变体） |
| 5 | er@1 | namespaces/er.yaml | entity → rect；attribute → stadium | has-attr/relates | parent→required-parent（+kind 需扩展）；duplicate/cardinality 需新类型 |
| 6 | flowchart@1 | namespaces/flowchart.yaml | start/end → stadium；process → rounded-rect；decision → diamond；io → parallelogram | flow | count/outgoing/unreachable→闭集；branches/label 需新类型 |
| 7 | sequence@1 | namespaces/sequence.yaml | actor/participant → rounded-rect | message/return | 4 个 finding 码：endpoint→矩阵；order/reply-pairing/reverse 需新类型 |
| 8 | state@1 | namespaces/state.yaml | initial/final → stadium；state/composite → rounded-rect；choice → diamond | transition | count→exactly-one-of-kind；outgoing→no-outgoing；可达性→reachable-from；冲突/子状态需新类型 |
| 9 | deployment@1 | namespaces/deployment.yaml | node/artifact/datastore/external-system → rounded-rect | communicates/calls | parent→required-parent；其余 2 条需新类型 |
| 10 | graph@1 | namespaces/graph.yaml | module/package/file/function/external → rounded-rect | imports/calls/depends-on | cycle→acyclic（需 warning 参数） |
| 11 | mixed@1 | 不迁移（合成剖面） | ALL_KINDS 并集 | 全放行 | 无；改为项目级组合/视图选择（P1-2） |

### 4.2 迁移路径（不破坏现有）

1. 在 packages/profile 新增纯函数 loader（namespace.yaml → 与 `ProfileDef` 同构对象），`getProfile`/`listProfiles` 签名不变，内置 ProfileDef 作回退（迁移策略同 docs/design/element-factory-v0.md §5）。
2. 用一次性生成器把 10 个非 mixed 剖面导出为 namespaces/*.yaml；`validate` 只换数据源，finding 码与阈值不变。
3. 规则闭集化：可映射的改为 `constraints:` 闭集类型（schema/kernel.schema.json 的 `docConstraint` 12 类）；不能映射的标 `x-rules: legacy` 暂留 TS 适配器。
4. 上述稳定后再改 schema（namespace 文件 schema、`relation.role`/`relation.representation`）→ Ask First（N10）。

## 5. 元素工厂对接点

| ElementSpec 字段（docs/design/element-factory-v0.md §3.1） | 声明段来源 | 备注 |
|---|---|---|
| `kind` | `elements[].kind` | — |
| `shape` | `elements[].shape` | v0 形状唯一来源；render 样式暂留 THEME |
| `defaults` | 无对应段 | 缺口 P1-4（建议 `elements[].defaults`） |
| `required` | `requiredProps[kind]` | 与现 L3 一致 |
| `constraints` | 闭集 `rules`（待定） | 同 P1-1 |
| `layer` | `projection.level[kind]` | CDV 层级切换 |
| `projection` | `projection.intent/impl` | 人-agent 接口 |

- 接口不变：`list/describe/create/validate/fromPatchOp`（docs/design/element-factory-v0.md §4）；新增 `loadNamespaces()` 供 `describe()`；`covenant brief --json` 输出 elements/relations 声明段（E3，docs/design/namespace-model-v0.md §10）。
- 校验时机：`create()`/`fromPatchOp()` 只读声明，findings 码沿用 `profile/*`，不引入新码。

## 6. 不确定/待裁决点

**P0**
- **P0-1 身份与作用域**（docs/design/namespace-model-v0.md §10.1 P0-A）：元素/图命名空间是两类文件还是一个文件两段（本草案按两类文件）。
- **P0-2 projection 是否进 v0**（E1 待拍板）：本草案给最小格式；若不做，alignment 只投影内核字段。
- **P0-3 contact 实例机制**：需 `relation.representation` schema 授权；未授权前 contact 段无消费者（docs/design/atom-model-v0.md §7）。
- **P0-4 shape/line 正式枚举**：本草案只取现有 render 可渲染的 6 形状/3 线型；cylinder/person 等延后（依据 packages/render/src/index.ts）。

**P1**
- **P1-1 规则表示**：现 12 类 `docConstraint` 不足以表达 seq/order、exactly-once、degree≥1（依据 packages/profile/src/index.ts 的 rules 与 schema/kernel.schema.json）。
- **P1-2 mixed@1**：合成剖面不应成为声明包。
- **P1-3 diagramRelations 实例承载**：`.cvn.yaml` 图间关系段 schema 待授权；方向/对称/唯一键语义待定（docs/design/namespace-model-v0.md §4）。
- **P1-4 声明默认值**：工厂 `defaults` 无声明位。
- **P1-5 别名/冲突与锁**：N5 别名解析、P0-B 版本与 `covenant.lock` sha256 规范化。
- **P1-6 projection 粒度**：本草案为文件级字段分类；per-kind 覆盖留 v1。
