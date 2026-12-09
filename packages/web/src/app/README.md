# app（浏览器入口空壳）

- 职责：M1a 空壳——读取 `window.__DATA__`，在 `#app-main` 显示「骨架就绪」与 v2 数据版本/图数。
- 依赖：仅 `../contract/viewer-data`；无框架、无运行时第三方依赖。
- 公共接口：`bootApp()`；浏览器自动在 DOMContentLoaded/readyState 后 boot。
- 设计取舍：先验证 shell+esbuild 打包链；数据只读，后续里程碑接 store/视图/编辑器。
- 约束：不发外部请求、不 import `node:fs`/`@covenant/layout`/`@covenant/patch`。
