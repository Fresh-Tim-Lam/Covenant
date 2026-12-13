# 移植架构 v1（Board Engine → Covenant）

> **状态**：P0 设计稿（2026-12-13，G2 R1–R9 修订版），**只设计、不写实现**；依据 [porting-plan-v1.md](../guides/porting-plan-v1.md)（甲方 Q1–Q13 已全部拍板）、[graph-v0.2-spec.md](graph-v0.2-spec.md)、[frontend-architecture-v1.md](frontend-architecture-v1.md)、[infinite-canvas-design.md](infinite-canvas-design.md)、[g2-review-porting-arch-2026-12-13.md](../guides/g2-review-porting-arch-2026-12-13.md)。
> **范围**：`packages/board-engine`（L1）→ graph v0.2（L2）→ 命令/写回（L3）→ `packages/web` + CLI/MCP（L4）→ 契约层（L5）的 5 层落地；不含复杂节点设计（逐类 P3 另行 G1/G2，见 §10）。
> **P0 出口**：本文件 + graph v0.2 spec 经 Lead G2 复审通过后，才允许创建/修改源码。

## 0. 结论摘要（先看 6 条）

1. **引擎成为正式包，不做 adapter**：`packages/board-engine` 以纯 TS 重写 board-reference 的 14 个引擎模块（ui/app/icons/context 4 个归 L4），零 Covenant 语义依赖；`BR.*` 全局命名空间拆除，改为 ES module 子路径导出 + 显式状态机。
2. **数据层独立于引擎**：graph v0.2（`packages/core/src/graph/`）是唯一文档模型；引擎的 `BoardScene` 是 **L1 独立 nominal 类型**（不 alias graph）；adapter 归 L3 `packages/command/src/adapter`（L3 可 import L1 类型 + L2），L2 保持纯数据。引擎不 import graph/core/profile/validate。
3. **唯一写盘口在 L3**：`packages/command` 统一命令总线 + 内存 undo + 400ms 自动写回（锁/rev CAS/原子写/备份/审计/冲突稿），UI 与 agent/CLI 共用；agent 仍先过 patch-check。
4. **双轨替换**：旧 `packages/render` 静态管线与旧 `html.ts` 冻结（P1–P3 零改动），新 web 以 engine 挂载；P2 新建 v0.2 渲染/黄金基线（Lead 审批 + 甲方抽检），P4 删旧（Q4/Q9/Q12）。
5. **契约层不降级**：profile/notation 词表、JSON Schema L1、L1–L3 校验、FRAS、annotations/constraints、MCP/CLI/patch 全部保留，只重构字段形状（Q13）。
6. **最大风险**：格式重构牵动 patch/diff/validate/indexer/golden 全链 + 自动写回的文件访问/冲突/数据丢失；本文件 §10 给出边界与待拍板项，G2 需逐项裁决。

## 1. 分层与依赖

```text
L5 契约层     schema/graph-0.2 + profiles/notation + validate L1–L3 + FRAS + agent(MCP/CLI/patch)
L4 应用层     packages/web（画布/面板/视图） + packages/cli + packages/mcp + graph 静态渲染
L3 命令/写回  packages/command（command bus / undo / writeback / lock / backup / audit / patch-check）
L2 数据层     packages/core/src/graph（model / parse / serialize / migrate / validate-fast / paths）
L1 交互引擎   packages/board-engine（scene / geometry / interaction / render / connector / shapes / complex）
L0 平台       DOM/SVG · File System Access / 本地 sidecar 服务 · 零外部请求
```

| 依赖方向 | 允许 | 禁止 |
|---|---|---|
| L1 | 仅 L0 + 自身 | import `@covenant/{core,graph,profile,validate,patch,command,web}` |
| L2 | `@covenant/core`（Finding/基础类型）+ 自身 | DOM、`node:fs`、app、engine |
| L3 | L2、L1（类型/场景）、`@covenant/patch`（agent gate）、Node API | 绕过 L2 直接改 YAML；UI 直接写文件 |
| L4 | L1（纯子路径）、L2、L3 | L4 写盘；CLI/MCP 绕过 L3 |
| L5 | L2（类型）、各层只读消费 | 向下依赖实现 |

