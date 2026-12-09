# 飞书画板式交互 vs 新前端差距调研（无限画布 + 直接编辑）

> **状态**：只读调研（2026-12-09），不改任何源码/schema。**需求来源**：用户明确要求"画布无限大小；编辑交互参考飞书画板"（Lead 转引 2026-12-09；注意 `todo/requests.md` 最新为 R-042，本需求尚无 R-043，建议 todo-scribe 补录后再开工）。
> **对照基线**：`packages/web`（M1–M5 已合并，`covenant build examples arch --web` 产物 27 图；M5 真实浏览器 105/105 + 快照已过）。**参考**：`docs/research/landscape-2026-11.md`（飞书画板=自由画布 ✅ / 语义 ✗ / 开放格式 ✗）、`docs/design/frontend-architecture-v1.md`、`docs/design/interaction-usecases-v0.md`。
> **证据写法**：文件/符号（不写行号，按 L12）。

## 0. 结论先行

- 新前端已经具备的是**"静态图 + 浮窗阅读 + 表单式补丁编辑"**；用户要的是**"数据驱动无限画布 + 直接操作编辑"**——这是画布模型级差距，不是补几个按钮。
- 飞书式 17 条核心交互中，新前端**0 条完整具备、5 条部分具备（滚轮缩放/单选/删除/右键/撤销/缩放控件）、12 条缺失**。
- 并行设计稿 `docs/design/infinite-canvas-design.md`（commit `82100e9` 已合并，含调研与技术设计）已给出"pins 复用 + 视口矩阵 + 静态层/运行时层"方案骨架；本报告是**差距盘点与验收依据**，具体命名/取舍以其合并版为准。
- 最大差距是 **①画布/坐标模型（固定 viewBox 静态 SVG，无运行时元素位置）②选择模型（窗口即选中，无独立选中/多选/框选）③编辑模型（模态表单 vs 就地编辑/拖拽）**；连线、网格吸附、组合层级次之。

## 1. 飞书画板核心交互清单（用户视角，可判定）

| ID | 交互 | 可判定标准（做到即通过） |
|---|---|---|
| F1 | 无限画布与视口 | 可向任意方向无限平移/缩放，内容不被固定尺寸裁切；显示缩放比例；有"适应画布/100% 复位" |
| F2 | 指针中心滚轮缩放 | 滚轮以**光标位置**为中心缩放（光标下对象不漂移）；缩放范围足够大（如 ~10%–400%，以飞书实际为准） |
| F3 | 平移手势 | 空格+左键拖拽 或 中键拖拽 = 平移；不误触选中 |
| F4 | 单击选中 | 单击对象出现选中框/手柄；点空白取消；Esc 取消选中 |
| F5 | 加选/全选 | Shift+单击 加选/减选；Ctrl/Cmd+A 全选 |
| F6 | 框选 | 空白处左键拖拽 = 框选（marquee），实时高亮，框内对象被选中 |
| F7 | 拖拽移动 | 拖动已选对象移动（单个/多选整体）；移动时显示对齐线；可连续拖、松手落位 |
| F8 | 双击就地编辑 | 双击对象就地编辑文本（Enter/失焦保存、Esc 取消）；双击空白创建文本/便签 |
| F9 | Delete 删除 | 选中后 Delete/Backspace 删除；可撤销 |
| F10 | 右键菜单 | 右键出现上下文菜单（复制/粘贴/副本/删除/层级/成组/锁定等，项以飞书为准） |
| F11 | 连接点拉线 | 悬停/选中对象显示边缘连接点；从连接点拖到目标对象建连线；两端移动后连线自动跟随；可改路由/拐点 |
| F12 | 组合与层级 | 多选后成组/解组；置顶/置底；可锁定（可选） |
| F13 | 网格/对齐/吸附 | 拖拽时显示对齐参考线/等距吸附；可选网格背景 |
| F14 | 撤销/重做 | Ctrl+Z / Ctrl+Shift+Z（或 Ctrl+Y）覆盖移动/创建/删除/连线/缩放等操作 |
| F15 | 复制粘贴/副本 | Ctrl+C/V 粘贴、Ctrl+D 创建偏移副本 |
| F16 | 缩放控件/快捷键 | 缩放按钮、比例显示、适应画布、100% 复位、+/- 快捷键 |
| F17 | 自由标注对象 | 便签/文本框/画笔/箭头等白板基本表达对象（架构图之外的"圈画备注"） |

