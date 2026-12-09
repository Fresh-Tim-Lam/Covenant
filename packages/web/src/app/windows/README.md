# windows（M2 悬浮窗）

- 职责：`manager.ts` 是 W1–W12 状态机（悬停/点击/钉住/多窗/引导线/拖拽/生命周期）；`geometry.ts` 是锚点、避让、跟随、夹取纯函数；`view.ts` 生成窗口壳/内容/引导线/段热区；`dom.ts` 负责坐标、拖拽和窗口内事件；`color.ts`/`hit.ts` 是配色与目标识别辅助。
- 依赖：仅浏览器 DOM 与 `../../contract/viewer-data`；不 import layout/patch/node。
- 公共接口：`WindowManager`、`WindowManagerOptions`、`HOVER_CLOSE_MS`、`WINDOW_PALETTE`、`anchorUser`、`placeAvoiding`、`followPosition` 等（经 `../windows.ts` 导出）。
- 设计取舍：窗口统一动态创建（无旧 `#inspector` 复用）；引导线用独立 SVG 覆盖层；增强项为打开避让 + 画布变换后窗口本体跟随。
- 约束：不修改旧 render/viewer；不 build 根 dist；W8 拖拽保持不钳制画布。
