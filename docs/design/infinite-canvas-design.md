# 无限画布技术方案（Infinite Canvas）v0

> **状态**：设计稿（2026-12-09），**不改代码/schema**；依据 [frontend-architecture-v1.md](frontend-architecture-v1.md)（新前端模块/契约）、[frontend-rewrite-assessment.md](frontend-rewrite-assessment.md)（用户裁决）与 interaction-owner 的悬浮窗/布线调研（[frontend-rewrite-hover-and-routing-survey.md](../audits/interaction/frontend-rewrite-hover-and-routing-survey.md)）。
> **用户需求原话**：画布无限大小 + 飞书画板式编辑。
> **一句话方案**：世界坐标存"视图级 positions"，屏幕坐标由 `scale+translate` 视口矩阵换算；静态 SVG 仍由 build 期生成（golden 不变），运行时只做 transform、视口裁剪与增量重路由。

## 1. 目标与非目标

| 目标 | 非目标（v0） |
|---|---|
| 画布可无限平移/缩放（世界坐标无固定 viewBox 边界），元素可拖到任意位置 | 不做旋转、不做元素等比缩放（会破坏正交布线/文本可读性） |
| 飞书式直接操作：选中/多选/框选/拖拽/双击就地编辑/右键菜单/拉线 | 不做多人实时协同、不做图层/分组嵌套编辑（沿用区域 frame 能力） |
| 保留自动布局为「自动整理」动作（不删原有 rank 布局） | 不做浏览器内完整替代 build 的布局权威（自动整理产出仍走 pending→写回→重建） |
| 保留现有全部示例图（27 图口径）、侧栏、悬浮窗、批注、CDV、图例 | 不改变 `.cvn.yaml` 语义、不改 golden 静态 SVG 输出 |
| 静态 SVG 与运行时分层保留（golden 可比对） | 不做服务端实时同步/协作状态 |

## 2. 坐标系与 schema 增量

**三层坐标**：世界坐标（world，浮点、可负、无边界）→ 画布坐标（screen = world × scale + translate）→ 设备像素（DPR 由浏览器处理，不进数据）。

| 层 | 定义 | 存放 |
|---|---|---|
| 世界坐标 | 元素/边/标签/区域的逻辑位置与尺寸 | **视图级** `view.layout.pins`（元素，已有）+ 布局结果；标签 `x/y`（已有）；边由端点+waypoints 派生 |
| 视口矩阵 | `{ tx, ty, scale }`，缩放范围 v0 建议 `0.05–8`（当前 0.15–4 保留为默认档） | 会话内（localStorage 可选）；语义层用 `view.canvas.viewport`（已有字段，仅持久化偏好，不是事实源） |
| 屏幕坐标 | `screen = world * scale + translate`；窗口/引导线/浮层一律屏幕坐标 | 不落盘 |

**为什么坐标放视图而不是元素**：格式契约既有公理"坐标只存在于视图（同一元素在不同视图位置可不同）"（format-spec §9）；`element.position` 会引入跨视图冲突，**不采纳**。

**schema 增量清单（草案，本轮不落 schema，需 Ask First）**

| # | 增量 | 用途 | 兼容/默认 | 优先级 |
|---|---|---|---|---|
| S1 | `view.layout.pins`（**复用，无增量**） | 元素世界坐标（自由画布位置）；现有 `edits` 通道已支持 `set /views/<id>/layout/pins/<id>` | 缺省=布局引擎坐标 | v0 必用 |
| S2 | `view.canvas.viewport`（**复用已有字段**） | 保存每视图初始视口 `{x,y,zoom}`；补齐消费方（build 投影 + 前端恢复） | 缺省=fit content | v0 必用 |
| S3 | `view.canvas.mode: "layout" \| "free"` | 区分自动布局/自由画布；free 时 pins 权威、布局引擎不覆盖 | 缺省 `layout`（旧行为） | v0 建议 |
| S4 | `view.layout.framePositions: Record<frameId,[x,y,w,h]>` | 自由画布的 frame 位置/尺寸（现 frame 仅由成员包围盒派生；空成员 frame 无法定位） | 缺省=成员包围盒 | P1 |
| S5 | `view.layout.relationWaypoints: Record<relId,[ [x,y],… ]>` | 视图级手工折点（现 `relation.waypoints` 是文档级、跨视图共享） | 缺省=自动布线 | P1 |
| S6 | `view.canvas.grid?: { size:number; snap:boolean }` | 画板式网格/吸附（P2） | 缺省无网格 | P2 |

