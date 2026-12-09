# 画布外壳交互设计 v1：元素列表 + 悬浮工具栏 + 放置交互

> **状态**：设计稿（2026-12-09），只定交互结构，不改代码/schema。**依据**：用户 2026-12-09 明确要求（元素列表分类型 / 从列表选→画布放置 / 元素悬浮工具栏：悬停显示·移开消失·点击固定·点别处消失 / 批注·编辑入口改到工具栏 / 元素定义另设入口）+ IC-1 无限画布（[infinite-canvas-design.md](infinite-canvas-design.md)）。
> **指导**：本设计**受 Modern Web Guidance 指导**（本次检索项：`toolbar` 语义与键盘模式、`natural-interactions` 即时反馈/从触发点展开、`content-first-noise-reduction` 固定 chrome <12%/次级 UI 进 popover）。
> **范围**：只设计浏览器端 UI 结构与交互；schema/数据契约改动仅在 §5 标注为"后续、Ask First"。现状代码：`packages/web/src/app/{main,canvas,canvas-ui,editor/**,annotations,windows/**}.ts`、`packages/web/src/shell/renderShell.ts`。

## 1. 元素列表（分类型）

**位置与共存**：不新增第二条侧栏。复用现有 250px `#views`，顶部改为 segmented tabs **「视图」｜「元素」**（共享一个搜索框），下方仍是当前分组视图列表；整栏可折叠（按钮入 top 区，折叠状态 localStorage）。默认：浏览态停在「视图」；进入编辑模式自动切「元素」（无额外弹窗/抽屉）。

**分组依据**（优先级从高到低）：
1. 命名空间（`catalog.namespaces`，当前 viewer-data 未投影 → 见 §5 数据缺口）；
2. profile 声明顺序（`catalog.kinds` 即 profile kinds 顺序，`profileRef` 作分组标题）；
3. **常用**（置顶，≤6 项）：按最近使用（localStorage）+ 当前文档实例频次排序。

**每项显示**：`[shape 小图标] kind` + 一行说明（`byKind[kind].requiredProps` / `propEnums` / `defaults` 摘要，无则为形状名）；`title` 给全称。数据全部来自 `viewer-data/v2` 的 `doc.catalog`（`profileRef/kinds/byKind{shape,required,requiredProps,propEnums,defaults,constraints,layer,projection}`），不新增请求。缺 kind 中文名/描述 → 建议 profile 增元数据（P1，非本设计阻塞）。

**搜索/折叠/键盘**：搜索即时过滤 kind 与说明（空结果提示）；分组折叠状态持久化；列表支持 ↑↓ 移动、Enter 选中（进入放置）、Home/End；焦点项有可见焦点环。**P1 可选**：同 tab 增加"本图元素"子区（按 kind 分组定位已有元素），v1 先不做。

## 2. 新建方式：从列表选 → 画布放置

**状态机**：`idle --点击/Enter 列表项--> placing(kind) --画布左键--> 放置 --保持--> placing(kind)；Esc/右键/点列表外 --> idle`。

- **放置模式**：画布光标 `crosshair`；指针处显示元素形状 **ghost 预览**（HTML/SVG overlay，24px 网格可选；尺寸用文档默认节点尺寸，如 190×74）；状态条提示"放置模式：点击落点，Esc 退出"，`aria-live="polite"` 播报。
- **落点换算**：点击 → `canvas.screenToWorld(clientX-rootRect.left, clientY-rootRect.top)`（复用 IC-1 `CanvasController.worldToScreen/screenToWorld`，**唯一坐标源**）；元素中心=落点；与已有节点重叠 >50% 时按 24px 级联偏移避让。
- **生成 pending（单条命令、双 op）**：
  1. `add /elements/-`：`{id: e.<kind>-<n>（唯一自动 id）, kind, name: <kind>-<n>, summary: "", props: catalog.defaults}`；
  2. `replace /views/<viewId>/layout/pins/<newId>`：`[x, y]`（复用 IC-1 的 pins 写路径与导出格式，见 F13 已验证的 `replace /views/v.main/layout/pins/...`）。
  同一 `PendingStore` 命令承载两 op → 一次 Ctrl+Z 同时撤销；导出走现有 patch JSON；写回由 CLI gate 校验。
