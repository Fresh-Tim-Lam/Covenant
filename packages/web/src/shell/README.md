# shell（Node 侧模板 + 投影）

- 职责：`renderShell(data, options)` 生成单文件 HTML 骨架（27 图分组侧栏/静态 SVG section/最小切换/CSS/data/app bundle 插槽）；`project.ts` 把 DocView 投影成 viewer-data/v2；`load-docs.ts` 读取 examples/arch 文档（M1b-2 基线 27）；`group.ts` 复刻旧版侧栏分组规则。
- 依赖：`renderShell` 无 Node 内置模块/第三方依赖；`project.ts` 只 import `@covenant/core|layout|render`；`load-docs.ts` 用 `node:fs` 读取文档（Node 构建期）。
- 公共接口：`renderShell`、`ShellOptions`、`projectShellData(views)`、`loadShellData(root)`/`loadShellInputs(root)`、`docGroup`/`GROUP_ORDER`。
- 设计取舍：模板只拼装；SVG 直接复用 render 构建结果（离线、不重渲染）；侧栏按 group 排序、当前项高亮；切换只隐藏 section，交互留给 M2。
- 约束：浏览器 bundle 不 import 本目录 Node 文件；不修改 render/layout；不修改根 dist。