**设计精神落点（Q1/Q13）**：形式化定义/词表 = L5 profiles/notation；schema+分层校验 = L5；FRAS = L5 indexer；agent 约定 = L4 MCP/CLI + L3 patch-check；annotations/constraints = L2 文档字段 + L5 校验。**允许重构** element/relation/frame 字段形状（Q2）。

## 2. L1 `packages/board-engine`

### 2.1 目录与模块

```text
packages/board-engine/
├─ src/
│  ├─ core/        types.ts · ids.ts · events.ts · store.ts · transaction.ts · errors.ts
│  ├─ scene/       scene.ts · normalize.ts · regions.ts · groups.ts · zorder.ts · snapshot.ts
│  ├─ geometry/    rect.ts · hit.ts · anchor.ts · bounds.ts · route/{build,stub,avoid,offset,junction,polyline}.ts
│  ├─ interaction/ state-machine.ts · viewport.ts · keyboard.ts · select.ts · marquee.ts · drag.ts · resize.ts · place.ts · paint.ts
│  ├─ render/      renderer.ts · layers.ts · node.ts · edge.ts · container.ts · ink.ts · label.ts · overlay.ts · preview.ts · theme.ts
│  ├─ connector/   tool.ts · resolve-anchor.ts · hand.ts · segment-text.ts · junction.ts · degrade.ts
│  ├─ shapes/      registry.ts · path.ts · arrows.ts · text.ts
│  ├─ complex/     table.ts · payload.ts · mindmap.ts · sequence.ts（P1 接口/骨架；行为 P3）
│  └─ serialize/   scene-snapshot.ts（引擎场景快照/恢复；**graph 文本序列化只在 L2**）
├─ tests/          unit（纯函数）+ dom（jsdom）+ scenarios（真实 Edge，复用 board-reference 剧本格式）
└─ README.md       每子目录 README（F/R/A/S，L12）
```

- 新文件 ≤300 行/测试 ≤400 行；子目录 README 必须写清 F/R/A/S；预计 60–80 文件。
- 纯函数模块（geometry/shapes/route 数学/complex 归一化）不得 import DOM；`render` 可 import DOM 类型但不 import Node。
- 禁止全局单例/IIFE/字符串模板渲染；禁止直接 localStorage（持久化只在 L2/L3）。

### 2.2 board-reference 18 模块 → TS 模块映射

