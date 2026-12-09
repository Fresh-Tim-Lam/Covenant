# app（浏览器入口 + M2 悬浮窗 + M3a 编辑器 + M4a 图例 + M4b 批注 + M4c+d CDV/crossings/contact）

- 职责：读取 `window.__DATA__`；M2 悬浮窗/跟随；M3a 编辑器；M4a 图例；M4b 批注；M4c+d 窗口内 CDV 双区、crossings 两向行与 contact 标记/语义（`./cdv`）。
- 依赖：`../contract/viewer-data`、`./windows`、`./editor`、`./legend`、`./annotations`、`./cdv`（纯 DOM，无框架、无运行时第三方依赖）。
- 公共接口：`bootApp()`；`WindowManager`、`EditorController`、`LegendController`、`AnnotationController`、`CdvController`。
- 设计取舍：窗口内容由 `WindowManager.decorate` 钩子追加 CDV/crossings/contact；contact 已有静态标记时运行时不重复绘制；无数据不插对应行。
- M5 修复：画布指针封印只在真实平移（>4px）后启动，纯点击不吞 click；frame-hit/contact-hit 等命中层不参与平移；段窗提供 Alt+点与「查看整条关系」按钮进入整边窗。
- 约束：不发外部请求、不 import `node:fs`/`@covenant/layout`/`@covenant/patch`；不修改旧 render/viewer。
