/**
 * @covenant/command barrel（P0-3）：命令总线 / 适配 / 写回。
 */
export * from "./types.js";
export { CommandBus } from "./bus.js";
export type { CommandBusOptions } from "./bus.js";
export * from "./commands.js";
export { fromDoc, toDoc, nodeTypeOf } from "./adapter/graph-scene.js";
export { AutoSaver } from "./writeback/writer.js";
export type { AutoSaverOptions } from "./writeback/writer.js";
export { recover } from "./writeback/recover.js";
export type { RecoveryAction, RecoveryReport } from "./writeback/recover.js";
export { nodeFs } from "./writeback/fs.js";
export type { FsPort } from "./writeback/fs.js";