| # | 参照模块 | 目标（层/路径） | 关键导出/职责 | 备注 |
|---|---|---|---|---|
| 1 | `canvas.js` | L1 `interaction/*` | `createViewport/Selection/Drag/Resize/Marquee/Place/Paint/Keyboard` | 一个控制器一文件；事件统一 pointer |
| 2 | `render.js` | L1 `render/*` | `createRenderer().mount/draw/invalidate`；node/edge/container/ink/label/overlay 分层 | 声明式 DOM 创建；图层顺序显式 |
| 3 | `data.js` | L1 `scene/*`（BoardScene nominal）；adapter 在 L3 | `createScene/normalizeScene/worldOf/settleContainer/groupSelection/zorder` | 数据与 DOM 解耦；L1 不 import L2 |
| 4 | `connector-tool.js` | L1 `connector/tool.ts` | 连线状态机 armed/pending/hand；`resolveAnchor/preview/commit` | 三路径同判定（v0.4 C1） |
| 5 | `preview.js` | L1 `render/preview.ts` | `markHtml/snap/ghost/connectorPreview/paintPreview` | 唯一预览入口，带 `data-*` 判据 |
| 6 | `route.js` | L1 `geometry/route/*` | `buildPath/avoidOffset/pairOffset/layoutOffsets/polylineLength/polylinePointAt` | 正交、stub、自环、junction、避障 |
| 7 | `anchor.js` | L1 `geometry/anchor.ts` | `anchorPoint/spread/allocate/nearest/boundary` | 边 0–1 锚点、12px 错开、形状边界求交 |
| 8 | `shapes.js` | L1 `shapes/*` | `shapePath(kind,w,h)`、`arrowMarker(style)`、注册表 | 48 形状 + 14 箭头（纯函数） |
| 9 | `table.js` | L1 `complex/table.ts` | `init/normalize/migrate/cellRects/mergeOps` | Table 不变量 T1–T8 |
| 10 | `payload.js` | L1 `complex/payload.ts` | `normalizeImage/normalizeSvg/sanitizeSvg/loadState` | 2MB/200KB 上限；CSP 安全 |
| 11 | `mindmap.js` | L1 `complex/mindmap.ts` | `normalize/layout(7)/addChild/reparent/collapse` | 树不变量 T1–T7 |
| 12 | `sequence.js` | L1 `complex/sequence.ts` | `init/normalize/attachOps/fragmentView` | lifeline 8 类型 / activation / fragment |
| 13 | `segment-text.js` | L1 `connector/segment-text.ts` | `segmentBounds/segIndexAt/uAtPoint` | 段文本按 u 挂线，只读渲染 |
| 14 | `section-tool.js` | L1 `interaction/place.ts` | 两点式放置状态机（所有可放置元素共用） | 与 canvas 放置统一 |
| 15 | `context.js` | L4 `packages/web/src/app/menus.ts` | 右键菜单/子菜单/键盘导航 | 产品 UI，不进引擎 |
| 16 | `ui.js` | L4 `packages/web/src/app/chrome/*` | 左栏/悬浮工具栏/属性窗/toast | 引擎暴露 hooks，不复制 DOM |
| 17 | `app.js` | L4 `packages/web/src/app/main.ts` + L3 history | boot/wiring/undo 桥接 | 全局 `BoardReference` 仅开发兼容层 |
| 18 | `icons.js` | L4 `packages/web/src/app/icons.ts` | 内联 SVG 图标注册表 | 视觉层；引擎不依赖 |

> **为什么 4 个归 L4**：ui/context/icons/app 是产品外观与装配，若进 L1 会把 Covenant 视觉/交互语义固化进通用引擎；L1 只暴露可挂载控制器与事件，L4 负责布局与文案。

### 2.3 引擎公开 API（草案）

```ts
// @covenant/board-engine
export function createScene(initial?: BoardScene): SceneStore; // get/apply/subscribe/transaction/rev
export function createEngine(opts: {
  root: HTMLElement; scene: SceneStore; theme?: Theme; renderer?: Renderer;
}): BoardEngine;

interface BoardEngine {
  readonly scene: SceneStore;
  readonly viewport: ViewportController;   // pan/zoomAt/fit/reset/toWorld/toScreen
  readonly selection: SelectionController; // set/add/remove/clear/marquee
  readonly interaction: InteractionController; // dispatch(EngineEvent), state(), on('change')
  readonly connector: ConnectorController; // arm/start/resolve/preview/commit/cancel
  readonly render: Renderer;               // invalidate/renderNow/layers
  destroy(): void;
}
```

- 子路径导出（ES module，替代 `BR.*`）：`@covenant/board-engine`、`/scene`、`/geometry`、`/render`、`/interaction`、`/connector`、`/shapes`、`/complex`、`/serialize`。
- 纯函数（可被 L2/L4 复用、可 node 端测试）：`normalizeScene` · `anchorPoint` · `route.buildPath` · `polylinePointAt` · `shapePath` · `table.normalize` · `mindmap.layout` · `sequence.normalize` · `payload.sanitizeSvg`。
- **不做**：`window.BR`、全局可变状态、`BoardReference` 产品 API、localStorage、直接文件写。
- `serialize` 子路径只做 scene 快照/恢复（调试/测试/L2 adapter 输入）；graph 文本序列化唯一入口在 L2，避免双份 YAML 逻辑。
- 兼容层（仅测试/迁移期）：`__referenceCompat` 可选导出，把 `getBoard/addNode/...` 映射到新 API，标注 `@deprecated`，P4 删除。

