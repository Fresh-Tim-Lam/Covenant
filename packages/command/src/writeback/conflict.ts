/**
 * 冲突稿（架构 §4：冲突不覆盖、不自动 merge；写 `<base>.conflict.<ts>.cvn.yaml` + 回调提示）。
 */
import type { Finding } from "../../../core/src/types.js";
import type { Actor } from "../types.js";
import { ERROR_CODES, commandFinding } from "../types.js";
import type { FsPort } from "./fs.js";
import { conflictPathOf, stampOf } from "./fs.js";
import type { AuditRecord } from "./audit.js";

export interface ConflictDraft {
  path: string;
  stamp: string;
}

/** 把"本应写入的候选文本"落成冲突稿；返回稿路径供 UI/CLI toast 与审计记录 */
export function writeConflictDraft(fs: FsPort, docPath: string, candidateText: string, nowMs = Date.now()): ConflictDraft {
  const stamp = stampOf(nowMs);
  const path = conflictPathOf(docPath, stamp);
  fs.writeText(path, candidateText);
  return { path, stamp };
}

export interface ConflictContext {
  docId: string;
  actor: Actor;
  baseRev: number;
  opsDigest: string;
  summary: string;
}

export interface ConflictResolution {
  conflictPath?: string;
  finding: Finding;
  record: AuditRecord;
}

/** 冲突统一处置：写冲突稿 + 生成可见 finding + 生成审计记录（不覆盖原文件） */
export function recordConflict(
  fs: FsPort,
  docPath: string,
  candidateText: string,
  reason: "rev" | "external",
  ctx: ConflictContext,
  nowMs = Date.now(),
): ConflictResolution {
  let conflictPath: string | undefined;
  try {
    conflictPath = writeConflictDraft(fs, docPath, candidateText, nowMs).path;
  } catch {
    /* 冲突稿写失败也要可见：finding 里说明 */
  }
  const message = reason === "rev" ? "rev CAS 不匹配（磁盘已被其它写回更新）" : "检测到外部修改（sha 不匹配）";
  const finding = commandFinding(ERROR_CODES.conflict, `${message}；已写冲突稿，未覆盖原文件`, conflictPath ?? "冲突稿写入失败");
  const record: AuditRecord = {
    ts: new Date(nowMs).toISOString(),
    doc: ctx.docId,
    actor: ctx.actor,
    rev: ctx.baseRev,
    opsDigest: ctx.opsDigest,
    summary: `conflict: ${ctx.summary}`,
    result: "conflict",
    note: finding.message,
  };
  return { conflictPath, finding, record };
}