- **连续放置**：默认保持 placing（可连续点）；Shift 放置 = 放完退出（可选）。每次放置后新元素 **选中 + 工具栏 pinned**；若 `requiredProps` 非空，自动打开属性面板并聚焦首个必填（避免导出非法元素）。
- **与 IC-1 关系**：放置模式与拖拽共用 viewport/坐标/选中/pending；placing 时 **单击=落点**（不触发拖拽/框选），空格/中键平移仍可用；放置不触发布局自动整理；退出 placing 恢复默认手势。
- **边界**：目录为空/kind 不在 catalog 不出现；id 冲突自动+1；放置不弹模态表单（表单只在属性面板）。

## 3. 悬浮工具栏（核心）

**状态机**：`hidden → hover → pinned`；`hover/hidden` 由指针进出元素驱动，`pinned` 由点击元素置位。
- **显示**：元素 `pointerenter` 后 80ms 内显示（即时反馈，防误闪）；**移开消失**：`pointerleave` 后 200ms 隐藏；指针从元素移动到工具栏（含 8px 不可见桥接区）**取消隐藏**。
- **固定**：点击元素 → `pinned=true`（`aria-pressed=true`），再次点击同元素或点击画布空白/Esc → 全部隐藏；切换元素 = 旧工具栏隐藏、新元素 pinned（**同一时刻只存在一个工具栏**，避免多浮层噪声）。
- **位置**：锚点=元素矩形上边中点，经 `canvas.worldToScreen` 换算为屏幕坐标；工具栏底边 = 锚点 - 8px，水平居中并 clamp 视口；上方空间不足自动翻到元素下方；**跟随** IC-1 视口变化（canvas `onChange` + rAF 节流）与元素拖拽实时更新；不遮挡锚定元素（复用 IC-1 窗口避让思路）。
- **职责边界（与 IC-1 共存，不堆砌）**：

| UI | 触发 | 职责 | 说明 |
|---|---|---|---|
| **悬浮工具栏** | 元素 hover/点击 | **操作**（信息/批注/编辑/定义/删除/更多） | 新增；元素级唯一操作入口 |
| 选中框 `#cvn-selection` | 编辑态点击元素 | 选中反馈 | 与工具栏同时存在 |
| 悬浮窗 WindowManager | 关系/段/区域 hover/点击、批注阅读 | **只读预览**（语义/双区/证据/批注阅读） | 保留 |
| 元素信息 | 工具栏"信息" popover | 元素只读信息 | 替代原元素 hover 预览窗，样式复用窗口内容 |

规则：**元素不再弹悬浮窗**（信息收敛到工具栏 popover）；关系/段/区域/批注仍走 WindowManager；浏览态与编辑态都显示工具栏（浏览态只显示 信息/批注 等只读项，编辑态追加 编辑/定义/删除）；窗口与工具栏**不同时指向同一元素**。

## 4. 工具栏入口（按钮表）

24×24 按钮、真 `<button>`、`title` 中文提示、图标+可选数字角标；顺序按使用频率：

| 按钮 | 动作 | 模式 | 实现映射 |
|---|---|---|---|
| 信息 i | 打开只读信息 popover（kind/name/summary/tech/impl_status/evidence/双区） | 两态 | 复用 WindowManager 元素窗内容渲染，改为 popover |
| 批注 n | 打开"新增批注"表单（target=该元素；n=open+ack 数） | 两态 | `AnnotationController.openForm(target)` 重构；**移除左下 `#cvn-ann-add` 全局按钮** |
| 编辑 ✎ | 打开属性面板（名称/职责/技术/props/必填校验） | 仅编辑态 | 复用 `editor/schema` 声明驱动表单；v1 可先复用现有模态，P1 改右侧停靠面板 |
| 定义 ⓘ | 打开元素定义面板（§5） | 两态 | 新入口，读 `catalog.byKind[kind]` |
| 删除 🗑 | 暂存删除（引用阻断同现有 `deleteBlockers`，toast 原因，二次确认） | 仅编辑态 | 复用 `editor/commands.deleteOps` |
| 更多 ⋯ | popover：复制/副本、置顶置底（IC-2 占位）、在属性面板打开、复制 id | 按项可用 | 新 popover；危险项在最后 |

