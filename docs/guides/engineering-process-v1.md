# 开发过程规范与质量门 v1（engineering-process-v1）

> **状态**：生效中，2026-12-11（task-144，专职软件工程专家产出）。
> **定位**：`AGENTS.md` 定义「不变量 / 派发契约 / 验收阶梯」；本文定义「过程怎么走、每步交什么、门禁怎么判、Lead 怎么当场检查」。
> **权威顺序**：`AGENT.md` > `AGENTS.md` > `docs/design/**` > 本文 > `docs/audits/interaction/scenario-testing-standard.md`（v0）。冲突见 §7。
> **硬要求**：每条规则有编号（EP-xx / R-xx）与检查方式（命令或检查点）；本文不写「酌情 / 尽量 / 注意」。
> **当前实测基线（2026-12-11，Lead 每次验收前重测，不信任本行）**：`pnpm test` **767 passed / 66 files**（实测）；`board-reference` **86/86 场景**（12-11 复验报告）；`dist/covenant.html` **26 docs**（AGENTS §4 记录，构建后核对）；`pnpm agent:audit` 有 FAIL（见 §6 P0-1）。

## 0. 先选产品线，再选门禁

| 线 | 范围 | 主门禁 | 试金石 |
|---|---|---|---|
| **A Covenant 产品** | `packages/**` `schema/**` `arch/**` `examples/**` | `pnpm typecheck / test / verify` + 黄金 + L5.5 剧本 | 767 tests 全绿、golden 零 diff、`dist` 可构建 |
| **B board-reference 参照实现** | `board-reference/**`（零依赖纯 JS） | `node --check` 全部 `.js` + `build-single.mjs` + 真实浏览器剧本 | **86/86**、`pageErrors=0`、无 `-failure.png` |
| **C 规范/文档** | `docs/design/**` `docs/audits/**` `docs/guides/**` | 人工评审（Lead + 设计/审计 owner），无代码门禁 | 状态行、验收场景 V*、待裁决 Q 三件齐全 |

- **EP-0.1** 任务描述首行必须声明产品线（A/B/C）与门禁级别。检查：`team_task_get(task)` 看描述首行。
- **EP-0.2** 同一任务默认禁止 A+B 混改；确需混改必须拆两个任务并 `blocked_by` 串行。检查：任务 `write_scopes` 是否同时含 `packages/` 与 `board-reference/`。

## 1. 任务生命周期（8 阶段，按序不可跳）

| # | 阶段 | 责任 | 输入 | 输出（落盘证据） | 退出条件（可判定） |
|---|---|---|---|---|---|
| G0 | 需求澄清 | Lead（todo-scribe 记录） | 用户原话（逐字） | `todo/requests.md` 追加；未决问题 Q 进 `todo/open-questions.md` | 原话已录入；名词/交互/范围/验收四项不清 → 已提 Q 且写明默认假设 |
| G1 | 设计规范 | 设计 owner（如 connector-designer） | G0 + 读现状代码 | `docs/design/<name>-v0.md`（§2.2 模板） | 状态机/判定规则/验收清单/待裁决 Q 四节齐全，Lead 通过 |
| G2 | 技术评审 | Lead（+设计 owner） | G1 + 实现 owner 的「实现方案」 | 任务描述内 `## 实现方案` 节（≤30 行）+ Lead「方案批准」回复 | 方案含：接口/状态映射/写入点/测试点/不做项/回退 |
| G3 | 实现 | 实现 owner（单写域） | G1+G2+任务模板 | 代码 + 单测/剧本 | 未越写域；新文件 ≤300 行 / 测试 ≤400 行 |
| G4 | 自检 | 实现 owner | G3 | 门禁输出原文 + 证据路径 | 按 §3.1 对应级别全过；禁止「我认为绿」 |
| G5 | 独立复验 | 复验 owner（≠实现者） | G4 证据 + 设计文档 V* | `independent-review.md`（A 线）或 `board-reference/evidence/review/`（B 线） | 结论 ∈ PASS / FAIL / 未判定；FAIL 带复现步骤+证据 |
| G6 | Lead 验收 | Lead | 全部证据 | `team/dispatch-log.jsonl` 的 `lead-verdict` 行 | Lead 亲跑门禁并贴输出；`verdict ∈ pass/fail/partial` |
| G7 | 提交 | Lead | G6 | git commit（含 `Decision:`/`Why:` 视情况） | 提交信息关联 task id；无未追责 FAIL |

