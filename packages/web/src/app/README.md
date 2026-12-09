# app（浏览器入口 + M2 悬浮窗 + M3a 编辑器 + M4 图例/批注/CDV + IC-1 无限画布视口）

- 职责：读取 `window.__DATA__`；M2 悬浮窗/跟随；M3a 编辑器；M4 图例/批注/CDV/crossings/contact；IC-1 无限画布视口、自由拖拽与选中（`./canvas`）。
- 依赖：`../contract/viewer-data`、`./windows`、`./editor`、`./legend`、`./annotations`、`./cdv`、`./canvas`（纯 DOM，无框架、无运行时第三方依赖）。
- 公共接口：`bootApp()`；`WindowManager`、`EditorController`、`LegendController`、`AnnotationController`、`CdvController`、`CanvasController`。
- 设计取舍：窗口内容由 `WindowManager.decorate` 钩子追加 CDV/crossings/contact；contact 已有静态标记时运行时不重复绘制；无数据不插对应行。
- M5 修复：画布指针封印只在真实平移（>4px）后启动，纯点击不吞 click；frame-hit/contact-hit 等命中层不参与平移；段窗提供 Alt+点与「查看整条关系」按钮进入整边窗。
- IC-1：`screenToWorld/worldToScreen` 为唯一坐标入口；画布 SVG 取消 `max-width` 让视口矩阵成为唯一缩放源；首次打开/无保存视口自动适合内容，已有视口恢复；滚轮指针中心缩放 0.05–8、空格/中键平移、Ctrl+0/1、比例控件；默认自由画布，拖拽写 `replace /views/<id>/layout/pins/<id>` pending，Delete 删除；>300 元素启用 bbox 裁剪 + rAF 节流。
- 约束：不发外部请求、不 import `node:fs`/`@covenant/layout`/`@covenant/patch`；不修改旧 render/viewer。