### 2.4 状态机、事件与 undo

| 状态 | 进入 | 退出/迁移 |
|---|---|---|
| `idle/select` | 默认；Esc | 点空白→marquee；点节点→drag；Space/中键→pan；工具→place/paint/connector |
| `marquee` | 空白 pointerdown + 移动 | up→select；Esc→idle |
| `pan` | Space/中键/右键拖 | up→idle；封印 260ms |
| `drag` / `resize` | 选中节点 pointerdown + 移动 | up→commit；Esc→回滚 |
| `place` | 左栏工具/拖入 | 两次点击或 Esc/右键取消 |
| `connector.armed|pending|hand` | 连线工具/端点手柄 | 完成/空白/Esc→idle；S3 提交按 v0.4 分支 |
| `paint` | 画笔工具 | 右键/Esc 退出 |
| `context` | 右键点击 | 选择菜单项/点外/Esc |

- 单一入口 `interaction.dispatch(EngineEvent)`（pointer/wheel/key/command）；状态迁移表驱动，禁止散落布尔量（替代 `BR.state` 的 drag/resize/pan/… 多字段）。
- 渲染：`scene.rev + view.rev + state` → `render.invalidate()`；rAF 合批；视口裁剪（infinite-canvas 设计）。
- **undo 归属**：引擎提供 `scene.transaction()` 与 `rev`；产品 undo/redo 在 L3 command 栈（上限 100，不持久化）；引擎内部快照仅用于场景测试/回退（不写盘）。
- 事件契约：`scene:changed {rev, changes}`、`interaction:state`、`connector:preview|commit`、`writeback:status`（由 L3 注入，引擎不直接写）。

## 3. L2 graph v0.2 数据层

```text
packages/core/src/graph/
├─ model.ts        GraphDoc/Node/Edge/Container/Label/Canvas/View/Annotation 类型
├─ parse.ts        文本→GraphDoc（YAML CORE_SCHEMA / JSON；禁锚点/别名）
├─ serialize.ts    GraphDoc→规范文本（确定性键序；yaml Document 保留注释）
├─ migrate/        v01.ts（v0.1→v0.2）、report.ts（lossy/warnings 清单）
├─ validate-fast.ts 结构/引用完整性（L1/L2），不依赖 profile
├─ paths.ts        JSON Pointer + 字段白名单（patch/edit 共用）
└─ index.ts        子路径导出 `@covenant/core/graph`
```

- **纯数据**：不 import DOM/Node 写操作；parse 接收字符串；serialize 返回字符串；不写盘（I2）。**L2 不知道 L1**：BoardScene 是 L1 的 nominal 类型，禁止 type alias。
- **双读单写（Q7/Q9）**：`loadDocument(text)` 识别 `covenant: "0.1"|"0.2"`；v0.1 经 migrate 得内存 v0.2；写回永远 v0.2；**P4 删除 v0.1 入口**（Q9）。
- **注释保留（R5 决定①）**：采用新增 `yaml@2.x` 的 Document/CST 写回（pin 版本、License ISC、ESM/CJS 验证；**新增依赖需 Lead 批准，作为 P2 前置**）。若 Lead 不批，降级②：继续 `js-yaml` 写回、接受注释丢失并入迁移报告、G6 改为确定性+报告验收。
- **确定性**：固定键序、数组稳定排序、无时间戳；`serialize` 同输入同字节，供 patch/diff/golden/audit digest。
- **adapter 不在 L2**：`GraphDoc ↔ BoardScene`（`sceneFromGraph` / `graphFromScene`）放 L3 `packages/command/src/adapter/`，字段/坐标/成员映射见 graph spec §5；用 contract fixtures 锁死，I1/I2 检查含 adapter 白名单。

## 4. L3 `packages/command`（命令与写回）

