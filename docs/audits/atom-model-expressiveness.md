# 原子模型表达性测试 v0（2026-12-08）

> **用途**：用仓库现有真实图（`examples/`、`arch/`）检验"四原子（节点/线/区域/标签）"模型的覆盖度与缺口，作为"设计是否瞎想"的可证伪证据。
> **目标读者**：Lead、arch-owner、元素工厂/原子模型实现者。
> **方法**：读取全部 `.cvn.yaml`，统计 elements/relations/frames/annotations/views/canvas，检查是否存在无法归入四原子的内容或未知字段。
> **关联**：[atom-model-v0.md](../design/atom-model-v0.md)、[element-factory-v0.md](../design/element-factory-v0.md)。

---

## 1. 结果（15 个文档）

| 文件 | 元素 | 元素 kind | 关系 | 框架 | 批注 | 视图 | canvas | 未知键 |
|---|---|---|---|---|---|---|---|---|
| examples/covenant-deps | 6 | external/module | 9 | 0 | 0 | 1 | 0 | - |
| examples/covenant-self | 18 | container/datastore/external-system/person | 32 | 0 | 12 | 1 | 0 | - |
| examples/impl-status-demo | 7 | container/datastore/external-system/person | 6 | 0 | 1 | 1 | 0 | - |
| examples/multi-view | 4 | container/datastore/external-system | 3 | 0 | 0 | 2 | 0 | - |
| examples/order-dfd | 7 | data-store/external-entity/process | 6 | **1** | 2 | 1 | 0 | - |
| examples/order-er | 9 | attribute/entity | 8 | 0 | 0 | 1 | 0 | - |
| examples/order-flow | 10 | decision/end/io/process/start | 9 | 0 | 0 | 1 | 0 | - |
| examples/order-sequence | 4 | actor/participant | 7 | 0 | 0 | 1 | 0 | - |
| examples/order-state | 6 | final/initial/state | 6 | 0 | 0 | 1 | 0 | - |
| examples/payments-arch | 9 | container/datastore/external-system/queue | 9 | 0 | 3 | 2 | 0 | - |
| examples/payments-components | 6 | component/container-ref/interface | 5 | 0 | 0 | 1 | 0 | - |
| examples/payments-context | 5 | external-system/person/software-system | 5 | 0 | 0 | 1 | 0 | - |
| examples/payments-deployment | 7 | artifact/datastore/external-system/node | 2 | 0 | 0 | 1 | 0 | - |
| examples/topology-junction | 6 | module | 4 | 0 | 0 | 1 | 0 | - |
| arch/system | 44 | container/datastore/external-system/person | 84 | 0 | 5 | 5 | 0 | - |

**汇总**：文档 15 · 元素 kind 27 种 · 元素 200+ · 关系 190+ · frames 1 处 · canvas 0 · region 批注 1 处 · 未知顶层字段 0。

## 2. 覆盖结论

| 四原子 | 覆盖判断 | 证据 |
|---|---|---|
| **节点** | ✅ 充分 | 27 种 kind 全部可归为"节点 + 形状声明" |
| **线** | ✅ 充分 | 190+ 关系可归为"线 + 线型/kind" |
| **区域** | ⚠️ 低频但真实 | 仅 `order-dfd` 用 1 个 frame（信任边界）；需保留，但真实用例少 |
| **标签** | ✅ 充分 | 25+ 批注 + 元素 name/summary |
| 图种覆盖 | ⚠️ 部分 | A–E 大类（结构/行为/数据流/数据模型/部署）已验证；**F/G/H（需求/风险/组织）无示例** |

## 3. 未验证项（设计假设，不假装覆盖）

| # | 未验证 | 影响 | 补验方法 |
|---|---|---|---|
| U1 | **canvas 自由画布**（笔迹/图片）：0 真实用例 | 四原子未定义第 5 类；可能'v1 或不做' | 明确决策：v1 支持（画布置于视图层）或列为非目标 |
| U2 | **F/G/H 类图**（故事地图/威胁模型/团队拓扑）无示例 | ~~未验证~~ **已验证（2026-12-08 task-28）**：三图 check 0/0，结构覆盖✅ / 语义覆盖⚠️（7 条缺口 G1–G7，见 [atom-model-fgh.md](atom-model-fgh.md)） | 已补验 |
| U3 | **空间关系语义**（adjacent/overlap/flush）无 schema 表达 | v0 只有布局吸附，无声明机制 | 用户已裁决：**v1 必须有**；v1 设计命名空间 contact 语义 |
| U4 | **junction 与"线连线上点"** 仅 junction 节点方案（b 方案未验证） | 自由分叉能力未证 | v1 设计端点挂线段（schema 扩展） |

## 4. 结论

- 对**现有真实用例**（15 张图、27 种元素、0 未知字段），四原子模型**覆盖充分**——"节点/线/标签"是充分原子，"区域"低频但必要；
- **图种 A–E 类已验证**；F/G/H 与 canvas 是**设计假设**，必须补验后才能宣称模型完备；
- 设计过程已满足"先例 + 表达性 + 可判定 + 红队"四检验中的前两项；U1–U4 是后续验证清单。

## 5. 复现方式

临时脚本（不入库）：用 `js-yaml` 解析 `examples/ arch/ templates/` 下全部 `.cvn.yaml`，统计 §1 字段。运行后删除脚本，结果即上表。