- **不新增**：`element.position`（违反视图坐标公理）、元素旋转/缩放字段（v0 不做）。
- **写回路径**：S1 走现有 `edits.json` 的 `set` op；S2/S3/S4/S5 需扩展 `packages/editor` 的 edit op 白名单（Lead 拍板，P1）；`relation.waypoints` 若直接复用文档级字段，需确认"改一处影响多视图"的语义后再开放 UI。

## 3. 视口交互

| 动作 | 行为 | 与现状关系 |
|---|---|---|
| 滚轮缩放 | 以指针为锚点：`world=(screen-t)/s → new t=screen-world*newS`；`ctrl/⌘+wheel` 与触控板 pinch 同义 | 对齐现有 `zoomAt` 公式；范围扩到 0.05–8 |
| 空格/中键拖拽平移 | 按住 Space 或中键 + 拖 = 平移；阈值 3px 区分点击 | 现有"空白左键拖=平移+4px 阈值"保留在**浏览态** |
| 左键空白拖 | 浏览态=平移（现状）；**编辑态=框选**（飞书式） | 模式化解决冲突；`Esc` 取消框选 |
| 复位 | `Ctrl+0` → 100% 且视口居中于内容包围盒中心 | 现有"1:1"按钮升级 |
| 适合内容 | `Ctrl+1` / 按钮 → 内容 bbox（含 frame/labels/孤立元素）fit 到视口，留 24px 边距 | 现有 `fitView`（按 stage 尺寸）升级为世界 bbox 版 |
| 窗口 resize | 用户未手动缩放时自动 fit；手动缩放后保持 | 沿用现有 `userZoomed` 行为 |
| 双击 | 命中对象=缩放到对象/聚焦；空白=创建元素（编辑态） | 与现有双击语义一致 |

- 视口状态变化只改 `transform`（CSS `translate3d + scale`），不下发到 build；拖动/缩放**不写数据**，仅当用户将元素落下时生成 pending 位置变更。
- 屏幕↔世界换算统一走一个 `viewport.screenToWorld/worldToScreen` 纯函数；所有拖拽增量除以 `scale`（避免现有"缩放后拖拽偏移"类 bug）；悬浮窗/引导线使用屏幕坐标（原有行为不变）。

## 4. 渲染策略与虚拟化

**分层**（沿用 frontend-architecture-v1）：
- **静态层**：build 期 SVG（节点/边/区域/labels/交点）——golden 输出不变；世界坐标即布局坐标。
- **运行时层**：窗口/引导线/角标/选中框/marquee/连接预览/就地编辑器/网格，全部 HTML/SVG overlay，屏幕坐标。
- **不用 HTML 重画节点**：节点/边留 SVG（复用渲染器与 golden）；只有**瞬时 UI** 用 HTML overlay。这样 27 图的视觉基线与测试仍有效。

