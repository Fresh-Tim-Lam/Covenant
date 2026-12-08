# namespace 身份与格式 v0（B 批起步）

> 状态：草案（2026-12-08，task-38）· 用户已授权 schema 变更（B 批 namespace 格式）与自动推进。
> 依据：docs/design/namespace-model-v0.md §2/§3/§5/§10.1（P0-A/P0-B）；docs/audits/declaration/declaration-schema-draft.md §2–§4；docs/audits/declaration/schema-change-draft.md §0（批次 B）。
> 范围：只定身份/路径/配置/解析规则；格式契约见 `schema/namespace.schema.json`，实现见 `packages/profile/src/namespace.ts`。

## 1. 四类身份（P0-A 最小统一）

| 身份 | 标识格式 | 作用域 | 声明位置 | 引用方式 | 唯一键 |
|---|---|---|---|---|---|
| **project** | `project: <slug>`（`^[a-z][a-z0-9-]*$`） | 整个工作区 | 根 `covenant.yaml` 的 `project:` | 项目根 | `project` 值 |
| **graph NS**（图命名空间） | `<name>@<major>`（同 kernel `profileRef` pattern） | 项目 | `conventions/<name>.graph.yaml`（`namespace:` 字段）或 namespace.yaml 的 `diagramRelations` | `covenant.yaml` 的 `use.graph: [...]` | `name@major` |
| **document** | `doc.id` = `<path>`（`^[a-z][a-z0-9-]*(/[a-z][a-z0-9-]*)*$`） | 项目内文档 | `.cvn.yaml` 的 `id:` + `covenant.yaml` 的 `documents:` | 文件名 + `id` | `project + "/" + doc.id` |
| **element NS**（元素命名空间） | `<name>@<major>`（同 kernel `profileRef` pattern） | 图 / 项目（项目下全部图默认继承） | `conventions/<name>.namespace.yaml` 的 `namespace:` | `.cvn.yaml` 的 `profile:` 与 `covenant.yaml` 的 `use.element: [...]` | `name@major` |

- **element NS ≠ graph NS**：前者定义"图内能有哪些 kind/关系"（替换/升级现有 `ProfileDef`）；后者定义"图与图怎么关联"（expand/complement/references + DIY）（namespace-model-v0.md §2）。
- 同一 ref（`name@major`）在项目内只允许**一个生效版本**；两个来源内容不同 → 冲突（见 §4）。
- 与现有契约兼容：`profile:` 字段 pattern 不变，语义从"剖面"升为"元素命名空间引用"；无 namespace 文件时回退内置 11 个 `ProfileDef`（行为=现状）。

## 2. 文件路径约定

| 文件 | 路径 | 顶层身份字段 |
|---|---|---|
| 元素命名空间 | `conventions/<name>.namespace.yaml` | `namespace: <name>@<major>` |
| 图命名空间 | `conventions/<name>.graph.yaml` | `namespace: <name>@<major>` |
| 项目清单 | 根 `covenant.yaml` | `project:` |
| 契约文档 | `arch/**/*.cvn.yaml`、`examples/**` | `id:` + `profile:` |

- `<name>` = ref 的 name 段（kebab-case），路径**不含** `@major`。
- **以文件内 `namespace:` 为权威**，路径仅约定；路径与 ref 不一致时给 `ns/path-mismatch`（warning，CLI 接线批次实现）。
- 解析口径与内核一致：YAML 1.2 CORE_SCHEMA + 禁锚点/别名（`packages/core/src/parse.ts`；loader 复用 `parseDocument`）。

## 3. `covenant.yaml` 的 `use:` 配置（新增，向后兼容）

```yaml
covenant: "0.1"
project: covenant
use:                                  # 新增：命名空间引用（v0 按此加载）
  element: [order-team@1, c4-context@1]   # 顺序=解析顺序（不覆盖：同名 kind 冲突报错）
  graph:   [order-project@1]
alias:                                # 项目级别名（C++ 风格全限定名）
  订单: order-team::order
profiles: [c4-container@1, dfd@1]     # 旧字段：等价 use.element（保留兼容）
documents: [arch/system.cvn.yaml]
```

- **无 `use:` → 不加载 namespace，行为=现状**；`use.element` 与旧 `profiles` 同时存在且不一致 → `ns/use-conflict`（CLI 接线批次报）。
- 加载顺序（v0 最小集）：项目 `conventions/` → 项目 `vendor/`（若存在）→ 用户级缓存（v1）；同一 ref 多来源按优先级取高者，内容不同记 warning（lock 细节留 v1）。

## 4. 解析顺序 / 别名 / 冲突最小规则

1. 按 `use.element` 列表顺序加载声明文件（文件内 `ns/namespace-ref` 不合法 → 该文件不生效）。
2. **文件内**：kind 在 elements/relations 各自唯一；`relation.from/to` 必须是本文件声明的元素 kind；`requiredProps/propEnums` 的 kind 必须已声明。
3. **跨命名空间合并**：同名元素/关系 kind 由 2+ namespace 声明 → **歧义**（`ns/kind-conflict` / `ns/relation-conflict`，列出 `ns::kind` 候选），**不自动合并**（N5）。
4. **裸名解析顺序**：① 项目 `alias`（`订单` → `order-team::order`）→ ② 全限定名 `ns::kind` → ③ 全项目唯一声明；仍歧义 → 报错并给候选。
5. **引用解析**：`doc.profile` / `view.profile` → `use.element` 命中的 namespace；未命中 → 回退内置 `getProfile()`；均无 → 现状 `profile/unknown`。
6. v0 不做：namespace 合并编辑、图级多归属、跨命名空间 extends 图（loader 先校验 `extends` 格式与环，留 v1 解析）。

## 5. 版本语义最小集

| 项 | v0 规则 |
|---|---|
| 引用 | `name@major`，pattern 同 `schema/kernel.schema.json` 的 `profileRef`（`^[a-z][a-z0-9-]*@[0-9]+$`） |
| major | 破坏性变更边界；项目内同一 name 只允许一个 major 生效 |
| minor/patch | 包 SemVer 记录在 namespace.yaml 可选 `version:`（校验格式），**不参与解析**；`covenant.lock`（来源+revision+sha256）留 v1（P0-B） |
| 内容完整性 | namespace 文件 SHA-256 由 lock/vendor 记录（v1）；v0 由 `ns pack` 输出（未实现） |

## 6. 未决（后续批次，不在本批实现）

- P0-A：`format-spec-v0.md` 中 `profile` 术语与"元素命名空间引用"的措辞同步（格式不变）。
- P0-B：lock 协议与双来源优先级细节；P1：graph NS 是否与 element NS 同文件承载（当前拆两类文件）。
- P1：`version:` 与 `name@major` 的一致性校验（loader 已校验各自格式，未做交叉）。