- **EP-1.1** 允许合并阶段：C 线纯文档、A 线纯内部重构（行为不变，golden 零 diff + 测试数不变）可省 G1/G2，但必须在任务描述写明理由。检查：`git diff` 是否触及行为；golden 是否零 diff。
- **EP-1.2** G5/G6 不可省：`evidence` 中无独立复验报告 = 未交付。检查：`team_task_list` 看 evidence 路径列表。
- **EP-1.3** 任何阶段产物必须落盘，不接受「对话里说过」。检查：evidence 路径能打开且非空。

## 2. 需求澄清与设计纪律

### 2.1 哪些改动必须先有设计文档（G1）

| 触发条件 | 判定 | 本仓实例 |
|---|---|---|
| 交互/状态机（多状态、入口、退出、右键/键盘分流） | 必须先设计 | 连线 S0–S3（connector-interaction-spec-v0） |
| 判定规则（吸附/命中/阈值/优先级/并列/防抖） | 必须先设计 | 锚点嵌套/重叠判定（同一需求被用户连续否定两次） |
| 格式契约 / schema 字段 / 枚举 / 兼容性 | 必须先设计 | `annotation.segment`、namespace 六段 |
| 跨包契约（render↔viewer↔patch↔CLI / 投影字段） | 必须先设计 | `projections` 注入、bridge 身份 |
| 用户可感知的视觉规则（色/线型/图例/引导线） | 必须先设计 | 小窗调色板/引导线锚点 |
| 用户原话有多种读法（新名词/「以某某为准」） | 先澄清（clarification-protocol） | 飞书画板名词、双击语义 |

- **EP-2.1** 例外白名单（可无独立设计文档）：文档措辞、纯内部重构、依赖升级、测试脚本自身修复。检查：任务描述引用本条并给出「行为不变」证据。
- **EP-2.2** 设计文档模板九节（缺节 = G1 不通过）：`0 术语与常量表`、`1 状态枚举+状态×事件迁移表`、`2 判定规则（分层/优先级/并列/防抖）`、`3 数据与存盘映射（写入时机/原子性）`、`4 封装不变量 I1–In`、`5 给测试员的验收场景 V1–Vn`、`6 与现有场景冲突清单`、`7 待用户裁决 Q（含默认值）`、`8 落地映射（文件→必改点）`。范例：`docs/design/connector-interaction-spec-v0.md`。检查：目录逐节可搜。
- **EP-2.3 设计→实现交接**：任务描述必须引用设计文档路径 + 具体 §；实现 owner 完成回报必须附「R-xx → 代码位置 → 测试/场景」对照表（≥3 行）。实现中若发现规则缺口，回 G1 修订设计，禁止实现里自创规则。检查：任务描述含设计文档路径；回报含对照表。
- **EP-2.4 用户确认节点**（命中任一必须停在 G0/G6）：
  - U1 产品名词/交互范式不明 → 按 clarification-protocol 提 Q，未答只能按「默认假设」实现并在回报单列「默认值清单」；
  - U2 涉及用户逐字需求（状态机/手感/锚点）→ 设计文档必须逐字引用原话，实现不得偏离；
  - U3 交互/视觉交付 → L6 用户人验，Agent 不得替代（AGENTS §4 铁律 3）；
  - U4 版本号/发版/不可逆操作 → 人明确授权（AGENTS L4/L5）；
  - U5 Q 未裁决且默认值会改变用户可感知行为 → 先问，不得默认。
- **EP-2.5** 设计文档状态行必须写「草案 / 生效」；实现只按「生效」版本。Lead 在派发实现前提交该文档（`git status` 不应长期显示设计文档为未跟踪）。

## 3. 测试与质量门

### 3.1 门禁阶梯（按产品线选级）

