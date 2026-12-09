# 迁移与兼容矩阵（P2-4）v0

> **状态**：文档（2026-12-09）。依据 [declaration-schema-draft.md](../audits/declaration/declaration-schema-draft.md) §4、[namespace-identity.md](../audits/declaration/namespace-identity.md)、[namespace-model-v0.md](namespace-model-v0.md)。
> **目的**：把"11 个内置 profile ↔ namespace 声明"的映射与迁移步骤正式化，**旧文档零改动**。

## 1. 兼容原则（v0）

| 原则 | 内容 |
|---|---|
| **向后兼容** | `.cvn.yaml` 的 `profile: c4-container@1` 继续有效；内部按 profileRef 查到内置剖面（现状）；**不要求**迁移到 `use.element` |
| **namespace 可选** | 项目 `covenant.yaml` 有 `use:` 才加载 `conventions/*.namespace.yaml`；无 use → 行为与现状一致（字节级） |
| **命名空间复用 profileRef 形状** | `namespace: name@major` 与 `profile: name@major` 同形；loader 解析口径一致 |
| **mixed@1 不迁移** | 混合剖面是合成，不成为声明包；用项目级 `use.element: [...]` 组合多个命名空间替代 |
| **语义不变** | profile 的 elements/relations/requiredProps/propEnums/rules 与 namespace 六段一一对应（elements/relations/requiredProps+propEnums；rules 闭集映射 v1） |

## 2. 11 个内置 profile → namespace 映射

| profile | 建议 namespace 文件 | 迁移要点 |
|---|---|---|
| `c4-context@1` | `conventions/c4-context.namespace.yaml` | software-system 唯一 + 无 tech 规则随 rules 闭集迁移 |
| `c4-container@1` | `conventions/c4-container.namespace.yaml` | container/software-system 关系矩阵 |
| `c4-component@1` | `conventions/c4-component.namespace.yaml` | component/container；depends-on 环检测（cycle.ts 逻辑留代码） |
| `dfd@1` | `conventions/dfd.namespace.yaml` | process→process 直连 v0 放行（规则留代码） |
| `er@1` | `conventions/er.namespace.yaml` | attribute.parent 必须指向 entity 等 3 规则 |
| `flowchart@1` | `conventions/flowchart.namespace.yaml` | start 唯一 / end 无出边 / decision 两分支 |
| `sequence@1` | `conventions/sequence.namespace.yaml` | 消息顺序取 relations 数组序；sync 配对 return |
| `state@1` | `conventions/state.namespace.yaml` | (from,trigger,guard) 唯一目标；final 无出边 |
| `deployment@1` | `conventions/deployment.namespace.yaml` | artifact/datastore 落 node；跨环境 warning |
| `graph@1` | `conventions/graph.namespace.yaml` | imports 环检测；x-allow-cycles 豁免 |
| `mixed@1` | **不迁移** | 项目级 `use.element: [a@1, b@1]` 组合 |

## 3. 迁移步骤（项目级，4 步）

1. **导出**：`@covenant/profile` 的 ProfileDef → namespace 六段（提供一次性脚本/手工，由项目自行执行；内置 profile 保持不动）；
2. **加载**：项目 `covenant.yaml` 加 `use.element: [<name>@<major>]`（可含 `alias:`），`conventions/` 放声明文件；
3. **校验**：`covenant ns list` / `covenant ns describe <name>@major` 检查；`covenant check` 输出 `ns/*` findings；
4. **切换**：新文档不再写 `profile:`（或保留兼容），改用 `use` 派生的命名空间；旧文档零改动。

## 4. 版本与冲突（v0 最小）

| 场景 | 行为 |
|---|---|
| 同一 `name` 多个 `major` 被引用 | `ns/major-conflict` error |
| use 引用不存在 | `ns/use-missing` error |
| use 引用 major 与声明不匹配 | `ns/use-version` error |
| 两个命名空间同名 kind | 不自动合并（N5）；`ns/kind-conflict`，用 `ns::kind` 全限定或 alias 消歧 |
| `profile:` 与 `use` 同时存在 | v0 以 `use` 为准（`profile:` 仅兼容旧文档）；不一致 → `ns/use-conflict` warning |
| 升级 namespace major | 破坏性；v0 无自动迁移，靠 `ns describe` 对比 + 手工改（breaking 检测留 P2-2） |

## 5. 边界（v0 不做）

- `covenant diff` 检测 namespace 升级 breaking（P2-2，未做）；
- namespace 面板/许可展示（P2-3，未做）；
- 内置 11 profile 一次性全部转 namespace 文件（**不做**——保留 profile 兼容，迁移是项目可选）；
- 自动重写旧文档 `profile:`（不做——零改动原则）。