```text
packages/command/src/
├─ bus.ts            dispatch(command, ctx) / undo / redo / transaction
├─ commands/         node.ts · edge.ts · container.ts · label.ts · canvas.ts · complex.ts
├─ writeback/        writer.ts · lock.ts · rev-cas.ts · backup.ts · audit.ts · conflict.ts · recover.ts
├─ patch-gate/       agent/CLI patch 校验适配（复用 @covenant/patch）
├─ adapter/          graph-scene.ts（GraphDoc↔BoardScene；唯一跨层耦合点）
└─ transport/        protocol.ts · sidecar-http.ts · export.ts（FSA 仅导出/降级，不进写回链）
```

> **默认 transport = sidecar only（R3）**：P0–P2 自动写回只经本地 sidecar（`serve --edit` + token）。FSA 只用于导出/最佳努力，不承担 fsync/原子 rename/备份/审计；`file://` 只能导出 patch JSON 并显式提示。**边界**：查看/导出态单文件零外部请求；编辑态（自动写回）需本地 sidecar。
> `WriteClient { submit(req: WriteRequest): Promise<WriteReceipt> }`：sidecar / export 两实现；`WriteReceipt` 含 `rev/bytes/backupPath/auditId/conflict?`。

**命令模型**：`Command { id, kind, docId, baseRev, actor, payload, apply(scene), invert(): Command }`；命令只改 L1 scene，不直接序列化。撤销/重做 = 反向命令走同一总线；**不持久化 undo 历史**（Q5）。

| 命令族 | 例 | 写回粒度 |
|---|---|---|
| node/edge/container | add/remove/move/resize/setField/reparent/z | 单命令 |
| complex | tableOps/mindmapOps/sequenceOps/payload | 单命令（复合结构同事务） |
| canvas | viewport/ink/embeds | 视口不落盘，ink/embeds 落盘 |
| 批量 | 多选移动/成组/自动整理 | 一个 batch command（一次审计/一次 rev） |

**写回管线（Q5/Q10）**

```text
command → fast validate(L1/L2) → mutate scene(rev+1, undo stack) → schedule write(400ms idle)
  → lock acquire(.covenant.lock, heartbeat 10s) → external check(mtime+sha vs base)
  → backup(rotate 20) → write tmp → fsync → rename → audit append(fsync) → unlock
  → 冲突：不覆盖 + 备份冲突稿 *.conflict-<ts>.cvn.yaml + toast
```

**事务顺序（R2）**：backup 先于 rename（rename 前旧文件已被备份）→ tmp/fsync → rename（提交点）→ audit；audit 失败不回滚已提交文件，而是进入重试队列、状态可见（UI/CLI 显示“已写入·审计待重试”），启动时补写并报告；**禁止“写成功但审计失败”静默**。故障注入矩阵：

| 故障 | 期望行为 |
|---|---|
| backup 失败 | 中止于 rename 前；原文件不变；`E_BACKUP`；重试 |
| tmp write/fsync/rename 失败 | 中止；原文件不变；`E_WRITE`；重试队列；崩溃清 tmp |
| rename 成功后 audit 失败 | 文件已提交；audit 进重试队列并可见；启动恢复补写/报告 |
| 进程中断 | 启动清 tmp、检测 audit 缺口、rev 单调校验；`recover.ts` 出报告 |

| 规则 | 内容 |
|---|---|
| 锁 | 同目录 `.covenant.lock`；拿不到→只读提示，不写 |
| rev/CAS | `meta.rev` 单调递增；写前校验磁盘 rev 与内存 base；外部 mtime+sha 变化→冲突 |
| 原子写 | tmp+fsync+rename；失败保留内存态+重试队列；崩溃清 tmp（recover.ts）；rename 前必须已备份 |
| 备份 | `.covenant/backups/<doc>/<rev>-<ts>.cvn.yaml`，保留 20；恢复命令 P4 |
| 审计 | `.covenant/audit.jsonl` append-only `{ts,doc,actor(ui|agent|cli),rev,opsDigest,summary}`；与 dispatch-log 区分；失败进重试队列且可见 |
| 冲突 | 不自动 merge（Q10）；冲突稿+toast；用户选择覆盖/另存/丢弃 |
| actor | UI 命令 actor=ui；CLI/MCP 先过 patch-check（@covenant/patch），同一写回管线，审计 actor=agent/cli |
| 文件访问 | **sidecar only（R3）**：P0–P2 自动写回仅本地 sidecar；FSA 仅导出/降级；`file://` 导出 patch JSON 并显式提示 |