| 级 | 命令 | PASS 判据 | 何时必跑 |
|---|---|---|---|
| G-A0 | `pnpm typecheck` | 0 error | 任何 `.ts` 改动 |
| G-A1 | `pnpm test` | **767 passed / 0 failed**（以实测为准） | 任何代码改动 |
| G-A2 黄金**比对** | `pnpm exec vitest run packages/render/src/golden.test.ts` | 全绿、零 diff | 改 render/layout 输出 |
| G-A3 | `pnpm index --write`（**仅 Lead**）后 `pnpm verify` | verify 全绿 | 提交前 |
| G-A4 | `pnpm build:html && pnpm build:bundle` | 构建成功、`dist/covenant.html` docs=26 | 改 render/cli/交互 |
| G-A5 剧本 | `node scripts/interaction/run.mjs scripts/interaction/<name>.json` | exit 0、`consoleErrors` 0 | 任何交互/视觉改动 |
| G-B0 | `Get-ChildItem board-reference/*.js \| %{ node --check $_.FullName }` | 全部语法通过 | 任何 B 线改动 |
| G-B1 剧本 | `node board-reference/run-scenarios.mjs --out <独立目录>` | **86/86**、`pageErrors=0`、无 `-failure.png` | 任何 B 线改动 |
| G-B2 产物 | `node board-reference/build-single.mjs` | 单文件生成成功、可 `file://` 打开 | 交付/交付物变化 |
| G5.5 复验 | 独立复验者重跑上述 B1 / A5 | 与实现者结论一致 | 进入 G5 必经 |
| G6 人验 | 用户浏览器点检（附 `l6-checklist`） | 用户回复「点检 OK」 | 交互/视觉改动 |

- **⚠ EP-3.1（高危纠偏）** `pnpm golden` **不是比对，是覆盖基线**（`scripts/update-golden.mjs` 置 `GOLDEN_UPDATE=1`）。正确顺序：先跑 G-A2 只读命令拿到 diff → 人工审阅 → Lead 明确授权 → 才执行 `pnpm golden` 覆盖 → 再跑一次 G-A2 确认全绿；禁止用 `pnpm golden` 替代黄金验收。
- **EP-3.2 改动作业必选级**：纯文档 C → 无；内部重构 → A0+A1+A3；render/layout 输出 → +A2；交互/视觉 → +A5+G6；B 线 → B0+B1+B2；schema/格式 → A0+A1+A2+A3 + schema 正反例单测；发版 → A4 + `pnpm package:kit` + `pnpm cleanroom` + 人授权。
- **EP-3.3 自报全绿必须贴原文**：`typecheck` 行、`Test Files / Tests` 两行、`verify` 的 index/adr/modules/granularity/test 结果。缺失即视为未跑。检查：Lead 看 evidence 中的输出文本或报告路径。

### 3.2 剧本规范（真实交互 + 禁止自证）

- **R-T1 真实输入**：交互步骤必须用真实事件序列（`mouse.down/move/up`、`keyboard`、`wheel`）；禁止用 `dispatchEvent` 合成事件或直接改状态代替交互步骤。
- **R-T2 禁止自证**：PASS 判据不得是「直接调用被测实现内部判定函数的返回值」（如 `BR.connectorTool.pickSnap` / `resolveAnchor` / `findTarget`）。判据必须是：①真实操作后的 DOM/UI 可见结果；②存盘/数据记录（如 `BR.data.get(id).connector.end`）。内部函数只能做诊断日志。
- **R-T3 构造与断言分离**：允许用 `eval` + `BoardReference.setBoard` 构造前置状态；但禁止在断言步注入本应交互产生的状态（例：手写 `turning_point` 再断言交点 = 只测渲染，不算场景）。
- **R-T4 三处一致对拍**：hover 高亮目标 === 点击提交记录 === 存盘记录；任一不等即 FAIL（对应 S83/C3 类缺陷）。
- **R-T5 场景字段齐全**（沿用 scenario-testing-standard §2）：演员/目标/前置/步骤/每步期望/证据/流类型/通过判据，缺一 → 结论只能「未判定」。
- **R-T6 失败剧本先行**：缺陷必须先有可复现失败场景（红），把失败 `report.json` 路径贴进缺陷单；修复后同一场景转绿。禁止先修再补测试。
- **R-T7 回归编号单调**：场景 ID 只增不删不改语义；改写既有场景必须 Lead 批准并在报告中写明（如 S22/S17 与新状态机冲突）。
- **R-T8 证据目录**：A 线 `docs/audits/interaction/<name>/report.json` + `NN-<tag>.png`；B 线实现者 `board-reference/evidence/<Sxx>/`，复验者独立目录 `board-reference/evidence/review/retake-<日期>/`；复验不得覆盖实现者证据。
- **R-T9 现行基线**：B 线 86/86 且 `pageErrors=0`。已知遗留：**S77 / S79 / S80 仍以 `pickSnap` 作判据**，须在下一轮改为真实拖拽（§6 P0-3）。
- 检查命令：`Select-String board-reference/scenarios/*.json -Pattern "pickSnap\("` → 目前命中 3 个文件（77/79/80），新增命中即回归违规。