交互细则：按钮 `hover` 120ms 背景、`active` 轻微缩放；danger（删除）用 popover 内联二次确认（不用 `window.confirm`）；popover 打开时工具栏保持 pinned；Esc 先关 popover 再关工具栏；关闭后焦点回元素（元素 `tabindex="-1"` 代理焦点）。

## 5. 元素定义入口

**触发**：工具栏「定义」；列表项右键→"定义"（可选）。**内容**（只读表格）：kind、shape、required/requiredProps、propEnums、defaults、constraints、layer、projection；顶部**来源 badge**：`profile 内置 · <profileRef>`（v0 唯一来源）。**与 `covenant ns describe` 的关系**：面板是同一声明的浏览器只读镜像，**不在浏览器编辑声明**；footer 给"在 `.cvn.yaml`/命名空间文件中修改，或运行 `covenant ns describe` 查看"提示。

**v0/v1 边界**：v1 只读 + 跳转提示（避免 schema/写回大改）；"编辑元素定义"需 namespace/factory 契约与 gate 支持 → **Ask First**，不在本设计范围。
**数据缺口（仅记录，不改）**：`viewer-data.catalog` 目前只有 `profileRef/kinds/byKind`（`packages/web/src/shell/project.ts` 投影），`catalog.namespaces` 类型存在但未投影；namespace 自定义 kind 的来源标识需后续投影增补（不改 `.cvn.yaml` schema）。

## 6. 可访问性与现代交互（受 Modern Web Guidance 指导）

- **语义**：`<div role="toolbar" aria-label="元素操作" aria-controls="app-main">`；内部全部**真 `<button type="button">`**（禁止 div 当按钮）；图标按钮有 `aria-label`；pinned 用 `aria-pressed`；"更多"用 `aria-haspopup="menu" aria-expanded`；popover 用 `role="dialog"`/`menu` + `aria-labelledby`，关闭后焦点还原触发按钮。
- **触控目标**：24×24 CSS px（任务要求），按钮间 ≥4px；`@media (pointer: coarse)` 提升到 32–44px；hover 不是唯一通路（触屏点击元素=pin 工具栏）。
- **键盘**：工具栏 roving tabindex（←→ 移动、Enter/Space 激活、Home/End、Esc 关闭）；列表 ↑↓/Enter；放置模式键盘兜底：Enter=在当前视口中心放置、Esc 退出；焦点环 `:focus-visible` 2px 高对比 outline + 2px offset，不靠颜色/阴影。
- **反馈/动效（natural-interactions）**：hover/press 即时反馈 <100ms；工具栏从元素锚点展开（`transform-origin` 指向锚点，scale .96→1 + opacity 120ms）；`prefers-reduced-motion: reduce` 时仅保留 opacity、关闭缩放/位移；不做阻塞式动画。
- **降噪（content-first-noise-reduction）**：固定 chrome（顶/底工具条 + 图例 + 工具栏）面积 **≤12% 视口**；侧栏可折叠；次级动作全部进 popover（更多/定义）；编辑模式自动收起图例、侧栏可一键折叠，把面积让给画布。
- **工具提示**：先用 `title`；feature-detect 支持 Popover API/锚定定位时升级为 hint popover（不支持则保持 title）；所有图标按钮都有中文 tooltip。
- **播报**：`aria-live="polite"` 播报"放置模式/已放置 N 个/pending 数"，避免纯视觉反馈。

## 7. 与现有功能映射（入口收敛，不堆砌）