## 2. 现有新前端逐条对照（✅有 / ◐部分 / ✗缺）

| ID | 现状 | 证据与说明 |
|---|---|---|
| F1 | ✗ | 每视图是**构建期静态 SVG**（`project.ts` 调 `renderSvg`，含固定 width/height/viewBox 与背景 rect）；`app.css` 对 `section.doc svg{max-width:100%}`；`main.ts` 只对 svg 做 CSS transform，无世界域/视口记忆/比例/复位 |
| F2 | ◐ | `main.ts` `installCanvas` 有滚轮缩放，但**以 SVG 左上角为锚点**（`transform-origin:0 0`，无光标补偿）；范围硬编码 0.4–3；无比例显示 |
| F3 | ✗ | 只有"左键拖空白=平移"（`installCanvas`，>4px）；无空格/中键平移；与 F6 框选手势**直接冲突** |
| F4 | ◐ | 点击对象 = 打开悬浮信息窗（`windows/manager.ts`），没有独立 selected 状态与选中框；Esc 只关未钉住窗（`onKey`） |
| F5 | ✗ | 无加选/全选快捷键，也无选中集合可加选 |
| F6 | ✗ | 无任何 marquee/框选实现（全仓 `packages/web` 无 `marquee`/`selection` 代码） |
| F7 | ✗ | 元素不可拖动：位置=构建期 `layout()` 算出（`shell/project.ts` → `view.layout.nodes`）；编辑器表单无 X/Y/pins 字段（`editor/schema.ts`） |
| F8 | ✗ | 编辑=模态表单（`editor/ui.ts` `openDialog`）；无 dblclick 处理器；双击空白不创建 |
| F9 | ◐ | 可删除但路径长：编辑模式→选中/表单→"删除"两次确认（`editor/ui.ts` `remove()`）；无 Delete 快捷键 |
| F10 | ◐ | 编辑模式下右键对象=直接打开编辑表单（`editor/ui.ts` `onContextMenu`），不是上下文菜单；浏览态右键无菜单 |
| F11 | ✗ | 关系只能用表单 from/to 下拉创建（`editor/schema.ts` relation 字段）；无连接点、无拖线、无吸附、无路径编辑 |
| F12 | ✗ | 无成组/层级/置顶置底；SVG 元素顺序=构建期固定 |
| F13 | ✗ | 无网格/对齐线/吸附（全仓无 snap/guide 逻辑） |
| F14 | ◐ | 有 pending 命令级撤销/重做按钮（`editor/ui.ts` `undo/redo` + `PendingStore`），只覆盖补丁 op；无 Ctrl+Z 快捷键，不覆盖画布/视口操作 |
| F15 | ✗ | 无复制/粘贴/副本（悬浮窗只有📌/×，无复制按钮） |
| F16 | ◐ | 只有滚轮；无缩放按钮/比例/适应/复位/快捷键（shell 顶部只有侧栏+状态条） |
| F17 | ✗ | 无便签/文本/画笔；schema 预留 `canvas.ink/embeds` 但无实现（见 §4） |

**已具备、重做时不要丢的（M2–M4 资产）**：三态悬浮窗/多窗/钉住/引导线/跟随/避让（`windows/*`）、批注角标+查看+新增 pending（`annotations.ts`）、图例（`legend.ts`）、双区/crossings/contact（`cdv.ts`）、侧栏分组切换（`shell/*`）、声明驱动表单+校验+导出 patch（`editor/*`）、段窗/整边窗、单文件无外部请求。