### 3.3 独立复验规范

- **R-V1** 复验者 ≠ 实现者；复验者只写自己的 evidence 目录，禁止改实现文件或剧本。检查：`git status` 与写域。
- **R-V2** 探针不得用被测内部函数作判据（同 R-T2）：真实 `pointerdown/move/up` 后独立读取 `attached_object.id` / DOM。
- **R-V3** 同一命令独立跑两次，结论一致才 PASS；不稳定记 FAIL（命令 + 次数 + 差异）。
- **R-V4** 报告固定格式：环境（浏览器/产物 sha）/ 结论（PASS|FAIL|未判定）/ 逐项表（项|实测|结论|证据）/ 剩余提示（非阻塞）/ 复现命令。范例：`board-reference/evidence/review/independent-review.md`。
- **R-V5** 覆盖要求：设计文档 V* 全覆盖 + 上一轮 FAIL 项逐条回归 + 相邻功能不回归。
- **R-V6** 实现者自报 PASS 不算；复验 PASS 只到 G5，仍需 Lead G6 + 用户 L6。

## 4. 缺陷处理流程

| 步 | 动作 | 责任 | 产物/退出 |
|---|---|---|---|
| F0 发现 | 记录现象与用户原话 | 发现者 | 缺陷单（现象/期望/证据） |
| F1 复现 | 写一个可重复失败的场景/剧本 | 实现 owner 或复验 owner | **红色** `report.json` + 截图，路径进缺陷单 |
| F2 归类 | 填根因标签 + 「旧测试为何没抓到」 | 实现 owner | 缺陷单两行必填 |
| F3 设计修复 | 规则类（状态机/判定）先回设计文档修订 | 设计 owner | 设计文档 §/R-xx 编号 |
| F4 修复 | 最小改动，不顺手扩范围 | 实现 owner | 代码 + 单测 |
| F5 回归 | 同一失败场景转绿 + 相邻场景不回归 | 实现 owner | 绿色报告 |
| F6 复验 | 独立复验（§3.3） | 复验 owner | PASS/FAIL |
| F7 验收 | Lead 亲跑并记 `lead-verdict` | Lead | dispatch-log 行 |
| F8 收录 | 失败复现场景永久入库 | 实现 owner | 场景 ID 只增 |

- **R-D1 根因标签**（必填一个主标签）：`R-STATE` 状态机缺状态/漏事件通道（E5）；`R-DUAL` 双套判定/双源（findTarget vs pickSnap）；`R-RANGE` 判定范围/阈值/缩放换算错；`R-WRITE` 写入时机/副作用残留（hover 写折点）；`R-TEST` 自证/假绿/合成事件；`R-DOC` 需求误读/缺设计；`R-ENV` 构建/环境差异（dist vs CI）。
- **R-D2 复现标准**：固定坐标 + 缩放 + 前置；≤10 步一次运行可复现；失败证据先于修复存在。
- **R-D3 同类升级**：同一根因标签第 2 次 → 冻结该功能、补 ≥3×3 参数矩阵场景、Lead 审后再修；第 3 次 → 停手上报用户（不继续猜）。检查：任务描述有标签 + 场景 ID。

## 5. 任务与协作规范

### 5.1 任务模板（`team_task_create`）

| 字段 | 要求 | 检查 |
|---|---|---|
| `subject` | 「动词+对象+范围」一句话 | 抽查 3 个任务无「完善一下/优化」 |
| `description` 必含 7 节 | 目标 / 依据（设计文档 path#§ 或用户原话）/ 范围与写域（精确到文件夹）/ **不做项** / 验收标准（命令+期望阈值）/ 证据清单（路径模板）/ 风险与回退 | 逐节可搜；缺「不做项」视为未定义范围 |
| `write_scopes` | 精确到文件夹；同文件多任务 → 排队 | 与 `team_task_list` 其它未完成任务无交集 |
| `domain` / `work_kind` | 交互 / 实现 / 审计 / 规划 | 与成员域一致；跨域需 borrow |
| `owner` | 单写域 | 团队名册（`team/owns.yaml`）可查 |
| `plan_ref` | 版本 `X.Y.Z` 必填（工具强制） | 文件在 `docs/` 下且提及该版本 |
| `evidence` | 交付时 ≥1 个工作区相对路径 | `team_task_update complete` 被拒即说明未填 |

