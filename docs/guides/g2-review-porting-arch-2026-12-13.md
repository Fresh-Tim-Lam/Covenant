# G2 定点复审记录：porting-architecture-v1 + graph-v0.2-spec（2026-12-13）

> **状态**：G2 复审记录（engineering-expert；只写 docs/guides，未改设计/源码；设计稿未提交）。
> **对象**：`docs/design/porting-architecture-v1.md`（281 行，sha `ff08b5ce…a2b`）、`docs/design/graph-v0.2-spec.md`（299 行，sha `96631df7…0d1`）。
> **方法**：全文通读 + 对照仓现状（packages=14；examples+arch=21 份 `.cvn.yaml`/27 个 views；golden SVG=15；依赖仅 `js-yaml`、无 `yaml`；CLI 非测试写点 18 处/6 文件；connector spec v0.4；porting-plan-v1 Q1–Q13 已拍板）。

## 1. 结论：**需修订（R1–R9）**，修订后按 R 单复核再批准

方向与分层总体成立：5 层、L1 14+4 模块映射、I1–I5 机器检查形式、graph 四原子/迁移映射/验收判据均达标。但仍有 9 项必改：3 项层级/协议矛盾、2 项与仓现状不符、2 项门禁不可执行、1 项阶段范围矛盾、1 项 spec 内部不一致。修订提交 diff 后我逐项复核并报 Lead，**批准前不开 P0 代码任务**。

## 2. 通过项（不阻塞）

- 5 层方向落实：L1 `board-engine` 14 个引擎模块 + 4 个产品模块归 L4 的 18 模块映射完整；L2 `core/graph` 纯数据目标；L3 `packages/command` 统一命令/写回；L4 web/CLI/MCP；L5 契约层"设计精神"保留清单具体。
- I1–I5 均给出机器检查形式（check:layers/import 扫描/写盘 grep/故障注入/git diff 冻结），符合 M1 抽查机制。
- Q5 自动写回（400ms/锁/rev CAS/原子写/备份 20/审计/冲突稿）、Q8 A/B、Q9 P4 删旧、Q12 审批口径已落文；graph spec §4.2 迁移映射表与 §8 验收 G1–G6 可执行。

## 3. 必改项（R1–R9）