| 现有 UI | 处理 | 理由 |
|---|---|---|
| 侧栏 `#views`（27 图分组） | 顶部加「视图｜元素」tabs + 折叠按钮；浏览默认视图 | 一个侧栏承载两类列表，不新增左栏 |
| 顶部编辑栏 `.cvn-editor-bar` | 保留：编辑模式开关 / 撤销 / 重做 / pending / 导出；**移除**"新建"与"编辑已有…"下拉 | 创建改列表放置、编辑改工具栏，去重入口 |
| 底部 `#cvn-canvas-bar` | 保留缩放/复位/适合/自动整理；放置模式时文案替换为放置提示 | 不新增第二条底栏 |
| 图例 `#cvn-legend`（右下） | 保留；编辑模式自动折叠（可手动展开） | 让画布空间最大化 |
| 左下"新增批注" `#cvn-ann-add` | **移除**；入口改为工具栏"批注" | 用户要求批注入口进工具栏 |
| 元素悬浮窗（WindowManager 元素部分） | 元素 hover/click 不再开窗；信息进工具栏"信息" popover；关系/段/区域/批注窗保留 | 避免"一元素双浮层"；职责=预览 vs 操作 |
| 状态条 `#app-status` | 增加模式/放置/ pending 文案（live region） | 复用现有条，不新增 |
| 拖拽 pins（IC-1） | 不变；新元素放置也写同一 pins 路径 | 单一坐标/写回通道 |

**冲突清单（须 Lead/用户裁决）**：① 元素 hover 原"预览窗" vs 新"工具栏"——本设计取工具栏为元素唯一入口，预览窗让位给关系/区域/批注；② 入口重复（新建/新增批注/编辑已有）——统一收敛到列表+工具栏；③ Esc 分层（popover→pin→placing→选中）需一次定义并写进快捷键表；④ 固定 chrome 数量上限 12% 与图例默认展开冲突——编辑模式自动折叠。

## 8. 里程碑与验收

| 阶段 | 内容 | 可判定验收 |
|---|---|---|
| M1 列表骨架 | 侧栏 tabs/搜索/分组折叠/键盘；catalog 渲染 | jsdom：27 图切 tab 不丢视图、分组数=kind 组数、搜索过滤、↑↓/Enter；真实浏览器无回归 |
| M2 放置 | placing 状态机/ghost/落点换算/pending 双 op/连续放置/Esc | jsdom：pending=`add /elements/-` + `replace /views/.../pins/...`、唯一 id、撤销一次两 op 全消；真实浏览器：放 3 个元素、位置=点击世界坐标 ±2px |
| M3 工具栏核心 | hover 80ms 显示 / 离开 200ms 隐藏 / 桥接不闪 / 点击 pinned / 空白·Esc 隐藏 / 跟随视口与拖拽 / 翻边与 clamp / 与 WindowManager 边界 | jsdom fake clock 精确断言 80/200ms 与状态机；真实浏览器：缩放平移后工具栏与元素边误差 <3px、不遮元素；F12/F13 回归全绿 |
| M4 入口收敛 | 信息/批注/编辑/定义/删除/更多 popover；移除左下批注与"新建"；批注表单 target 正确 | jsdom：每个入口触发对应控制器/命令、删除引用拦截 toast、popover Esc/点外关；真实浏览器全流程 |
| M5 视觉与 a11y | 24px/焦点环/reduced-motion/对比度/aria-live/tooltip 升级/12% chrome 审计 | 可断言：按钮 min 24×24、`:focus-visible` 存在、`prefers-reduced-motion` 分支、axe/手工屏读检查；L5.5 真实浏览器 + 快照 `canvas-shell-v1` |
| 非目标 | 多选工具栏、关系工具栏、元素定义在线编辑、协作、schema 改动 | 均在后续 Ask First |

**关键不变量**（每阶段都要过）：单一坐标源（IC-1 viewport）、单一 pending/导出通道、元素只有一个操作入口、固定 chrome ≤12%、无 hover 也能完成全部操作（触屏/键盘）、无外部请求/单文件。
