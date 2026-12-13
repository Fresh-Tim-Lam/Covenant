/**
 * 写回审计（架构 §4：`.covenant/audit.jsonl` append-only，{ts,doc,actor,rev,opsDigest,summary,result}）。
 *
 * audit 失败不回滚已提交文件，而是进重试队列并可见（writer 负责状态）。
 */
import type { Actor } from "../types.js";
import type { FsPort } from "./fs.js";
import { auditPathOf } from "./fs.js";

export type AuditResult = "ok" | "conflict" | "error" | "recovery";

export interface AuditRecord {
  ts: string;
  doc: string;
  actor: Actor;
  rev: number;
  opsDigest: string;
  summary: string;
  result: AuditResult;
  /** 可选：失败码/恢复动作说明 */
  note?: string;
}

export function appendAudit(fs: FsPort, docPath: string, record: AuditRecord): string {
  const path = auditPathOf(docPath);
  fs.mkdirp(path.slice(0, path.length - "audit.jsonl".length));
  fs.appendText(path, `${JSON.stringify(record)}\n`);
  return path;
}

/** 写回重试队列中的审计记录：成功即出队，失败保留（可见状态由 writer 负责） */
export function flushAuditQueue(fs: FsPort, docPath: string, queue: AuditRecord[]): AuditRecord[] {
  const keep: AuditRecord[] = [];
  for (const record of queue) {
    try {
      appendAudit(fs, docPath, record);
    } catch {
      keep.push(record);
    }
  }
  return keep;
}

/** 读该文档最后一条审计的 rev；无审计文件返回 null（外部文档，不误报缺口） */
export function lastAuditRev(fs: FsPort, docPath: string, docId: string): number | null {
  const text = fs.readText(auditPathOf(docPath));
  if (text === null) return null;
  let last: number | null = null;
  for (const line of text.split("\n")) {
    if (!line.trim()) continue;
    try {
      const record = JSON.parse(line) as Partial<AuditRecord>;
      if (record.doc === docId && typeof record.rev === "number") last = record.rev;
    } catch {
      /* 坏行跳过：不因单行损坏阻塞恢复 */
    }
  }
  return last;
}
