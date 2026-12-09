# 自动运行手册 v0（Auto-Run Runbook）

> **用途**：会话中断、上下文压缩、或新 Agent 接手时，按本手册**无需重新讨论即可恢复并继续推进**；同时定义"哪些环节自动做、哪些必须停下问用户"。
> **目标读者**：Lead（主控）、接手的 Agent、人维护者。
> **状态**：生效中（2026-12-08），随批次推进更新 §2 看板与 §6 队列。
> **关联**：[AGENTS.md](../../AGENTS.md)（派发不变量）、[cdv-v0.5.0-plan.md](cdv-v0.5.0-plan.md)、[namespace-model-v0.md](namespace-model-v0.md)、[atom-model-v0.md](atom-model-v0.md)、[element-factory-v0.md](element-factory-v0.md)。

---

## 1. 一句话

**先查状态（§3）→ 从 §6 队列取下一个未完成项 → 建任务派发（§5）→ Lead 亲跑门禁（§4）→ 提交 → 更新本文档 §2/§6。**

## 2. 当前进度看板（2026-12-08 23:50；L6 点检待用户）

| 项 | 状态 | 提交/产物 |
|---|---|---|
| 命名空间/原子/工厂 设计 | ✅ 完成 | `docs/design/{namespace-element-factory}-*-v0.md`、`atom-model-v0.md` |
| 三线评审（core/arch-guard/diagram） | ✅ 完成 | `docs/audits/{declaration,spec-review,interaction}/` |
| U2 表达性补验（F/G/H 三图） | ✅ 完成 | `examples/atom-fgh/` + `docs/audits/atom-model-fgh.md` |
| schema A 批 7 项（labels/representation/role/frame） | ✅ 已合并 | `c174dea` |
| gate 支持 A 批字段 | ✅ 已合并 | `8aa7c9b` |
| P0-1~P0-3（整边/段、边标签、frame 只读） | ✅ 已合并 | `4cf14ef` + F7 剧本 34/34 |
| P0-4 profile 侧 catalog | ✅ 已合并 | `6f3a7b8`（504 tests） |
| P0-4 viewer 表单迁移 | ✅ 已合并 | `task-37`（F8 22/22，512 tests） |
| task-1 profile 拆分 | ✅ 已合并 | 921→20 行 barrel + 12 文件（≤160）；512 tests |
| B 批 起步：身份表 + namespace 格式 + loader | ✅ 已合并 | `0c6c98d`；531 tests |
| B3（CDV profiles/示例） | 🧊 **冻结**（等用户「CDV B2 L6 OK，开 B3」） | — |
| L6 用户点检 | ⏳ 用户 | — |

## 3. 状态检查（每次接手先跑，禁止凭记忆）

```powershell
git log --oneline -10            # 最近提交（谁合并了什么）
git status --short               # 工作区是否有未提交改动
pnpm index                       # FRAS 是否 stale（FAIL=需 index --write）
```
```
team_task_list(limit=100)        # 任务板：in_progress / pending / owner
```
阅读顺序：本文件 §2 → `docs/design/*-v0.md`（最新 3 份）→ `docs/audits/` 最新报告 → `todo/plan.md`。

## 4. 门禁命令（Lead 亲跑，R1 级必须贴输出）

```powershell
pnpm index --write      # 先刷 FRAS（新文件/改文件后必跑，否则 doctor FAIL）
pnpm typecheck          # L0
pnpm test               # L1（当前基线 488）
pnpm golden             # L2（15/15 零 diff）
pnpm verify             # L3（index/adr/modules/granularity/doctor）
pnpm build:html         # L4（仅在改 render/CLI 后，确认 docs 数）
node scripts/interaction/run.mjs scripts/interaction/<剧本>.json   # L5.5（真实 Edge）
```
**通过标准**：全 exit 0 + golden 15/15 + 剧本全过 + html.ts ≤1948 行（冻结）。任一失败 → 先修，不提交。

## 5. 派发模板（L1/L9）

1. `team_task_create`：subject/description（含依据文档、写域、验收、不 commit）、owner、work_kind、write_scopes、plan_ref（涉及版本时必须）。
2. `send_message` 给 owner：任务 id + 一句话摘要 + 约束 + 完成动作（complete + send_message lead）。
3. 追加 `team/dispatch-log.jsonl`（phase=message，含 task）。
4. 等待 → 验收产物 → 若合格：`team_task_update complete`（evidence）→ Lead 跑门禁 → 提交（Decision/Why/Alternatives/Gate/Scope）→ push。
5. 更新本文件 §2/§6。

