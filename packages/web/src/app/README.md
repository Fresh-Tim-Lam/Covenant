# app（飞书画板壳 + M2 悬浮窗 + M3a 编辑器 + M4 图例/批注/CDV + IC-1 无限画布）

- 职责：读取 `window.__DATA__`；飞书式壳（顶部工作条/视图·元素 tabs/元素列表/放置/悬浮工具栏/定义面板，`./chrome`/`./placing`/`./toolbar`）；M2 悬浮窗；M3a 编辑器；M4 图例/批注/CDV；IC-1 无限画布视口（`./canvas`）。
- 依赖：`../contract/viewer-data`、`./windows`、`./editor`、`./legend`、`./annotations`、`./cdv`、`./canvas`、`./chrome`、`./toolbar`、`./placing`（纯 DOM，无框架、无运行时第三方依赖）。
- 公共接口：`bootApp()`；`WindowManager`、`EditorController`、`LegendController`、`AnnotationController`、`CdvController`、`CanvasController`、`ChromeController`、`NodeToolbar`、`PlacingController`。
- 视觉：`app.css` 的 `:root` 视觉令牌（颜色/间距/圆角/elevation/字号/焦点环/动效）为唯一来源；`renderShell` DEFAULT_CSS 内置同一令牌；组件只消费 token。
- 交互：列表选 kind → ghost → 画布点击 → 单条 pending（add + replace pins）；工具栏 hover 80ms/leave 200ms/pinned，6 按钮（信息/批注/编辑/定义/删除/更多）；旧左下批注按钮与编辑栏新建/下拉入口已移除。
- IC-1：`screenToWorld/worldToScreen` 唯一坐标入口；画布 SVG 取消 `max-width`；首次无保存视口自动适合，已有视口恢复；Ctrl+0/1、滚轮指针中心缩放、空格/中键平移；拖拽写 `replace /views/<id>/layout/pins/<id>`；>300 元素启用 bbox 裁剪 + rAF 节流。
- 约束：不发外部请求、不 import `node:fs`/`@covenant/layout`/`@covenant/patch`；不修改旧 render/viewer。
