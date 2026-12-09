# F12/F13 适配飞书画板新界面回归 + 快照更新（task-76）

> **日期**：2026-12-09　**执行者**：interaction-owner　**只读验收**（未改 `packages/*`；未跑 `build:html`，根 `dist/covenant.html` mtime 保持 12-08 23:51:51；未 commit/push）。
> **被测页面**：`dist/covenant-web.html`（task-75 `dbfb5ac` 重建，1,224,484 B，dist sha256 `df6f9821…`，27 图，单文件无外部请求；Edge 158.0.4370.61 headless 1280×720）。
> **产物**：`scripts/interaction/feature12-web.json`（重写 133 步）、`scripts/interaction/feature13-canvas.json`（更新 99 步）、`scripts/interaction/boardshell-defects.json`（缺陷复现 24 步）、快照 `docs/audits/snapshots/{web-m5,canvas-ic1}/`、报告 `docs/audits/interaction/{feature12-web,feature13-canvas,boardshell-defects}/report.json`。

## 1. 结果

| 剧本 | 结果 | consoleErrors |
|---|---|---|
| F12 新界面（27 图/侧栏 tabs/图例/工具栏/批注/属性面板/放置/双区/区域窗/段窗/切图刷新） | **133/133 通过** | 0 |
| F13 无限画布（缩放/平移/选中/拖拽 pins/DELETE/导出/工具栏浮层/切图复位） | **99/99 通过** | 0 |
| boardshell-defects（缺陷复现，页面错误即证据） | 24/24 步骤通过 | **1（TypeError，见 D2）** |

**快照**：`web-m5`（133 步，137 文件 ≈12.7 MB）与 `canvas-ic1`（99 步，103 文件 ≈9.3 MB）以新界面重跑后 `--accept` 更新（人工确认差异=界面变化：旧入口/元素窗已移除、新增工作条/tabs/工具栏/放置），随后 `--replay` 两者均 **identical，退出码 0**（差异 0；截图哈希变化 2/3 仅记录，PNG 非确定性不判失败）。
复跑：`node scripts/interaction/run.mjs scripts/interaction/feature12-web.json [--replay web-m5]`；F13 同理（`--replay canvas-ic1`）；缺陷复现 `node scripts/interaction/run.mjs scripts/interaction/boardshell-defects.json`。

## 2. 剧本适配内容

**F12 重写（保留覆盖 + 新路径）**：27 图/唯一可见/CSP/无外部请求；工作条标题随图更新；侧栏「视图｜元素」tabs + 元素列表按 catalog kind 分组 + 搜索过滤；图例条目/形状线型/折叠展开；区域窗（frame-hit+crossings）与段窗（边中点→关系段）保留；**悬浮工具栏**改测 hover 80ms 显示/leave 200ms 隐藏/点击钉住/点空白与 Esc 消失；**批注**改走工具栏「批注」（自动带入目标 e.html，保存进 pending）；**编辑**改走工具栏「更多→属性面板」（回填 id/kind/name、保存、撤销/重做）；**新建**改走元素列表选 kind（process）→ 画布点击放置 → 单条 pending（`add /elements/-` + `replace /views/v.main/layout/pins/<id>`）→ 导出、Esc 退出、连续放置；双区数据断言保留（元素窗 DOM 内 `设计意图/实现投影` 行）；切图后窗口/引导线/角标/热区/contact/pending/工具栏/放置零残留，图例与 tabs 复位。
> 注：区域窗/段窗用例安排在工具栏首次出现**之前**执行——因缺陷 D1（工具栏 hidden 失效并拦截点击）会吞掉 frame-hit 点击。

**F13 更新（画布行为未回归）**：滚轮指针中心缩放（锚点漂移 <1.5px）、Ctrl+0/Ctrl+1、空格平移（+120/+60 精确）、选中框、拖拽→pins、DELETE→pending、导出 `replace …layout/pins/…` 与 `remove /elements/…`、切新图视口复位/回访记忆，全部在新壳下通过；⑩ 浮层段更新为「关系/段悬浮窗缩放 + 元素工具栏钉住后缩放/平移仍锚在元素上方（误差 <6px）」，并用重载消除上个文档的窗口残留干扰。

## 3. 缺陷清单（真实缺陷，未改 `packages/web`，报 Lead）

| ID | 级别 | 现象与证据 |
|---|---|---|
| **D1** | **P0** | **悬浮工具栏隐藏失效**：`#cvn-node-toolbar` 的 CSS `display:flex` 覆盖了 `[hidden]`。F12 步 49/54、F13 步 64/80 实测：`hiddenAttr:true` 但 `computedDisplay:"flex"`、`stillHitTestable:true`（隐藏后仍可见/可点）。实测点击区域边界命中的是 `BUTTON.cvn-tool-btn`（工具栏按钮），**区域窗无法打开**；因此不可见态会拦截画布点击。修复建议：`#cvn-node-toolbar[hidden]{display:none !important}`（或隐藏时移除 display）。 |
| **D2** | **P1** | **编辑模式切换抛 TypeError**：首次点击工作条「编辑」→ 页面错误 `Cannot read properties of null (reading 'classList')`（`editor.toggleEdit` 仍操作已移除的 `.cvn-edit-toggle`）；UI 仍停留浏览态（`editPressed:false`、元素 tab 未显示），但 `editor.editMode` 已被置脏；第二次点击才切到编辑态（`editPressed:true`）。后果：工具栏「编辑/删除」按钮不可达。证据：`boardshell-defects` report `consoleErrors[0]` + D2a/D2b。修复建议：`toggleEdit` 移除对已删按钮的引用，模式 UI 由 workbar 唯一驱动。 |
| **D3** | **P1** | **双区（设计意图/实现投影）UI 入口丢失**：`app.css` 将元素悬浮窗 `display:none`；双区数据仍在隐藏窗 DOM 中（`设计意图/实现投影` 行存在），但工具栏「信息」popover 未承载双区（`hasDualZone:false`，仅 kind/summary/tech/impl_status/evidence）→ 用户无处查看双区。证据：F12 步 83/88 + defects D3a/D3b。修复建议：信息 popover 复用 `CdvController.decorateWindow` 的双区 HTML；或保留可展开的只读元素窗。 |
| **D4** | **P2** | **隐藏元素窗遗留引导线**：元素窗 `display:none`（可见元素窗 0）时 `#cvn-guides line` 仍为 1（F12 步 49、F13 步 64、defects D4），可能出现指向不可见窗的引导线。建议元素窗隐藏时同步不生成/清理对应 guide。 |
| **D5** | **P2** | **hover 夺焦**：鼠标悬停显示工具栏时 `show()` 无条件 `focus()` 到 `info` 按钮（defects 实测 `activeElement:"info"`），会打断键盘/屏读焦点流。建议仅点击/键盘触发时聚焦。 |

**未发现回归**：画布缩放/平移/拖拽/pins/导出、元素放置、工具栏批注、属性面板、图例、区域/段窗、跨边界、切图刷新均通过。

## 4. 边界

只写 `scripts/interaction` + `docs/audits/interaction` + `docs/audits/snapshots`；未改 `packages/*`、未构建根 dist、未 commit/push；L6 用户人验未做（建议用户重点点检 D1：先悬停元素再点区域边界/画布空白；以及「编辑」按钮首次点击、双区入口）。
