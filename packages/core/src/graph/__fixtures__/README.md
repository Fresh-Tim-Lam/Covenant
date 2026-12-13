# __fixtures__ — 迁移 PoC 输入（真实 v0.1 文档副本）

| 文件 | 来源 | 覆盖点 |
|---|---|---|
| `multi-view.v01.cvn.yaml` | `examples/multi-view.cvn.yaml` | 2 视图 + include/exclude + 顶部注释（无 pins） |
| `order-dfd.v01.cvn.yaml` | `examples/order-dfd.cvn.yaml` | frame、annotations（frame 目标）、注释、constraints |
| `topology-junction.v01.cvn.yaml` | `examples/topology-junction.cvn.yaml` | 单视图 `layout.pins`（坐标应原样迁移） |
| `atom-swimlane.v01.cvn.yaml` | `examples/atom-swimlane.cvn.yaml` | 泳道 frame（axis/order） |

用途：`github/migrate.test.ts` 读取并断言「可解析 → 可迁移 → 可回写 → 报告完整」。
