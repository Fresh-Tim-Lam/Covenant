# app（浏览器入口 + M2 悬浮窗 + M3a 编辑器 + M4a 图例）

- 职责：读取 `window.__DATA__`，渲染状态行；M2 启用悬浮窗/跟随；M3a 启用声明驱动编辑器；M4a 渲染右下角可折叠图例（`./legend`）。
- 依赖：`../contract/viewer-data`、`./windows`、`./editor`、`./legend`（纯 DOM，无框架、无运行时第三方依赖）。
- 公共接口：`bootApp()`；`./windows` 导出 `WindowManager`；`./editor` 导出 `EditorController`；`./legend` 导出 `LegendController`/`renderLegend`。
- 设计取舍：图例条目来自当前文档 legend（构建期投影 shape/dash）；折叠状态存 `covenant:viewer:legend`；无 legend 不插入容器。
- 约束：不发外部请求、不 import `node:fs`/`@covenant/layout`/`@covenant/patch`；不修改旧 render/viewer。