**虚拟化（只画视口内）**：
1. build 投影为每个 node/frame/edge 计算世界 bbox（节点 rect、边 segments 点集、frame rect、label rect），运行时用同一数据算可见集合，**不做 DOM 测量**。
2. 视口变换后用 rAF 节流：可见世界矩形 = 视口矩形外扩 1.5 屏；对越界的 `<g data-id>` 设 `visibility:hidden`（保留布局与坐标，不销毁 DOM），回视口即恢复。
3. 阈值：可见元素 < 300 时不做裁剪（27 图常态，避免无意义开销）；>300 启用裁剪；>2000 引入 **tile 索引**（2048×2048 世界格，P1），只挂载视口 tile 内的组。
4. 边/标签按 bbox 裁剪；跨视口的长边保持可见（bbox 相交即画）。
5. 视口变化只触发裁剪 + transform，不重建 SVG；文档切换沿用静态 `<section>` 显隐。
6. **性能预算**：拖拽/平移单帧 ≤16ms（中端机），可见节点上限 300；超限降级为"移动时只移动选中组、松手再重路由/重裁"。

## 5. 飞书式直接编辑

| 操作 | v0 行为 | 落 pending / 写回 |
|---|---|---|
| 单击选中 | 节点/边/段/标签/区域边界；悬浮窗同旧行为（W1–W12） | 不写 |
| 拖拽移动 | 选中即可拖；拖动时节点跟手、**关联边用轻量正交重路由**（见 §6）；多选整组拖动 | 松手生成 `set /views/<id>/layout/pins/<id>`（每元素一条），撤销可回 |
| 框选多选 | 编辑态左键空白拖矩形；Shift 追加；选中集合高亮 + 计数状态条 | 不写 |
| 双击就地编辑 | 节点名/边 summary 在画布内直接编辑（contenteditable 或浮层 input）；Esc 取消、Enter 提交 | `set /elements/<id>/name|summary`（edits 通道） |
| Delete | 删除选中（引用检查同 gate：批注/关系/frame 引用拒删并 toast） | `remove /elements/<id>` 等（patch 通道） |
| 右键菜单 | 属性/重命名/删除/复制/置顶/创建连线/自动整理该组 | 同对应操作 |
| 属性面板 | 保留现有窗口表单作为"属性面板"（双击非就地字段/右键"属性"打开） | 不写，仅表达 |
| 悬停/点选窗 | 与画布编辑并存：编辑态抑制 hover 预览（沿用 UC-5 结论），点击仍可开窗 | 不写 |

- **规则**：画布直接操作是主路径；表单不再作为创建唯一入口（创建=双击空白/右键新建），但保留为精确编辑/校验/证据查看。
- **撤销/重做**：所有画布操作进同一 command 栈（移动/框选删除/拉线/就地文本），与 M08 的 pending 命令栈共用；undo 逆操作 = 回写旧 pins/恢复删除项。
- **批注保护**：人工批注的 target 指向元素/边；拖动不改变 target；删除被批注引用的对象仍需 gate 拒绝（本地先拦 + 服务端 findings）。

## 6. 连接交互（拉线/吸附/waypoints/representation）

- **拉线**：编辑态从节点连接点（或边窗口"⇒ 连线"按钮）拖出；起点端口按方位选择；目标节点/连接点吸附（半径 12px，屏幕像素换算世界）；松手弹关系表单（kind/role/summary）。
- **实时预览**：用 `@covenant/layout/web` 的 `routePorts/clearPath`（纯函数子集）对当前 boxes 计算正交折线 → 与 build 期同源；无避障极端情况允许近似，但**横平竖直 + 端口 stub** 不退化。预览线用虚线样式，写回重建后为正式线。
- **waypoints**：拖动已有边的拐点 → 写入新 pending waypoints；仅 `representation: line` 允许折点；`contact` 不画线、不产生 waypoints（沿用 schema 语义）。写回时文档级 `relation.waypoints`（现有）或 S5 视图级（P1，视 Lead 裁决）；**自动整理**清除手工 waypoints（需确认 + 可撤销）。
- **自动整理**：工具栏动作 = 浏览器内调用 `layout()`（纯函数）算新 positions → 生成**批量 pins 变更** pending（不是直接写 build、不改文档布局字段）；用户可预览 diff/撤销；对 27 图而言是"把乱掉的画布排回自动布局"。
- **段级批注风险**：重路由会改变 `points` 形状 → `annotation.target.segment` 索引漂移。v0 策略：拖动只重路由**关联边**且不写 DATA；写回+重建前提示"本次布局变化可能影响 N 条段级批注，请复核"，不自动改批注。

