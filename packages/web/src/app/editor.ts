/** M3a 声明驱动编辑器入口：表单/校验、pending 命令、撤销重做、patch 导出、UI 控制器。 */
export * from "./editor/schema";
export * from "./editor/validate";
export * from "./editor/commands";
export * from "./editor/form";
export { EditorController, type EditorOptions } from "./editor/ui";
