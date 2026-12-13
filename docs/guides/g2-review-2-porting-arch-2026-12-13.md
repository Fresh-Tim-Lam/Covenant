# G2 复核记录（R 修订版）：R1–R9 逐项结论（2026-12-13）

> **状态**：G2 复核记录（engineering-expert；只写 docs/guides；设计稿未提交）。前次记录：[g2-review-porting-arch-2026-12-13.md](g2-review-porting-arch-2026-12-13.md)（R1–R9 提出）。
> **对象（21:45 修订版）**：`porting-architecture-v1.md` 300 行，sha `1c3092f2…440`；`graph-v0.2-spec.md` 300 行，sha `647bb098…f92`。
> **方法**：按 R 单逐项读 diff 对应段落 + 复核仓事实（owns.yaml/README 已更新；`packages/render/src/__golden__` 15 SVG 存在；`yaml` 仍未声明）。

## 1. 结论：**批准（R1–R9 全部落实）**，附 5 条 P0 前置条件（不阻塞设计批准）

重点 R1/R2/R3/R5/R9 均按复核意见修订，无残留必改项。建议 Lead 将两份设计呈甲方确认；P0 代码任务可开，但须同时满足 §3 的 C1–C5（多为 P0 首件，非设计缺陷）。

## 2. 逐项复核

| R | 复核点 | 结论 |
|---|---|---|
| R1 | BoardScene 为 L1 独立 nominal、禁 alias；adapter 移 L3 `packages/command/src/adapter/`；依赖表 L2 禁 engine、L3 允许 L1 类型/场景；I1/I2 白名单含 adapter | ✅ 已落实（arch L10/L143/L147/L157/L236-237） |
| R2 | 顺序 backup→tmp/fsync→rename（提交点）→audit；audit 失败不回滚、重试队列+可见+启动补写；故障注入矩阵（backup/tmp/rename/audit/断电）；**禁静默** | ✅ 已落实（L178/L182-189）；设计层面充分，落地证据留 P2 故障注入验收（C3） |
| R3 | 默认 sidecar only（P0–P2）；FSA 仅导出/最佳努力；file:// 导出 patch；明示查看/导出零外部请求、编辑需 sidecar | ✅ 已落实（L161/L200/L209）；甲方点检需明示编辑态需启动 sidecar（C4） |
| R4 | I3 限定 `.cvn.yaml` 文档写入唯一走 L3；产物写点白名单；edit-flow 过渡例外 Lead 签名、P2 迁 L3；18 处/6 文件基线入库 | ✅ 设计落实（L238/L242）；**基线 JSON 与检查脚本未入库**（C2） |
| R5 | 决定① `yaml@2.x` Document/CST（pin/ISC/ESM-CJS 验证，Lead 批准为 P2 前置）；未批降级②（js-yaml+注释丢失入报告，G6 改验报告） | ✅ 已落文（arch L145/L291；graph spec G6/§9-3）；依赖批准见 §4-② |
| R6 | 新渲染 `packages/render/src/graph-static/` 独立入口、不改 index.ts；I5 冻结清单写死含 `__golden__/**`；golden 口径 15 SVG/27 视图 + Q12 审批 | ✅ 已落实（L218/L240/L268）；路径核实存在 |
| R7 | P1=10 基础模块 + complex 4 骨架 stub；P3 complex 行为（sequence 冻结回归） | ✅ 已落实（L280/L282） |
| R8 | owns.yaml/README 登记 board-engine→diagram-owner、command→tools-owner、core/src/graph→core-owner | ✅ 已核实（owns.yaml L6-8/L23/L27；README L11/L12/L14） |
| R9 | node `kind` 为语义词表、结构 kind 必须 containers+preset；新增 `graph/preset-carrier`；多视图迁移逐视图布局+geometryOverrides+conflicts+fixture；§9 六项按建议默认落文 | ✅ 已落实（graph L56/L207/L222/L231/L291/L297-300） |

## 3. P0 前置条件（C1–C5，建议写进 P0 任务验收）

- **C1（R5）**：`yaml@2` 依赖须在 P2 前由 Lead 正式批准；未批期间 P0/P1 不得引入，注释保留可延后接入（先按 js-yaml 跑通，G6 按①/②二选一验收）。
- **C2（R4）**：P0 首个代码任务前补齐 `docs/guides/i3-write-baseline.json` + 写盘扫描脚本（含反例 fixture），否则 I3 无法进 CI，等于第 1 天红线。
- **C3（R2）**：P0 写回原型必须跑故障注入矩阵最小集（backup 失败/tmp 失败/rename 失败/audit 失败/中断恢复），输出证据；P2 全矩阵。
- **C4（R3）**：P0 demo 与甲方点检须明示"单文件 HTML=查看/导出态（零外部请求），编辑/自动写回需本地 sidecar"；UI 首次进入编辑态给一次性提示。
- **C5（R9）**：P2 迁移验收必须选至少 2 个真实多视图文档做 fixture（当前 21 文件/27 视图中含多视图），断言逐视图布局与 conflicts 报告。

## 4. 三项工程意见（供 Lead 决策）

1. **Q9 旧文件只读截止点**：建议 **P2 迁移工具验收通过（G3/G4）当周即冻结 v0.1 写入**——P2 前允许写 v0.1；此后所有写入自动升 v0.2，CLI patch gate 对 v0.1 目标返回 `E_FORMAT_FROZEN`（附迁移命令提示），紧急修改旧文档须先 migrate；P3–P4 仅只读 v0.1，P4 删除读取。理由：写入越晚冻结，迁移债越长；早于 P2 冻结会让现有 CLI/MCP 断流。
2. **yaml@2 依赖是否批准**：**建议批准（带条件）**。`yaml@2.x`（eemeli/yaml）License ISC、零运行时依赖（P2 前置验证 lockfile/ESM+CJS）；仅允许 `@covenant/core/graph` Node 侧 parse/serialize（build/CLI/migrate/sidecar）使用，**不得进浏览器 bundle**（web 走 viewer-data/v2；用 esbuild metafile 断言 web bundle 不含 `yaml`）；pin 精确版本；验证失败则走降级②。
3. **patch 兼容层旧 op 读至 P4 是否合理**：合理，但加三条约束——①兼容层**只读不写 v0.1**（与 Q9 冻结点一致，冻结后拒绝写 v0.1 目标）；②旧 op→v0.2 路径映射走白名单，未映射 fail-closed 返回 `E_PATCH_UNMAPPED`；③补翻译测试矩阵（覆盖 M3a 四类编辑与 relations/frames/labels op），P4 与旧格式读取同批删除。

## 5. 复核证据

- 设计稿 sha/lines 见文首；owns.yaml/README 新包登记已核实；`packages/render/src/__golden__/**`（15 SVG）存在；`yaml` 依赖仍未声明（R5 待 Lead 批准）；`docs/guides/i3-write-baseline.json` 尚不存在（C2）。