## 7. 与现有模块的映射

| 模块（frontend-architecture-v1） | 改动 | 保留 |
|---|---|---|
| M01 contract | 新增 `positions/contentBounds/viewport/canvasMode/culling` 字段与 v1→v2 适配（无 positions 回退 layout） | 版本/冻结规则 |
| M02 project | 计算 contentBounds、frame/label/edge bbox、viewport 初始值；pins→positions 合并 | 投影确定性 |
| M03 layout | 新增 **`@covenant/layout/web` 纯函数子集**（routePorts/clearPath/dedupe/layout）供运行时重路由与自动整理；build 路径不变 | 15 golden 输出不变 |
| M04 static SVG | 输出不变；为 group 补 `data-bbox`（可选，运行时也可用数据算） | golden |
| M05 shell | stage 结构支持 world layer + overlay 层；初始 viewport 注入 | 侧栏/header |
| M06 windows | 锚点按世界坐标投影到屏幕（缩放/平移后窗口本体仍屏幕坐标，引导线实时更新） | W1–W12 行为 |
| M07 interaction | 视口矩阵、滚轮/空格/框选、拖拽/多选、右键菜单、就地编辑、虚拟化裁剪 | 双击/缩放/选择基础 |
| M08 editor | positions/waypoints 命令、批量移动、自动整理 pending、属性面板复用 | 声明驱动表单/undo |
| M09 inspector | 段/边/节点锚点在缩放后保持跟随（屏幕投影） | 面板内容 |
| M10 app | 视口状态、culling 调度、模式（浏览/编辑）、快捷键、localStorage（viewport per doc） | store/router |

**27 图/批次验收影响**：静态 SVG 黄金 15 张与 build 输出不变；L5.5 的 F3/F4/F7/F10/F11 需增加"缩放/平移后再点选/悬停"步骤；F1/F2/F6/F8 编辑器剧本需覆盖画布直接操作（M2/M3 之后）。

## 8. 数据契约增量（viewer-data v2）

```jsonc
// doc.view 内新增/明确
"contentBounds": { "x": -320, "y": -120, "w": 2400, "h": 1600 },   // 含 padding，供 fit/裁剪
"viewport": { "x": 0, "y": 0, "zoom": 1 },                          // 初始视口（来自 canvas.viewport 或 fit）
"canvasMode": "free",                                               // "layout" | "free"
"positions": { "e.a": [120.5, 80.25] },                             // 有效世界坐标（pins 优先，否则布局坐标）
"nodes": { "e.a": { "x": 120.5, "y": 80.25, "w": 190, "h": 74 } },  // 世界矩形（布局/投影结果）
"frames": { "f.zone": { "rect": {...}, "titleRect": {...} } },
"labels": { "l.p0": { "rect": {...} } },
"segments": { "r.ab": { "points": [[x,y],…], "segmentCount": 4 } },
"bboxes": { "elements": {}, "relations": {}, "frames": {}, "labels": {} }  // 可选，运行时 culling 用
```

- **兼容**：无 `positions`/`canvasMode` → 回退 `layout.nodes` 坐标 + `layout` 模式（旧产物行为不变）；旧 HTML 的 v1 数据由 contract 适配器补默认值。
- **只读边界**：v2 仍是构建产物投影；viewport/pins 的会话态不写回 `.cvn.yaml`（pins 仅在用户提交 pending 时写回）。

## 9. 里程碑与验收