## 6. 待办队列（按顺序自动推进）

| # | 事项 | owner | 依据 | 前置 |
|---|---|---|---|---|
| 1 | P0-4 profile catalog（task-36） | core-owner | element-factory-v0 §3.1 | 无 |
| 2 | P0-4 viewer 表单迁移（`DATA.factory` 投影 + 表单/工具栏改读 + 回退开关） | diagram-owner | element-factory-v0 §4/§5 | #1 |
| 3 | task-1 profile/validate 拆分（保持公开 API） | core-owner | AGENTS L12 | #2 后（避免撞写域） |
| 4 | B 批（完整）：身份表 + namespace 格式 + loader + CLI 校验 + contact（schema→alignment→渲染）+ bridge 身份 + projection 消费 | ✅ 已完成 | 586 tests；dist 26 docs；F9 10/10 |
| 5 | 每批次 L5.5 剧本（feature8-*）+ L6 用户点检清单 | diagram-owner/Lead | interaction 报告 | 随批次 |
| 6 | ~~技术债：catalog 再导出 + projection 包名导入~~ | ✅ 已解 | task-1 补齐 + Lead 修 import | 完成 |
| 7 | B3（冻结中） | — | cdv-v0.5.0-plan §3.1 | 用户 L6 指令 |
| 8 | bundle 接线 projection | ✅ 已合并 | site-html.ts 共用 renderSiteHtml；590 tests |
| 9 | `covenant ns list/describe`（E3） | ✅ 已合并 | ns.ts 293 行 + 15 tests；605 tests；index.ts 647 行 |
| 10 | G5 crossings 派生 + viewer 显示 | ✅ 已合并 | projectCrossings + script-crossings.ts + 5 tests；F10 9/9；610 tests |
| 11 | G4 图例 | ✅ 已合并 | projectLegend + script-legend.ts + 5 tests；F11 11/11；615 tests |
| 12 | G7 泳道（layout axis/order） | ✅ 代码已合并（**dist 未重建**，等 L6 后 build） | swimlane.ts 106 行 + 6 tests；621 tests；无 axis 原路径 |
| 13 | P1-10 快照沉淀 + 回放（scripts） | ✅ 已合并（dist 未动） | snapshot.mjs 249 行 + 12 tests；F11 replay identical；快照基线 docs/audits/snapshots/f11 |
| 14 | 前端重做前置：调研 + 架构设计 | ✅ 已合并 | 悬浮窗/布线 24 条保留行为；10 模块架构 v1；用户拍板（新包/无框架/悬浮窗增强/完整编辑器） |
| 15 | 补丁扩展（完整编辑器前置） | ✅ 已合并 | c960583：props/区域新建/成员/标签字段四类 op；patch 123/123（+33） |
| 16 | M1a packages/web 骨架 | ✅ 已合并 | 13afdba：shell/app 双入口 + viewer-data/v2 契约 + esbuild 单文件；12 tests |
| 17 | M1b-1 新前端接入 26 图 | ✅ 已合并 | project.ts 复用 layout/render；单文件 26 图；web 17 tests |
| 18 | M1b-2 侧栏分组/视图切换/27 图 | ✅ 已合并 | group.ts 复刻旧 docGroup；27 section/按钮/SVG；web 18 tests |
| 19 | M1b-3 CLI build --web | ✅ 已合并 | 命令 build <目标> --web --out；新前端 27 图 887KB；默认 build 字节不变；676 全仓 |
| 20 | M2 悬浮窗（W1-W12 + 跟随/避让增强） | ✅ 已合并 | windows.ts 拆分 6 文件；20 测试覆盖 W1-W12+跟随；697 全仓 |
| 21 | M3a 声明驱动编辑器 | ✅ 已合并 | editor/ 6 文件（schema/validate/commands/form/ui/fixture）+ 13 测试；710 全仓 |
| 22 | 补丁补缺口（元素顶层字段/类型变更/区域删除） | ✅ Lead 亲自动手（agent 额度不足） | gate-top.test.ts 12 测试；722 全仓；编辑器导出补丁可被 CLI 接受 |
| 23 | M4a 新前端图例 | ✅ 已合并 | legend.ts 157 行 + 6 测试；728 全仓 |
| 24 | M4b 新前端批注 | ✅ 已合并 | annotations.ts 258 行 + 7 测试；735 全仓；新增批注并入导出 |
| 25 | M4c+d 双区/跨边界/邻接 | ✅ 已合并 | cdv.ts 222 行 + 7 测试；742 全仓；单文件 1.16MB |
| 26 | M5 缺陷修复（web 3 项 + cli 分组） | ✅ 已合并 | 53c163d / 63f4aca；746 全仓 |
| 27 | M5 真实浏览器验收 + 快照 | ✅ 完成 | F12 剧本 105/105；快照 web-m5 replay identical（差异 0）；新页面 dist/covenant-web.html |
| 28 | **L6 用户点检** | ⏳ 待用户 | 新页面 8 项点检清单见 docs/audits/interaction/m5-web-f12-report.md §4 |
| 29 | IC-1 无限画布视口+拖拽（默认自由画布） | ✅ 已合并 | canvas.ts 300 行 + 4 辅助 + 7 测试；753 全仓 |
| 30 | IC-1 补丁闭环：CLI 支持 view pins + web 导出 replace op | ✅ Lead 亲自收口 | gate-viewpin.test.ts 6 测试；759 全仓；拖拽导出可被 CLI 接受 |
| 31 | IC-1 大图坐标统一 + F13 浏览器验收 | ✅ 完成 | a7b2ea2 修复；F13 82/82；快照 canvas-ic1 replay identical；761 全仓 |
| 32 | 飞书画板核心交互 + 视觉系统（task-75） | ✅ 已合并 | 30 令牌/顶部工作条/元素列表/放置双 op/悬浮工具栏/入口收敛；765 全仓；dist/covenant-web.html 已重建 |
| 33 | 新界面 5 缺陷修复 + 浏览器回归 | ✅ 完成 | 7c2b8fd 修复；F12 134/134 · F13 99/99；快照 replay identical；767 全仓 |
| 34 | 飞书画板隔离参照（第一批） | ✅ 已归档 | board-reference/ 独立目录；8/8 场景 94 步；测试员初评 FAIL 打回→真修→独立复验 PASS；待用户 L6 点检 |
| 35 | 工具栏清单 + 场景测试规范 + 提问机制 | ✅ 已归档 | 19 核实/15 待核；scenario-tester 新角色 |
| 36 | 参照第二批：容器/工具栏/画笔/右键 + D5 键盘修复 | ✅ 已归档 | 12 场景 198 步；测试员两轮 FAIL→修→PASS（抓出 D5 键盘 bug）；待用户 L6 |

