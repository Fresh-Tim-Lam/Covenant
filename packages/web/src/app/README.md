# app（浏览器入口 + M2 悬浮窗 + M3a 编辑器 + M4a 图例 + M4b 批注）

- 职责：读取 `window.__DATA__`，渲染状态行；M2 启用悬浮窗/跟随；M3a 启用声明驱动编辑器；M4a 渲染可折叠图例；M4b 渲染批注角标、查看窗与新增批注（`./annotations`）。
- 依赖：`../contract/viewer-data`、`./windows`、`./editor`、`./legend`、`./annotations`（纯 DOM，无框架、无运行时第三方依赖）。
- 公共接口：`bootApp()`；`./windows` 导出 `WindowManager`；`./editor` 导出 `EditorController`；`./legend` 导出 `LegendController`；`./annotations` 导出 `AnnotationController`。
- 设计取舍：批注角标计数来自构建期 `annotationCounts`；新增批注只进编辑器 pending，导出 `add /annotations/-`；无批注不插入角标组。
- 约束：不发外部请求、不 import `node:fs`/`@covenant/layout`/`@covenant/patch`；不修改旧 render/viewer。