## 3. 结构性冲突（必须先裁决，否则边做边返工）

- **C1 画布模型**：静态 SVG（位置烘焙、`view.layout.nodes` 只读）vs 无限画布（运行时可写坐标、按需重绘）。需决定"数据驱动画布"的渲染方式（运行时 SVG/DOM 重建 vs 原地 patch）。
- **C2 自动布局**：`layout()` 是构建期权威；`frontend-architecture-v1.md` 明确"**不做运行时布局：拖拽 pins 只生成 pending 编辑**"；`interaction-usecases-v0.md` §10 non-goal 也写"元素拖拽改布局之外的画布重排不做"。用户现在要求直接拖 → **必须修订这两处决策**；并行设计稿的收敛方向是"rank 布局保留为**自动整理**动作（浏览器内调用 layout() 生成批量 pins pending），自由画布走 pins 权威"——需 Lead 裁决并同步改上述文档。
- **C3 编辑模型**：模态表单 + pending→导出/写回（低频、可审）vs 飞书式就地编辑/连续拖拽（高频、需局部 undo 与批量 patch）。
- **C4 选择模型**：旧规范"窗口即选中载体"（`interaction-usecases-v0.md` §2 GAP-1.2 确认）+ 新前端点击开窗，与多选/框选冲突；需新增独立 selection store，窗口与选中解耦。
- **C5 手势映射**：左键空白拖拽当前=平移，飞书=框选；须改为 空格/中键平移、左键框选，并同步更新指针封印/悬浮窗抑制规则（否则 M5 刚修的点空白/误触会回归）。
- **C6 数据多视图**：27 个 (doc,view) 各自有布局；自由坐标必须 **per-view** 存，不能写进 element 全局字段，否则同一文档多视图互相污染。

## 4. 数据层差距（只列不改；schema 增量清单）

### 4.1 现有字段盘点

| 字段（schema 已有） | 代码消费 | 结论 |
|---|---|---|
| `element` 位置/尺寸 | **不存在**（`ElementDef` 无 x/y/w/h，位置只在 layout 结果里） | 必须新增（自由拖放核心） |
| `views[].layout.pins`（[x,y]） | `layout()` 消费为坐标覆盖（构建期）；web 无编辑入口 | 可复用语义，但只是"点"且非运行时 |
| `views[].canvas.viewport{x,y,zoom}` / `ink[]` / `embeds[]` | **无任何包消费**（core 仅 `Record<string,unknown>`；layout/render/cli/web 均不读） | 预留死字段，可直接启用（视口/自由对象） |
| `relation.routing` / `relation.waypoints` | **layout/render 均不消费**（仅 contact 关系给 warning；diff 当 cosmetic） | 死字段，需定义 per-view 消费 |
| `views[].layout.engine`（elk/dagre/sequencer/none） | **layout() 不读 engine**（只按 profile/swimlane 分支） | 可用作"自由画布模式"开关（需实现语义） |
| `labels[]` attach/anchor/offset/x/y | schema+validate 有；**render 不画、project 投影但 `view.labels:{}` 为空** | 白板文本/贴纸的最近资产，需补渲染 |
| `frames[]` parent/overlap/axis/order | render 由成员盒**推导** rect，无显式几何 | 自由画布需显式 frame rect + 成员自动维护 |
| z-order / group / 样式覆盖 | **不存在** | 需新增（层级/成组/颜色） |

### 4.2 支持无限画布+直接拖放所需的契约增量（D1–D10，只列）

> 设计稿已列 S1–S6（pins 复用 / canvas.viewport / canvas.mode / framePositions / relationWaypoints / grid）；下表 D1–D10 为差距全量，**D1–D5 与设计稿 S 项重合**，D6–D10 为本报告补充（标签渲染/自由对象/patch 门禁/布局模式）。