### 5.2 写域排队

- **EP-5.1** 派发前 Lead 必须查 `team_task_list`（status=pending/in_progress）的 `write_scopes`；重叠则新任务 `blocked_by` 旧任务，不并行。检查：任务列表 + 两者写域。
- **EP-5.2** 同一文件夹同一时刻仅 1 人写；跨包改动走 Lead 转派（AGENTS §5）。检查：`git status` 与任务 owner。
- **EP-5.3** 文件/文件夹引用写路径，禁止「文件:行号」（L12）。检查：grep `\.(ts|js):\d` 于任务描述/报告。

### 5.3 证据与日志

- **EP-5.4** `evidence` 至少含：实现文件 + 测试/剧本 + 报告/截图（「测试通过」必须有输出原文或 `report.json` 路径）。
- **EP-5.5** 每次 spawn 后 Lead 追加 `lead-spawn`（含 `task`+`mode`）；每次收口追加 `lead-verdict`（含 `evidence`+`verdict`+`gate`）。检查：`pnpm agent:audit` 的 A1/A2/A3 全 PASS。
- **EP-5.6** 提交前 `pnpm verify` 全绿且 `git status` 仅含预期产物；版本号/`dist` 只在人授权后动（L4）。

### 5.4 代码规范（实现者遵守，Lead 检查）

| 编号 | 规则 | 检查 |
|---|---|---|
| EP-5.7 | 状态机显式枚举 + **单一状态源**；禁止两套判定入口并存 | 搜 `state(` 是否有唯一来源；调用方是否只认它 |
| EP-5.8 | 模块边界：文件夹优先、新源码 ≤300/测试 ≤400、子目录必有 README | `pnpm granularity`、`pnpm modules` |
| EP-5.9 | 禁止脚本批量改模板大文件（E2 三次回归）；一次只拆一个文件 | 看 diff 是否整文件噪声 |
| EP-5.10 | 失败可见：禁止静默吞错，至少 toast/状态栏/日志一处 | 搜 `catch {}` / 空分支 |
| EP-5.11 | 确定性：吸附/路由判定禁止 `setTimeout`、随机、DOM 顺序参与 | grep `setTimeout` 于判定路径 |
| EP-5.12 | 数据只在提交点写；hover/预览零写盘 | 看写入点是否被预览路径调用 |
| EP-5.13 | 新行为默认关闭或保留回退路径，交付说明回退开关 | 回报含回退说明 |

### 5.5 Lead 验收清单（逐条打勾，缺一不 PASS）

| # | 检查 | 命令 / 检查点 | PASS 条件 |
|---|---|---|---|
| 1 | 写域合规 | `git status` vs 任务 `write_scopes` | 无越界文件 |
| 2 | A 线门禁 | `pnpm typecheck && pnpm test && pnpm verify` | 0 error / 当次实测基线 passed（当前 767）/ verify 全绿 |
| 3 | 黄金（若涉及） | `pnpm exec vitest run packages/render/src/golden.test.ts` | 全绿零 diff（**禁用 `pnpm golden`**） |
| 4 | A 线剧本（若交互） | `node scripts/interaction/run.mjs <json>` | exit 0、consoleErrors=0 |
| 5 | B 线门禁 | `node --check` 全 js + `run-scenarios.mjs` | 语法全过 / 86/86 / pageErrors=0 |
| 6 | 独立复验 | evidence 中的 `independent-review.md` | 结论 PASS，覆盖 V* + 上轮 FAIL |
| 7 | 证据完整 | evidence 路径逐个打开 | 实现+测试+报告齐全 |
| 8 | 派发日志 | `pnpm agent:audit` | A1/A2/A3 PASS |
| 9 | 基线同步（若加测试） | AGENTS §4 数字 vs 实测 | 一致 |
| 10 | 决策索引（若动 packages/schema） | `git log -1` | 含 `Decision:`/`Why:` |
| 11 | L6（若交互/视觉） | `docs/audits/interaction/l6-checklist.md` | 用户回复点检结果（Agent 不替代） |

