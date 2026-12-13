/**
 * L3 命令 / 写回共享类型与错误码（P0-3 原型）。
 *
 * 分层：L3 可 import L2（core graph）与 L1 类型（board-engine，type-only）；
 * 本文件不碰文件系统、不 import 上层（web/render）。
 */
import type { Finding } from "../../core/src/types.js";
import type { GraphDoc } from "../../core/src/graph/index.js";
import type { BoardSceneData } from "../../board-engine/src/types.js";

/** 写回 actor：UI 命令 / agent（先过 patch-check）/ CLI（Q13） */
export type Actor = "ui" | "agent" | "cli";

/** 写回状态机（失败必须可见；禁止"写成功但审计失败"静默） */
export type AutoSaveState = "idle" | "saving" | "retry-queued" | "error" | "conflict";

/** 架构 §4 的 E_* 错误码（映射 UI toast / CLI 退出码 / 审计结果） */
export const ERROR_CODES = {
  locked: "E_LOCKED",
  conflict: "E_CONFLICT",
  validate: "E_VALIDATE",
  write: "E_WRITE",
  backup: "E_BACKUP",
  audit: "E_AUDIT",
  noDoc: "E_NO_DOC",
  rev: "E_REV",
  io: "E_IO",
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];

/** L3 finding（level=L3；code 直接用 E_* 以便 UI/CLI 分支） */
export function commandFinding(code: ErrorCode, message: string, fixHint?: string): Finding {
  return { code, level: "L3", severity: "error", message, fixHint };
}

/** 命令上下文（创建命令时由总线注入） */
export interface CommandContext {
  docId: string;
  baseRev: number;
  actor: Actor;
}

/**
 * 命令契约（架构 §4）：只改 L1 scene；`invert()` 产生反向命令走同一总线。
 * 注意：命令实例是**一次性**的——`apply` 会捕获撤销所需快照，`invert()` 依赖该捕获。
 */
export interface Command {
  id: string;
  kind: string;
  docId: string;
  baseRev: number;
  actor: Actor;
  summary: string;
  apply(scene: BoardSceneData): BoardSceneData;
  invert(): Command;
}

export interface CommandResult {
  ok: boolean;
  rev: number;
  scene: BoardSceneData;
  findings: Finding[];
  /** 本次命令改动的节点 id（批量 = 并集） */
  changed: string[];
}

/** 一次写回请求：doc.meta.rev 是编辑器加载时的 base rev，写回时 +1 */
export interface WriteRequest {
  doc: GraphDoc;
  actor: Actor;
  summary: string;
  /** 操作摘要（审计用；缺省用 summary 的哈希） */
  opsDigest?: string;
}

export interface WriteReceipt {
  ok: boolean;
  code?: ErrorCode;
  state: AutoSaveState;
  rev?: number;
  backupPath?: string;
  auditPath?: string;
  conflictPath?: string;
  findings: Finding[];
  /** 本次尝试次数（含重试） */
  attempts: number;
}

/** 解除引用：让 board-engine 只作为 type-only 依赖被检查 */
export type { BoardSceneData };