- **D1 每视图元素几何**：优先**复用 `views[].layout.pins`**（设计稿已确认；现有 edits 通道支持 `set /views/<id>/layout/pins/<id>`）；仅当需要尺寸/批量矩形时再扩展为 positions/rect。理由=运行时可写权威坐标；兼容=缺省回退自动布局。
- **D2 画布视口消费**：把 `view.canvas.viewport{x,y,zoom}` 规范化并投影进 `viewer-data/v2`（当前 ViewerGeometry 无 canvas 字段）；理由=视口记忆/复位/分享定位。
- **D3 每视图连线路由**：`views[].edgeRouting: Record<relId,{routing,waypoints}>`；理由=拖拽改线后持久化；文档级 `relation.routing/waypoints` 保留兼容。
- **D4 区域显式几何**：`frames[].rect?{x,y,w,h}` + 拖动区域自动维护 members；理由=框选成组/区域整体移动。
- **D5 层级**：元素/区域 `z`（或 `view.order[]`）；理由=置顶/置底。
- **D6 成组**：`group.id`/`groupId` 或复用 `composite` 原子；理由=成组移动/缩放。
- **D7 标签渲染**：不新增字段，补 renderer/viewer 消费既有 `labels[]`（attach/anchor/offset/x/y）；理由=白板文本。
- **D8 自由对象**：`canvas.ink[]` 类型化（id/kind:sticky/text/pen/arrow、geometry、text、style、z）；理由=白板表达力（可 P2）。
- **D9 patch 路径与门禁**：拖拽位置优先复用现有 `set /views/<id>/layout/pins/<id>`（设计稿已确认）；另需为 framePositions/edgeRouting 增补对应 op 路径 + gate 校验（数字/引用存在/rev 冲突）；理由=直接编辑必须可写回/可 diff/可 undo。
- **D10 布局模式**：`view.canvas.mode:"layout"|"free"`（设计稿 S3）或 `layout.engine:"none"` 语义二选一收敛（free 时 pins/positions 权威、rank 布局不覆盖；缺省 layout 保持旧行为）；理由=自动布局图与自由画布共存。

## 5. 结论：分级与风险

**P0（最小可用飞板，5 组）**：①画布视口（无限平移/指针中心缩放/比例/适应复位/统一坐标变换，含悬浮窗和批注锚点跟随）②独立选择与直接操作（单击选中/框选/多选/拖拽移动/Delete/Ctrl+Z，手势重映射）③连接点拉线（端口显示/拖线建关系/移动自动跟随）④坐标数据落盘（D1/D3/D9 + pending/undo + 27 图自动布局默认）⑤自动布局兼容层（pins 种子/手工模式标记/重建不丢位）。
**P1**：双击就地编辑、右键菜单、成组与层级、对齐线/吸附、复制粘贴/副本、完整缩放控件与快捷键、框选批量样式操作。
**P2**：网格背景、便签/文本/画笔自由对象、锁定、缩略图/查找、多人协作（明确不做）、移动端触控。

**风险**：R1 坐标一致性（静态 SVG 用户坐标 / CSS transform / `getScreenCTM` / 浮窗锚点四套换算，须收敛为单一世界↔屏幕变换）；R2 性能（27 图、单图最大 68KB SVG；运行时重绘需局部更新，避免整图重建）；R3 与自动布局共存（build 重算会覆盖手工坐标→需"手工/自动"标记与迁移，类 D-053 段号漂移问题）；R4 写回门禁（高频拖拽 op、批量 undo、rev 冲突、失败可见 toast）；R5 决策/文档冲突（C2/C4 的旧 non-goal 必须修订，否则实现违规）；R6 体积/CSP（不要为此引入 tldraw 等第三方画布 SDK，建议自研最小交互层，保持单文件/零外部请求）。

**建议下一步**：先由 todo-scribe 补录用户原话（R-043）→ Lead 裁决 C1/C2/C5 与"自动布局是否保留为默认"→ 以并行设计稿 `docs/design/infinite-canvas-design.md`（含坐标/视口/渲染/连线/里程碑方案）为收敛点，按 P0 拆任务；本报告仅盘点差距与验收项，未改代码/schema。