## 7. 上下文压缩/中断恢复

1. 跑 §3 全部检查；2. 读本文件 §2/§6；3. 若有 `in_progress` 任务但 owner inactive → `send_message` 唤醒或重派；4. 继续 §6 当前项；5. **不重新讨论已落盘的设计**（以 `docs/design/*-v0.md` 为唯一事实源）。

## 8. 何时必须停下问用户（不自动做）

- schema/格式语义取舍（Ask First 级）；
- 破坏性变更、发版/改 tag/强推；
- L6 用户点检（Agent 不得替代）；
- B3 启动门禁；
- 设计冲突需要人裁决（如"图不分种类"是否推翻既有 D3）。

## 9. AOCI 认知维护状态（2026-12-09 记录）

- oci_maintain 返回 **blocked**：code_drift.missing = 305（.agents/skills/modern-web-guidance/** 不在项目内，属用户级技能库）、stale = 48、unbaselined = 305；managed_scope.aligned=true 但 cognition_state=uncertain。
- **这是既有 scope 债务，非本批次引入**（本批次新增的 19 个测试文件属 observed_new，待 scope 策略处理）。
- 处理方式：不改 scope 策略（属治理裁决），不强行 acknowledge；**让失败可见**（L6）。下次维护前需先解决 .agents/skills 的 scope 归属（移出 scope 或补齐文件）。
- 本批次业务产物的 FRAS 索引（rch/index.yaml）已由 pnpm index --write 维护并通过 erify。