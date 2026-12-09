# shell（Node 侧 HTML 模板）

- 职责：`renderShell(data, options)` 生成最小单文件 HTML 骨架（CSS、侧栏、`#app`、内联 data、app bundle 插槽）。
- 依赖：无 Node 内置模块、无运行时第三方依赖；data/CSS/bundle 由调用方传入。
- 公共接口：`renderShell`、`ShellOptions`。
- 设计取舍：模板只拼装、不读文件系统；JSON 做 `</script>` 转义；CSP 保持无外部请求。
- 约束：不 import `node:fs`/`@covenant/layout`/`@covenant/patch`；不修改静态 SVG。
