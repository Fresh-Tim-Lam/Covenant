# @covenant/web（前端骨架 M1a）

新前端运行时包：Node 侧 shell 模板 + 浏览器侧 app 空壳 + `viewer-data/v2` 契约。
不接 CLI、不改 `packages/render` 的静态 SVG 或现有 dist（M1b 由 iface-owner 接入）。

## 职责

- `src/contract/`：`covenant/viewer-data/v2` 类型、版本与最小守卫（浏览器/Node 共享）。
- `src/shell/`：`renderShell(data, options)` 生成最小单文件 HTML（CSS/侧栏/app 容器/内联数据 + app bundle）。
- `src/app/`：浏览器入口、M2 悬浮窗（`windows/`）、M3a 编辑器（`editor/`）、M4a 图例（`legend.ts`）、M4b 批注（`annotations.ts`）与 M4c+d CDV/crossings/contact（`cdv.ts`），无框架、无外部请求。
- `scripts/`：esbuild 构建 app bundle（`dist/app.js` + `dist/app.css`）与 shell+app 内联单文件（`.tmp/web-single.html`）。

## 依赖

- 运行时零第三方依赖。
- `devDependencies: esbuild`（仅构建脚本使用）。
- 禁止 runtime import `node:fs`、`@covenant/layout`、`@covenant/patch`（`src/runtime-boundary.test.ts` 守护）。

## 公共接口

- `@covenant/web/shell`：`renderShell(data: unknown, options?: { appScript?: string; appCss?: string; title?: string }): string`
- `@covenant/web/project`：`projectShellData(views)`（DocView → viewer-data/v2）与 `loadShellData(root)`（examples/arch，M1b-2 基线 27 图）。
- `@covenant/web/app`：浏览器入口（`bootApp()` + 自动 boot）。
- `@covenant/web/contract`：`VIEWER_DATA_VERSION`、`ViewerData`/`ViewerDoc` 等类型、`isViewerData`、`emptyViewerData`。
- 包脚本：`pnpm --filter @covenant/web build` / `pnpm --filter @covenant/web build:single`。

## 设计取舍

- 新包独立于 `packages/render`：render 保持构建期纯 SVG/黄金基线，浏览器 target 与依赖边界分离。
- 无框架、纯 TS：M1 只做骨架与契约，后续里程碑按模块补 store/DOM。
- shell 与 app 分离：CLI 只调用 Node 模板；浏览器代码由 esbuild 打包，单文件离线可开。
- 单文件构建通过 esbuild 临时打包 shell 复用模板，不复制模板字符串。

## 约束

- 不修改 `dist/**`（本包产物在 `packages/web/dist` 与仓库根 `.tmp/`，均 gitignore）。
- 契约字段全部可选兼容旧数据；运行时只读 `window.__DATA__`。
- 文件粒度：源码 ≤300 行、测试 ≤400 行；本包 src 子目录各带 README。