## 6. 团队改进清单（按优先级，Lead 可直接执行）

| 优先级 | 缺口（证据） | Lead 动作 | 验收 |
|---|---|---|---|
| **P0-1** | 派发日志不合规：`pnpm agent:audit` A1/A2 FAIL——`scenario-tester`、`engineering-expert` 两个 spawn 缺 `mode`/`task`（16 spawn 仅 5 lead-spawn；139 done 仅 4 lead-verdict） | 补记这 2 条 `lead-spawn`：`task` 用 task-142 / task-144；`mode` 以实际调用参数为准，**无法证明就如实写 `unknown`，禁止回填伪造**；今后 spawn 前建任务 + 显式传 mode + 同轮追加日志 | audit A1/A2/A3 PASS（无法证明的 Mode 允许继续 FAIL 并留档） |
| **P0-2** | 缺实现前技术评审（用户问题 #1/#5：理解错意图就实现） | 启用 G2：任务描述加 `## 实现方案`（≤30 行），Lead 回复「方案批准」后才 spawn；交互/状态机/格式类强制 | 抽查 3 个新任务 100% 含该节 |
| **P0-3** | 回归基线无 owner；S77/S79/S80 仍 `pickSnap` 自证；复验靠人工 | 在 `owns.yaml` 登记 `scenario-tester` 写域（`board-reference/evidence`、剧本评审权）；指定其维护「回归场景索引 + 每个 bug 必增场景」；把 3 个自证场景列入下一轮真实拖拽改造 | 索引文件存在；3 场景改造完成；86 → 只增不减 |
| **P0-4** | 名册/写域过期：`team/owns.yaml`+`README`（2026-11-03）未登记 scenario-tester / connector-designer / engineering-expert；`board-reference` 无 owner/write_scope；`docs/guides` 无 owner | Lead 更新 `team/owns.yaml` + `team/README.md`（team/** 仅 Lead 可写） | A7 PASS；派发前 write_scopes 可查 |
| **P0-5** | 门禁语义危险 + 基线漂移：`pnpm golden` 实为覆盖基线；AGENTS §4 写 615 tests，实测 767；§6 只列 A1–A8，脚本还有 A0/A9 | 修 `AGENTS.md §4`（比对/覆盖命令分开、基线改实测值）与 §6（补 A0/A9） | AGENTS 与实测一致；抽查 1 人复述正确 |
| **P1-1** | A9 FAIL：`packages/web/src/contract/viewer-data.ts`、`packages/web/src/shell/project.ts` 硬编码版本 | 派对应 owner 改读 `COVENANT_VERSION`，Lead 验收 | audit A9 PASS |
| **P1-2** | A5 WARN：`todo/plan.md` 落后于最后一次 spawn（12-08 vs 12-11） | todo-scribe 每次 spawn 后更新 plan 进度（≤3 行） | audit A5 PASS |
| **P1-3** | B 线无静态检查/CI，仅手工剧本 | 把 `node --check` + `build-single` smoke 纳入 Lead 验收（零成本）；是否接 CI 记决策 | Lead 验收表含该两步 |
| **P1-4** | 文档漂移：board-reference README 写「61 条场景」实际 86；`connector-interaction-spec-v0.md` 尚未提交；设计文档无状态行 | diagram-owner 修 README；Lead 先提交设计文档再派实现；模板固定「状态」行 | 文件与事实一致 |
| **P1-5** | 插件合同缺失（contract v10，每个新任务带 `contractNotice.missing`）；提示指向的 `docs/guides/team-plugin-migration.md` **当前不存在**（引用悬空） | 先从插件来源确认 v10 变更清单，补齐该迁移文档，再建 `team/plugin-contract.json`（`contractVersion` + 全量 `reviewedChanges`） | 新任务无该告警；迁移文档可打开 |
| **P2-1** | 复验 flake 无记录 | 复验报告加「两次运行命令+结果」字段（已入 R-V3） | 抽查 2 份报告 |
| **P2-2** | 视觉/回归快照已有（scripts/interaction/snapshot.mjs）但 B 线未用 | 下一批把 B 线关键剧本接 snapshot，或明确记录「不做」 | 决策留痕 |

> **角色建议（结论：暂不扩编）**：唯一强烈建议是把「技术评审」做成 **Lead 的显式 gate**（G2），而非新增成员；「回归基线 owner」由已有 scenario-tester 兼任；「设计-实现一致性评审」可由 connector-designer 兼任。真正缺的是**机制**（G2 gate、回归索引、日志纪律），不是人头。

## 7. 与既有规范的冲突与建议（Lead 决策）

| # | 冲突/漂移 | 证据 | 建议 |
|---|---|---|---|
| C1 | AGENTS §4 把 `pnpm golden` 列为 L2 验收，但它会**覆盖**黄金基线 | `scripts/update-golden.mjs` 置 `GOLDEN_UPDATE=1` | 改为：比对=G-A2；覆盖=`pnpm golden` 仅人工审 + Lead 授权 |
| C2 | AGENTS §4 基线 615 tests，实测 767 | 2026-12-11 实测 `767 passed / 66 files` | Lead 更新 AGENTS §4（该条铁律 4 要求基线同步） |
| C3 | AGENTS §5 规定 `docs/**` 只有 Lead 可写，本文件由 engineering-expert 写 | task-144 写域 `docs/guides` | 视为 Lead 一次性授权；后续修订归 Lead 或其在 `owns.yaml` 登记的文档 owner |
| C4 | AGENTS §6 列 A1–A8，`team_audit.mjs` 实有 A0/A9 | 脚本 §A9 与 A0 注释 | AGENTS §6 补 A0/A9；A1/A2 现为 FAIL，见 §6 P0-1 |
| C5 | `team/owns.yaml`/`README` 停留 2026-11-03，未含新角色与 B 线写域 | owns.yaml 全文 | Lead 更新（team/** 仅 Lead 可写），见 §6 P0-4 |
| C6 | `scenario-testing-standard.md` v0 无「禁止自证 / 失败剧本先行 / 回归编号」红线 | 该文件 §4 | 本文 §3.2 加严；建议 Lead 合并为该文件 v1 并保留指向本文的指针（单一事实源） |
| C7 | AGENTS §4 L5.5 只覆盖 `scripts/interaction/run.mjs`，B 线用 `board-reference/run-scenarios.mjs` | 两套 runner 并存 | AGENTS §4 增加「B 线门禁」一行（另：B 线无 typecheck/黄金，只有剧本） |
| C8 | 设计规范与既有场景冲突未闭环：S22/S17/S25/S43 与新状态机冲突待重写；S77/79/80 自证 | connector spec §5；grep 结果 | 场景重写/改造必须作为独立任务派给 scenario-tester，完成前不宣称该批 PASS |
| C9 | `docs/design/connector-interaction-spec-v0.md` 未提交（git status 显示 untracked） | `git status --short` | Lead 在派实现前提交；否则实现基线不可追溯 |

## 8. 命令速查（Lead 每条验收可直接复制）

| 用途 | 命令 | 期望 |
|---|---|---|
| 静态+单测+契约 | `pnpm typecheck; pnpm test; pnpm verify` | 0 error；767 passed；verify 全绿 |
| 黄金只读比对 | `pnpm exec vitest run packages/render/src/golden.test.ts` | 全绿零 diff |
| 黄金覆盖（慎用） | `pnpm golden` | 仅人审+授权后；覆盖后必须再跑只读比对 |
| 索引写入 | `pnpm index --write` | 仅 Lead；随后 `pnpm verify` |
| 派发合规 | `pnpm agent:audit` | 目标：无 FAIL |
| 粒度/模块文档 | `pnpm granularity; pnpm modules` | PASS |
| 构建 | `pnpm build:html; pnpm build:bundle` | dist docs=26 |
| A 线剧本 | `node scripts/interaction/run.mjs scripts/interaction/<name>.json` | exit 0、consoleErrors=0 |
| B 线剧本 | `node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake-<日期>` | 86/86、pageErrors=0 |
| B 线语法 | `Get-ChildItem board-reference/*.js \| %{ node --check $_.FullName }` | 全部通过 |
| B 线单文件 | `node board-reference/build-single.mjs` | `board-reference/dist/board.html` 生成 |
| 发版 | `pnpm package:kit; pnpm cleanroom` | 产物 + sha256；人授权 |
