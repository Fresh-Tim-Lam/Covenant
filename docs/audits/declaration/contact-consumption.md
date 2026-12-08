# contact 语义消费 v0（alignment + 校验）

> 状态：草案（2026-12-08，task-40）· 用户已授权自动推进
> 依据：docs/design/atom-model-v0.md §7（空间关系语义）/§10（C1–C3）；docs/audits/declaration/schema-change-draft.md §0（批次 B）；docs/audits/declaration/namespace-identity.md §4；packages/validate/src/alignment.ts；packages/profile/src/namespace-merge.ts
> 范围：**v0 = 契约 + 校验 + 状态映射**；不做自动吸附/几何求解（atom-model §7/§10 用户裁决）。

## 1. contact 关系如何参与 alignment（`covenant/alignment/v1` 不变）

- 判定对象：`relation.representation === "contact"`（schema A 批）；空间关系类型 = `relation.kind`（机制闭集 `adjacent` / `overlap` / `flush`）；语义文本来自 namespace `contact` 段（loader，task-38）。
- 输入：`computeAlignment(docs, { contactSemantics })`；`contactSemantics` 由 `profile.contactSemantics(namespace)` 读取。**不传/缺省 = 无语义声明**。
- 状态优先级（高 → 低）：

| # | 条件 | alignment | reasons（新增标记） |
|---|---|---|---|
| 1 | 该关系有 open `conflict`/`defect`/`decision` 批注 | `drifted` | `open annotation <id>`（全局规则，不变） |
| 2 | namespace 未声明该 kind 的 contact 语义（含 kind 不在闭集） | `unknown` | `contact semantics missing: <kind>` |
| 3 | 显式 `impl_status` = planned / not_connected / unknown | 对应状态 | `impl_status=...` |
| 4 | 有 `evidence[]`（relation 现状口径；code link 计入留后续统一） | `aligned` | `contact-declared: <语义文本>` |
| 5 | 无实现证据（partial/implemented 但未写证据） | `planned` | `contact relation without evidence (v0: planned)` |

- **与 line 关系的差异**：line 关系无证据 → `unknown`（缺实现证据，现状不变）；contact 关系无证据 → `planned`（contact 本身是设计声明，v0 不要求实现证据）。
- **契约不变**：不新增 `AlignmentState` 枚举值/`AlignmentItem` 字段；`contact-declared` 以 `reasons` 字符串输出，`counts` 仍用现有 5 键（`covenant/alignment/v1` 兼容，CLI/viewer 无回归）。
- line 关系：完全走原 `classify` 分支（回归由测试守护）。

## 2. namespace `contact` 段的消费方

| 消费方 | v0 行为 |
|---|---|
| **alignment**（本批） | 状态映射见 §1；reason `contact-declared: <text>` 供 viewer/agent 读取 |
| **validation 新规则**（本批） | `checkContactSemantics(doc, file, semantics)`：每个 contact 关系 kind 无声明 → warning `contact/semantic-missing`；**纯函数**，项目级接线（covenant.yaml `use:` → loader → contactSemantics）由 CLI 下一批接入 |
| **profile 只读辅助**（本批） | `contactSemantics(namespace)`：接受 `NamespaceDef` / `MergedNamespace` → `Record<kind, 语义文本>`；无声明返回 `{}` |
| **Chorus bridge**（下一批） | acceptance 附加 `contact: <semantic>`；本批只预留接口，不改 bridge |
| viewer / render（后续批次） | contact 不画线 → 边界标记/接触高亮；本批不动 render/viewer |

## 3. v0 不做（明确边界）

1. **自动吸附 / 贴边布局 / 几何求解**：layout 无约束求解器、frames 无显式 bounds（atom-model §7；interaction feasibility §2/§5）。
2. **区域↔区域 contact**：relation 端点仅校验元素；frames 不是元素且无显式几何（C1–C3 另案）。
3. **contact 的渲染投影**（不画线/边界标记）：render/viewer 批次实现。
4. **contact 语义进入 Chorus bridge 记录**：下一批。
5. 不为空间关系新增 schema 字段：类型由 `relation.kind` 闭集表达；语义由 namespace 声明。

## 4. 错误/警告码清单

| code | 级别 | 触发条件 | 来源 |
|---|---|---|---|
| `contact/semantic-missing` | **warning** | relation.representation=contact，且传入的 contact 语义中没有该 relation.kind | **本批新增**（checkContactSemantics） |
| `relation/contact-endpoint` | error | contact 端点非元素 / 含 `e.x:port` | A 批已有（packages/validate/src/atoms.ts） |
| `relation/contact-routing` | warning | contact 关系带 routing/waypoints | A 批已有 |

## 5. 可判定性 / 测试

- 正反例：contact+evidence+语义 → aligned（reason 含 contact-declared）；contact 无语义 → unknown；contact 无 evidence → planned；open conflict → drifted；line 关系不回归；checkContactSemantics 有/无语义、非 contact 忽略。
- `contactSemantics`：NamespaceDef / MergedNamespace / 缺失输入 → map / 空对象。
- 测试落点：`packages/validate/src/alignment.test.ts`、`packages/profile/src/namespace.test.ts`。
