/**
 * 启动崩溃恢复（架构 §4 recover.ts）：
 *   - 陈旧锁：释放并出报告；活锁：报告 lock-active 并跳过破坏性清理；
 *   - tmp 残留：清理（进程中断时 rename 未完成；不静默当成已提交）；
 *   - 主文件缺失/非法：用最新有效备份恢复；
 *   - 审计缺口：主 rev > 最后审计 rev → 补写 recovery 审计；
 *   - rev 单调异常：备份 rev 高于主 rev → 报告（不自动回滚）。
 *
 * 只读 + 有限修复，不创建新写点类型以外的东西；所有动作进 RecoveryReport。
 */
import { basename, dirname } from "node:path";
import { parseGraph } from "../../../core/src/graph/index.js";
import type { GraphDoc } from "../../../core/src/graph/index.js";
import type { FsPort } from "./fs.js";
import { lockPathOf } from "./fs.js";
import { acquireLock } from "./lock.js";
import { lastAuditRev, appendAudit } from "./audit.js";
import { join } from "node:path";
import { sidecarDir } from "./fs.js";

export type RecoveryActionKind =
  | "lock-released"
  | "lock-active"
  | "tmp-cleaned"
  | "backup-restored"
  | "audit-gap"
  | "rev-anomaly"
  | "main-invalid";

export interface RecoveryAction {
  kind: RecoveryActionKind;
  path: string;
  detail: string;
}

export interface RecoveryReport {
  actions: RecoveryAction[];
  doc?: GraphDoc;
  mainText?: string;
}

export interface RecoveryOptions {
  docId?: string;
  staleMs?: number;
  now?: () => number;
}

/** 列出所有文档备份（新→旧；主文件损坏时不知道 docId，按目录全量找） */
function allBackups(fs: FsPort, docPath: string): string[] {
  const root = join(sidecarDir(docPath), "backups");
  const files: string[] = [];
  for (const dirName of fs.readdir(root)) {
    for (const name of fs.readdir(join(root, dirName))) {
      if (name.endsWith(".cvn.yaml")) files.push(join(root, dirName, name));
    }
  }
  return files.sort().reverse();
}

function parse(text: string, file: string): GraphDoc | undefined {
  const result = parseGraph(text, file);
  return result.doc && result.findings.every((f) => f.severity !== "error") ? result.doc : undefined;
}

export function recover(fs: FsPort, docPath: string, options: RecoveryOptions = {}): RecoveryReport {
  const actions: RecoveryAction[] = [];
  const now = options.now?.() ?? Date.now();
  void options.docId;

  // 1) 锁：活跃则跳过后面的破坏性清理；陈旧则释放
  let lockActive = false;
  const attempt = acquireLock(fs, lockPathOf(docPath), { staleMs: options.staleMs, now: () => now });
  if (attempt.lock) {
    attempt.lock.release();
    if (attempt.staleReleased) {
      actions.push({ kind: "lock-released", path: attempt.lock.path, detail: "启动检测到陈旧锁，已释放" });
    }
  } else if (attempt.error === "busy") {
    lockActive = true;
    actions.push({ kind: "lock-active", path: lockPathOf(docPath), detail: "检测到活锁，跳过 tmp 清理（可能有其它写回进程）" });
  }

  // 2) tmp 残留（仅当无活锁）
  if (!lockActive) {
    const dir = dirname(docPath);
    const prefix = `${basename(docPath)}.tmp-`;
    for (const name of fs.readdir(dir)) {
      if (!name.startsWith(prefix)) continue;
      const path = `${dir}/${name}`;
      fs.remove(path);
      actions.push({ kind: "tmp-cleaned", path, detail: "进程中断残留的 tmp 已清理（原文件未改动）" });
    }
  }

  // 3) 主文件 + 备份
  let mainText = fs.readText(docPath);
  let doc = mainText ? parse(mainText, docPath) : undefined;
  const backups = allBackups(fs, docPath);
  if (!doc) {
    if (mainText) actions.push({ kind: "main-invalid", path: docPath, detail: "主文件无法解析" });
    for (const backup of backups) {
      const text = fs.readText(backup);
      const parsed = text ? parse(text, backup) : undefined;
      if (!parsed || text === null) continue;
      fs.writeText(docPath, text);
      mainText = text;
      doc = parsed;
      actions.push({ kind: "backup-restored", path: backup, detail: "主文件缺失/非法，已用最新有效备份恢复" });
      break;
    }
  }

  // 4) 审计缺口补写
  if (doc) {
    const last = lastAuditRev(fs, docPath, doc.id);
    const rev = doc.meta.rev ?? 0;
    if (last !== null && rev > last) {
      appendAudit(fs, docPath, {
        ts: new Date(now).toISOString(),
        doc: doc.id,
        actor: "cli",
        rev,
        opsDigest: "recovery",
        summary: "启动恢复：补写审计缺口",
        result: "recovery",
        note: `lastAuditRev=${last} mainRev=${rev}`,
      });
      actions.push({ kind: "audit-gap", path: docPath, detail: `审计缺口补齐（${last} → ${rev}）` });
    }
  }

  // 5) rev 单调异常（只报告）
  if (doc && backups.length > 0) {
    const latest = backups[0]!;
    const latestRev = Number(basename(latest).split("-")[0]);
    if (Number.isFinite(latestRev) && latestRev > (doc.meta.rev ?? 0)) {
      actions.push({ kind: "rev-anomaly", path: latest, detail: `备份 rev ${latestRev} 高于主文件 rev ${doc.meta.rev ?? 0}` });
    }
  }

  return { actions, doc, mainText: mainText ?? undefined };
}