**失败可见（L6）**：`E_LOCKED/E_CONFLICT/E_VALIDATE/E_WRITE/E_BACKUP/E_AUDIT` 全部映射到 UI toast/CLI 退出码/审计记录；任何"写成功但校验失败"路径禁止存在。

## 5. L4 应用层

```text
packages/web/src/app/
├─ main.ts           boot：load graph → createScene → createEngine → transport → panels
├─ write-client.ts   调用 L3 WriteClient（sidecar 主；export/FSA 仅降级）
├─ chrome/           顶栏 · 左栏 · HUD · 悬浮工具栏 · 属性面板 · toast（复用视觉令牌）
├─ panels/           graph 窗口/图例/批注/CDV/段文本（v0.2 字段）
└─ views/            视图切换（v0.2 views 过滤器 + 表现），旧 viewer-data 适配层 P1 保留
```

- 画布/交互全部由 L1 提供；web 只做壳、面板、transport；不实现布局算法。
- **CLI**（`packages/cli`）：新增/改 `graph check/render/build/bundle/migrate`、`serve --edit`；`apply` 支持 v0.2 patch；旧命令在兼容期双读，P4 切 v0.2。
- **MCP**（`packages/mcp`）：`graph.read/graph.patch/graph.validate` 工具；agent 写入必须走 patch-check + L3；返回 findings/rev/diff。
- **静态渲染（R6）**：新代码放 `packages/render/src/graph-static/` **独立入口**（`renderGraphStatic()`，纯字符串 SVG），**不改 `packages/render/src/index.ts`**；CLI/L4 直接子路径 import，复用 L1 纯函数（shapes/route/anchor）；旧 renderer 冻结，新基线 P2 审批（Q12）。
- **旧 viewer 冻结**：`packages/render/src/html.ts` 与旧静态管线 P1–P3 零改动；双轨构建（旧 build 保持 27 图；新 web 用 engine），P4 删除旧。

## 6. L5 契约层

| 契约 | v0.2 落点 | 保留方式 |
|---|---|---|
| 图定义/notation | `profile` + `notation` + profiles 扩展 `presets/anchors/roles` | profileRef 不变；preset 声明式绑定引擎 complex 模块 |
| JSON Schema | `schema/graph-0.2.schema.json` | L1 结构约束；未知字段/x-* 规则沿用 |
| 校验 | `@covenant/validate` L1–L3 | L1 schema、L2 引用/不变量、L3 profile 矩阵/constraints/FRAS |
| FRAS | `packages/indexer` 映射 graph nodes/edges/containers | id/kind/summary 可索引；`arch/index.yaml` P2 重建（Lead 批准） |
| agent 约定 | MCP 工具 + CLI + patch paths | patch gate 重写路径映射；旧 patch 读兼容层（P2 起） |
| annotations/constraints | `graph.annotations/constraints` | 字段/状态机保留；target kind 扩展 node/edge/container |

## 7. 分层不变量 I1–I5 与验收

