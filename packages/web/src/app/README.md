# app（浏览器入口 + M2 悬浮窗 + M3a 编辑器）

- 职责：读取 `window.__DATA__`，渲染状态行；M2 在 27 图页面启用悬浮窗/引导线/拖拽/钉住与画布跟随；M3a 启用声明驱动编辑器（`./editor`）。
- 依赖：`../contract/viewer-data`、`./windows`、`./editor`（纯 DOM，无框架、无运行时第三方依赖）。
- 公共接口：`bootApp()`；浏览器自动 boot；`./windows` 导出 `WindowManager` 与几何函数；`./editor` 导出 `EditorController`/表单/命令函数。
- 设计取舍：窗口内容用 kind/summary 占位，完整 inspector 留给后续；编辑器只进 pending，导出 patch 供 CLI；画布缩放用 CSS transform + `getScreenCTM` 计算锚点。
- 约束：不发外部请求、不 import `node:fs`/`@covenant/layout`/`@covenant/patch`；不修改旧 render/viewer。