| # | 问题与依据 | 必改内容 | owner |
|---|---|---|---|
| R1 | **adapter 层级矛盾**：§1 依赖表禁 L2 import engine，但 §3 把 `GraphDoc↔BoardScene` adapter 放 L2；§10-① BoardScene 是否用 graph 类型别名未决 | BoardScene 定为 L1 独立 nominal 类型（禁 alias）；adapter 移到 L3 `packages/command/src/adapter`（L3 可 import L1 类型+L2），L2 保持纯数据；补依赖白名单 + contract fixtures，写入 I1/I2 检查 | arch-owner |
| R2 | **L3 事务顺序矛盾**：管线 rename→backup→audit，但 I4 要求"四者同事务"；rename 成功后 backup/audit 失败无法回滚 | 定义顺序与失败语义：backup 先于 rename（旧档副本）→tmp/fsync→rename→audit（失败进重试队列且状态可见）；补故障注入矩阵（rename/backup/audit/断电）；禁止"写成功但审计失败"静默 | arch-owner |
| R3 | **transport 不自洽**：§4 称 fsa.ts 薄适配、原子写/备份/审计仍由 L3 实现——浏览器 FSA 无法 fsync/原子 rename/保证备份；且"单文件零外部请求"与自动写回关系未写清 | 默认 transport=**sidecar only**（P0–P2 自动写回）；FSA 仅导出/最佳努力并显式降级提示；`file://` 导出 patch；文档写明"查看/导出态单文件零外部请求；编辑态需本地 sidecar" | arch-owner |
| R4 | **I3 范围不可执行**：仓内 CLI 非测试写点 18 处/6 文件（edit-flow 写文档；build/bundle/ai-command 写产物），"唯一写盘口"第一天即红或被绕过 | I3 限定"**文档写入**（`.cvn.yaml`）唯一走 L3"；产物/导出写点列白名单；edit-flow 迁移 L3 或登记例外（Lead 签名）；grep 基线文件入库 | arch-owner |
| R5 | **YAML 依赖与仓不符**：仓内用 `js-yaml`（core/editor/indexer/adr 声明，无 CST），设计假设的 `yaml` Document/CST 是**新增依赖**，未写依赖审批 | 二选一落文：①允许 core/graph 新增 `yaml@2.x`（pin、License ISC、ESM/CJS 验证、Lead 批准）；②接受注释丢失并入迁移报告，验收 G6 相应改写。不得悬空 | arch-owner + Lead |
| R6 | **I5 与 P2 冲突**：I5 冻结 `render/src/index.ts`，P2 又要在 `packages/render` 新增 `renderGraphStatic()`；golden 口径"15 SVG vs 27 视图"未对齐 | 新静态渲染放 `packages/render/src/graph-static/` 独立入口（不改 index.ts，CLI/L4 直接子路径 import）；I5 冻结清单写死；golden 基线=15 SVG/27 视图清单+Q12 审批记录 | arch-owner |
| R7 | **P1/P3 范围矛盾**：P1 写"engine 14 模块"，但 complex 4（table/payload/mindmap/sequence）按 Q3 在 P3 才设计/实现 | P1=10 基础模块 + complex 4 接口/骨架（行为 stub）；P3 实现 complex 行为；阶段验收同步调整 | arch-owner |
| R8 | **新包 owner/写域未定义**：`packages/board-engine`、`packages/command`、`core/src/graph` 未入 owns.yaml/team README，违反 L1 写域隔离 | Lead 更新 owns.yaml/README 分配 owner 与写域；P0 任务按文件夹派发（board-engine→diagram-owner、core/graph→core-owner、command→tools-owner/iface-owner） | Lead |
| R9 | **graph spec 内部不一致/迁移风险**：§2.1 `kind` 示例含 `table` 但 table 属 container preset；多视图 pins→单一 `at` 合并会丢失逐视图布局差异 | 明确 kind(语义) vs preset(结构) 规则并修正示例/校验；迁移必须逐视图计算布局、差异进 geometryOverrides，报告列 conflicts，验收加多视图 fixture | arch-owner |

## 4. G2 对 graph spec §9 的裁决建议（可默认，不阻塞 P0）

| # | 待裁决 | 建议 |
|---|---|---|
| 1 | table 行列 1-based | 采纳 1-based（对齐 board-v1/引擎），cells 与 `node.slot` 同 |
| 2 | 自由端点保留/级别 | 保留；L2 给 warning（`graph/free-endpoint`），不阻断画板 |
| 3 | geometryOverrides 仅迁移期 | 采纳；新文档写入 warning，P4 后 error |
| 4 | 旧 ID remap 范围 | 采纳：旧 id 只进迁移报告，不保留别名 |
| 5 | YAML 依赖 | 按 R5 二选一，由 Lead 批准 |
| 6 | graph 嵌套层扁平化 | 采纳**保留 `graph:` 嵌套**（四原子分组清晰，schema 可校验） |

## 5. 复核方式

arch-owner 按 R1–R9 修订两份设计（R8 由 Lead 并行）→ 提交 diff + 修订说明 → 我按 R 单逐项复核（不扩大范围）→ 报 Lead 批准/仍需修订；批准后 Lead 再开 P0 代码任务。

## 6. 复审证据

- 设计稿：arch 281 行/`ff08b5ce…a2b`；graph spec 299 行/`96631df7…0d1`（工作区未提交）。
- 仓事实：packages=14；examples+arch=21 份 `.cvn.yaml`/27 个 views id；golden SVG=15；`yaml` 未声明（仅 js-yaml）；CLI 非测试写点 18 处（ai-command/bridge/build/bundle/edit-flow/index）；connector spec v0.4；porting-plan-v1 Q1–Q13。