| # | 不变量 | 检查实现 | 放行判据 |
|---|---|---|---|
| I1 | L1 不 import 语义/上层 | `scripts/check-layers.mjs`：遍历 engine import，白名单仅 L0+自身；adapter 白名单在 L3；含反例 fixture | `pnpm check:layers` 0；注入违规 fixture 必须 FAIL |
| I2 | L2 纯数据 | import 扫描（禁 DOM/`node:fs`/app/engine）+ 单测 node 环境无 jsdom；adapter contract fixtures 在 L3 | 扫描 0 违规；L2 测试在 node env 全绿 |
| I3 | **文档写入**唯一走 L3（R4） | 范围仅 `.cvn.yaml` 文档写入：grep `writeFile|appendFile|rename` 命中 `.cvn.yaml` 的仅 `packages/command/src/writeback/**`；产物写点白名单（见下）；`packages/cli` 现有 18 处/6 文件基线文件入库（`docs/guides/i3-write-baseline.json`） | 文档写入 0 越界；产物白名单外新增 FAIL；edit-flow 例外须 Lead 签名且 P2 迁 L3 |
| I4 | 写盘事务顺序（R2） | 故障注入矩阵（backup/tmp/rename/audit/断电）逐项断言：backup 先于 rename；audit 失败进重试且可见；rev 单调 | 原文件不丢；审计可追溯/可补写；无静默成功 |
| I5 | 旧 render/html 冻结，P4 删除（R6） | 冻结清单写死：`packages/render/src/index.ts`、`packages/render/src/html.ts`、`packages/render/src/__golden__/**`；`git diff --exit-code`（P1–P3）；P4 删除 commit + 旧 build 不再引用 | diff 0；P4 删除检查表全勾 |

**I3 白名单（R4）**：文档写入 = `packages/command/src/writeback/**`（唯一）；**产物写点** = build/bundle/ai-command/index 的 `dist/**`、导出 patch/edits、审计/备份目录（白名单文件登记，不写 `.cvn.yaml`）；`packages/editor` 的 edit-flow 文档写入为**过渡例外**（Lead 签名、P2 迁 L3），未登记即 CI FAIL。

> 不变量检查进 CI；任何"暂时绕过"必须写 `x-` 例外清单并 Lead 签名，不得静默。

## 8. 与现有包关系、旧数据与迁移路径

```
board-engine ──(pure subpaths)──> render(graph static)
      ▲                                  ▲
      │                                  │
core/graph ◄── command ◄── web / cli / mcp
      │
core ── profile/validate/indexer/patch ──► L5 契约
```
| 新增写域（R8） | owner | 范围 |
|---|---|---|
| `packages/board-engine` | diagram-owner | L1 全部源码/测试/场景 harness |
| `packages/core/src/graph` | core-owner | L2 model/parse/serialize/migrate/validate-fast |
| `packages/command` | tools-owner | L3 bus/commands/writeback/adapter；CLI/MCP 接线由 iface-owner 评审 |

（`team/owns.yaml`/`team/README.md` 由 Lead 同步更新；P0 任务按文件夹派发，不得跨写域并行。）

| 现有资产 | P0–P3 | P4 |
|---|---|---|
| `.cvn.yaml` v0.1（21 文件/27 视图） | 双读；迁移工具 + 批量迁移；旧读取保留 | 删除 v0.1 读取（Q9）；旧文件迁完 |
| 旧 `packages/render` 静态 SVG/`html.ts` | 冻结零 diff；`dist` 双轨 | 删除旧 viewer；新静态渲染接管 |
| golden | 旧 15 SVG/27 视图清单零 diff | v0.2 新基线（Lead 审批 + 甲方抽检，Q12） |
| patch/diff/validate/indexer | 双读 + v0.2 新路径（P2） | 旧路径删除 |
| CLI/MCP | 新旧命令共存；agent 写 v0.1 仍门禁 | 只支持 v0.2 |
| `arch/index.yaml` | P2 按新模型重建一次（Lead 批准） | 保持 v0.2 映射 |

**迁移工具**（P2）：`covenant graph migrate <dir> --out <dir> --report`；逐文件输出 `{lossless, warnings, remaps}`；21 示例批量迁移 + 甲方抽检；保留 git 历史旧文件。迁移规则见 graph spec §5。

## 9. 阶段映射 P0–P4