| 期 | 交付 | 验收（真实浏览器） |
|---|---|---|
| IC-1 视口层 | 世界坐标 + 视口矩阵、滚轮以指针缩放、空格/中键平移、复位/适合内容、初始 viewport、虚拟化裁剪 | 27 图可极速平移/缩放；0.05–8 档；裁剪正确；15 golden 零 diff；无外部请求 |
| IC-2 直接操作 | 选中/多选/框选/拖拽（含多选整组）、undo/redo、右键菜单、编辑态模式切换 | 拖 100 节点帧率达标；缩放后拖拽无偏移；指针封印/窗口不误触；L5.5 新增剧本 |
| IC-3 连接交互 | 连接点拉线、目标吸附、轻量正交重路由、waypoints/contact 落数据、自动整理 | 横平竖直不退化；连线/waypoints 写回后重建一致；批量自动整理可撤销 |
| IC-4 就地编辑 | 双击就地改名/改 summary、属性面板并存、Delete/复制/置顶、与 pending/导出/gate 全链 | 编辑器全流程（创建→移动→改名→导出→apply→复查）在真实浏览器通过 |
| IC-5 加固 | tile 索引（>2000 元素）、framePositions、viewport 持久化、性能预算、快照回放 | 大图压力用例；快照 replay identical；L6 用户点检 |

- 每期都跑：`pnpm typecheck/test/golden/verify` + build 27 图 + 对应 L5.5 剧本 + 快照；L6 由用户确认，Agent 不替代。

## 10. 风险

| 风险 | 说明 | 缓解 |
|---|---|---|
| 性能 | 无限画布 + 实时重路由导致卡顿 | 视口裁剪 + rAF 节流 + 阈值降级；拖拽时只重路由关联边；>2000 元素 tile 索引 |
| 坐标一致性 | 世界/屏幕/窗口/引导线混用，缩放后拖拽偏移、批注角标错位 | 单一 `screenToWorld/worldToScreen`；所有增量除 scale；屏幕坐标只用于 overlay；像素级回归测试 |
| 与自动布局冲突 | 自由位置被布局引擎覆盖、自动整理清空手工布局 | `canvasMode` 守护：free 模式 pins 权威；自动整理算**待确认 pending**，可撤销，不直达文档 |
| 与悬浮窗/批注耦合 | 窗口锚点、段热区、badge 依赖几何；重路由使 segment 索引漂移 | 锚点由 v2 几何实时投影；重路由后提示受影响段批注数；写回前 diff 复核 |
| 静态/运行时双路径 | 静态 SVG 与运行时位置不一致 | 静态仍 build 权威；运行时只做 transform/裁剪；写回+重建后才更新静态几何；golden 守护 |
| 快照/体积 | 27 图 + 全量 bbox/positions 增大 HTML；快照像素 diff 变多 | bbox 用紧凑数组/仅 culling 需要时输出；体积预算门禁；快照按视口状态拆分 |
| 交互复杂度 | 框选/多选/快捷键/就地编辑与既有 windows 事件冲突 | 编辑态与浏览态状态机分离；指针封印扩容到所有画布手势；E5 全事件通道审计 |
| 真实浏览器差异 | jsdom 测不出缩放/帧率/像素 | 以 L5.5 真实 Edge 为准；关键交互逐步截图留证；用户 L6 |

**待拍板**：①S3 `canvas.mode` 与 S4/S5 是否进 schema（Ask First）；②自由画布是否允许"自动布局按视图混用"；③waypoints 文档级 vs 视图级；④运行时是否允许打包 `@covenant/layout/web` 子集（影响 frontend-architecture-v1 的边界约定）；⑤27 图是否统一默认 `free` 还是保持 `layout`（建议保持 layout，用户手动进入 free 才生效）。

## 11. 用户裁决（2026-12-09）

| 事项 | 裁决 |
|---|---|
| 默认模式 | **默认自由画布**（非"默认 layout、手动切 free"）——27 图一打开即可自由拖动，元素位置复用 view.layout.pins 作为初始种子，之后由用户摆放决定 |
| 实现节奏 | **先做 IC-1（视口 + 拖拽）**，你先上手试手感，再决定后续 |
| 就地编辑（IC-4） | **等你消息再定**——本期不做，双击行为保持现状 |