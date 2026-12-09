# editor（M3a 声明驱动编辑器）

- 职责：`schema.ts` 从 viewer-data catalog 生成表单字段/编辑值回填；`validate.ts` 做必填/枚举/id/引用轻量校验；`commands.ts` 生成 pending 命令（add/remove/replace）、撤销重做、导出 covenant/patch JSON；`form.ts` 渲染对话框控件；`ui.ts` 提供工具栏/弹窗/编辑模式控制器。
- 依赖：`../../contract/viewer-data`；测试仅额外 import `@covenant/patch` 的 `parsePatch` 做结构校验。
- 公共接口：`EditorController`、`formSpecFor`、`validateDraft`、`PendingStore`、`addOps`/`updateOps`/`deleteOps`、`exportPatch`。
- 设计取舍：只进 pending，不直接改 DATA/SVG；编辑已有实体只生成实际变化字段；删除二次确认且本地拦截被引用对象；patch header 对齐 CLI 的 `covenant/doc/base_rev/intent/ops`。
- 约束：不修改 render/layout/cli；不 build 根 dist；元素 name/summary/kind replace 与 frame remove 的 CLI gate 缺口在任务回报中显式列出，不伪装为已支持写回。
