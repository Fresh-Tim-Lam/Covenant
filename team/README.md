# team/ — Agent 团队编制与写域

> 与 `docs/conventions/module-ownership.md` 同步维护；机器可读版本见 `owns.yaml`。
> 共享文件（`arch/index.yaml`、根 `package.json`、全局 `docs/`、`covenant.yaml`）**只有 Lead 可写**。

## 成员

| 成员 | 组 | 域 | 包（写域） | 工作区 |
|---|---|---|---|---|
| lead | — | — | 共享文件、发布、验收 | 全仓 |
| core-owner | core-semantics | core | core（含 core/src/graph L2 数据集）, profile, validate | 上述 3 包 |
| diagram-owner | visualization | viewer | layout, render, **board-engine**（L1 核心交互引擎，2026-12-13 移植架构 v1 新增） | 上述 3 包；`render/src/graph-static` 子路径 |
| **viewer-owner** | frontend | viewer | **web**（2026-12-14 补：前端应用壳/查看器交互） | `packages/web` |
| arch-owner | architecture | architecture | 无（架构文档） | `arch/`、`examples/covenant-self.cvn.yaml`、`docs/design/`、`namespaces/`（声明层内容） |
| tools-owner | authoring | authoring | patch, diff, indexer, ai, adr, editor, **command**（L3 命令与写回，2026-12-13 新增） | 上述 7 包 |
| iface-owner | interfaces | interface | cli, mcp | 上述 2 包 |
| arch-guard | governance | architecture | 无（只读） | `docs/audits/` |
| interaction-owner | interaction | interaction | 无（只读） | `docs/audits/` |
| **scenario-tester** | verification | interaction | 无（验收只读代码） | `board-reference/evidence/review/`、`board-reference/scenarios/` |
| **connector-designer** | interaction-design | interaction | 无（设计文档） | `docs/design/` |
| **engineering-expert** | process-engineering | interaction | 无（流程文档） | `docs/guides/` |
| **element-editor** | legacy-viewer | viewer | 无（旧 viewer 冻结维护） | `packages/render/src/viewer/`（P4 删除） |
| **aoci-scribe** | aoci | governance | 无（认知资产） | `aoci.txt`、`.aoci/`（不 commit） |
| todo-scribe | planning | planning | 无（只读代码） | `todo/` |

## 规则

1. 一个包同一时间只有一个 owner；跨域修改走 Lead 转派。
2. Owner 完成工作后回报：文件/行数、API 变化、测试结果、索引待更新清单。
3. 拆分只改组织、不改行为（黄金 SVG / HTML 输出不变）。
4. `arch/index.yaml` 由 Lead 在合并后统一 `pnpm index --write`。
