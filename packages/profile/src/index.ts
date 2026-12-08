/**
 * @covenant/profile barrel（仅 re-export，不写业务逻辑）。
 *
 * 2026-12-08 由 921 行单文件拆分（AGENTS L12 / E1 教训）：
 *   types（类型）/ cycle（环检测）/ c4 / dfd / er / flowchart / sequence /
 *   state / deployment / graph / mixed / kernel（注册表）/ catalog（元素工厂投影）。
 * 公开 API 与拆分前一致；catalog 为再导出（task-37：viewer 改从包名导入，替代相对路径）。
 */
export * from "./types";
export * from "./c4";
export * from "./dfd";
export * from "./er";
export * from "./flowchart";
export * from "./sequence";
export * from "./state";
export * from "./deployment";
export * from "./graph";
export * from "./mixed";
export * from "./kernel";
export * from "./catalog";