| 阶段 | 架构交付物 | 架构验收 |
|---|---|---|
| **P0** | 本文 + graph spec；engine 骨架（core/scene/store/renderer stub）；graph model/schema 草案；迁移 PoC 3 例；写回原型（锁/rev/备份/审计/undo）；10 节点/3 边/table 纵切 demo | Lead G2 批准设计；demo 甲方点检；I1/I2 检查脚本可跑 |
| **P1** | engine **10 基础模块** + complex 4 接口/骨架（stub，行为 P3）+ 场景 harness + web 挂载 demo；旧 viewer 冻结 | 10 基础模块 60 核心场景 + 真实 Edge；complex stub 编译/契约测试；I1/I3；旧 golden 零 diff |
| **P2** | L2 model/parse/serialize/migrate；schema v0.2；patch/diff/validate/indexer 适配；写回全链；`render/src/graph-static` + 新 golden | 迁移 21 文件通过；双读单写；patch-check 全绿；新 golden 审批；I2/I4 |
| **P3** | complex 4 类行为实现（table/group/mindmap/image-svg；sequence 已冻结回归）按已批准设计 | 每类 G1→G2→G3→G5→甲方点检；不通过不进下一类 |
| **P4** | 全量 192+ 场景、旧 viewer 删除、旧格式读取删除、性能/发布 | 全量报告 ≥2 次；G5×2 PASS；G6 Lead 亲跑；甲方 L6；Q9 删除完成 |

## 10. 风险与待裁决（G2 重点）

| # | 风险 | 影响 | 缓解/待裁决 |
|---|---|---|---|
| R1 | 引擎 scene 与 graph 模型字段漂移 | 双向 adapter 返工 | BoardScene=L1 nominal（禁 alias）、adapter=L3；contract fixtures+单一映射表（R1 已定） |
| R2 | 自动写回的文件访问 | `file://` 无法写；FSA 能力不足 | **sidecar only**（P0–P2）；FSA 仅导出/降级；查看/导出零外部请求（R3 已定） |
| R3 | YAML 注释/格式丢失 | 源文件可读性破坏 | 采用 `yaml@2` Document/CST（Lead 批准为 P2 前置）；未批则 js-yaml+注释丢失入报告（R5 已定） |
| R4 | golden/27 图重定基线 | 视觉回归噪声/审批风险 | 旧基线 P1–P3 零 diff；新基线 P2 单独审批（Q12）；甲方抽检 |
| R5 | patch/diff/validate/indexer 同批改 | 全链断裂 | 双读+双路径；P2 一批完成；旧 patch 兼容层；逐包 owner 并行但写域隔离 |
| R6 | ID/引用重映射（`e.*→n.*` 等） | 批注/FRAS/跨文档链接断 | 迁移器统一 remap + 报告；P2 全仓重建 FRAS；抽检 annotation 指向 |
| R7 | 27 图/192 场景回归 | 引擎移植行为偏差 | 场景双轨（旧/新）同输入对比 DOM+数据；P1 先 60 核心 |
| R8 | engine 与 L4 UI 职责重叠 | ui.js 二遍重写 | §2.2 冻结：engine 不含产品 chrome；L4 只挂载/面板；code review 检查 |
| R9 | 性能（48 形状/192 场景/大图） | 交互卡顿 | 视口裁剪 + rAF + 纯函数 benchmark；P1 性能基线 |
| R10 | 安全（SVG/data URL/CSP） | XSS/体积 | L1 payload sanitize；A 内嵌 2MB/200KB；B 需 profile 允许；CSP 不变 |

**待 Lead/甲方拍板**：①Q9 的 P4 前旧文件只读截止时点；②R5 `yaml@2` 依赖批准（P2 前置，未批则走降级②）；③patch 兼容层保留范围（旧 op 读保留至 P4）。**R1–R9 已按 G2 修订**（R1 adapter→L3、R2 backup→rename→audit 与故障矩阵、R3 sidecar only、R4 文档写入限定+白名单、R5 yaml@2 决定①、R6 graph-static 独立入口+15/27 golden、R7 P1=10+stub/P3=complex、R8 写域表、R9 见 graph spec）。