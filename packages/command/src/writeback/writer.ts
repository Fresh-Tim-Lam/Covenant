/**
 * AutoSaver：自动写回原型（架构 §4 写回管线 + R2 事务顺序）。
 *
 * 400ms 去抖 → 锁 → rev/sha CAS → backup → tmp+fsync → rename（提交点）→ audit。
 * 失败可见：backup/tmp/rename 失败 → E_BACKUP/E_WRITE + retry-queued（有限重试）；
 * audit 失败不回滚已提交文件 → ok(E_AUDIT) + retry-queued + onError；rev/sha 冲突 → 冲突稿 + E_CONFLICT。
 */
import { dirname } from "node:path";
import { parseGraph, serializeGraph } from "../../../core/src/graph/index.js";
import type { GraphDoc } from "../../../core/src/graph/index.js";
import type { Finding } from "../../../core/src/types.js";
import type { Actor, AutoSaveState, ErrorCode, WriteReceipt, WriteRequest } from "../types.js";
import { ERROR_CODES, commandFinding } from "../types.js";
import type { FsPort } from "./fs.js";
import { lockPathOf, nodeFs, sha256Text, stampOf, tmpPathOf } from "./fs.js";
import { acquireLock, type LockHandle } from "./lock.js";
import { checkCas, revOf } from "./rev-cas.js";
import { backupDoc } from "./backup.js";
import { appendAudit, flushAuditQueue, type AuditRecord } from "./audit.js";
import { recordConflict } from "./conflict.js";
import { recover, type RecoveryReport } from "./recover.js";

export interface AutoSaverOptions {
  docPath: string;
  actor?: Actor;
  debounceMs?: number;
  maxBackups?: number;
  maxRetries?: number;
  retryDelayMs?: number;
  lockStaleMs?: number;
  fs?: FsPort;
  now?: () => number;
  recoverOnOpen?: boolean;
  onState?: (state: AutoSaveState, receipt?: WriteReceipt) => void;
  onError?: (finding: Finding, receipt: WriteReceipt) => void;
  onConflict?: (path: string, receipt: WriteReceipt) => void;
}

interface Pending {
  doc: GraphDoc;
  summary: string;
  opsDigest: string;
}

const DEFAULT_DEBOUNCE = 400;

export class AutoSaver {
  readonly docPath: string;
  private readonly actor: Actor;
  private readonly fs: FsPort;
  private readonly now: () => number;
  private readonly opts: AutoSaverOptions;
  private stateData: AutoSaveState = "idle";
  private loaded: GraphDoc | null = null;
  private baseRev = 0;
  private baseSha = "";
  private pending: Pending | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private attempts = 0;
  private auditQueue: AuditRecord[] = [];
  private recovery: RecoveryReport | null = null;
  private lastReceipt: WriteReceipt | null = null;

  constructor(options: AutoSaverOptions) {
    this.docPath = options.docPath;
    this.actor = options.actor ?? "ui";
    this.fs = options.fs ?? nodeFs;
    this.now = options.now ?? (() => Date.now());
    this.opts = options;
  }
  get state(): AutoSaveState {
    return this.stateData;
  }
  get recoveryReport(): RecoveryReport | null {
    return this.recovery;
  }
  get last(): WriteReceipt | null {
    return this.lastReceipt;
  }
  /** 启动：崩溃恢复 → 读主文档 → 建立 base rev/sha */
  open(): WriteReceipt {
    if (this.opts.recoverOnOpen !== false) {
      this.recovery = recover(this.fs, this.docPath, { staleMs: this.opts.lockStaleMs, now: this.now });
    }
    const text = this.fs.readText(this.docPath);
    if (text === null) {
      const receipt = this.finish({ ok: false, code: ERROR_CODES.noDoc, state: "error", attempts: 0, findings: [commandFinding(ERROR_CODES.noDoc, `文档不存在：${this.docPath}`)] });
      this.setState("error", receipt);
      return receipt;
    }
    const parsed = parseGraph(text, this.docPath);
    const invalid = parsed.findings.filter((f) => f.severity === "error");
    if (!parsed.doc || invalid.length > 0) {
      const receipt = this.finish({ ok: false, code: ERROR_CODES.validate, state: "error", attempts: 0, findings: [commandFinding(ERROR_CODES.validate, "主文档校验失败，拒绝写回", invalid[0]?.message), ...invalid] });
      this.setState("error", receipt);
      return receipt;
    }
    this.loaded = parsed.doc;
    this.baseRev = revOf(parsed.doc);
    this.baseSha = sha256Text(text);
    const receipt = this.finish({ ok: true, state: "idle", rev: this.baseRev, attempts: 0, findings: [] });
    this.setState("idle", receipt);
    return receipt;
  }
  /** 提交（去抖）：同一窗口只写最后一次 */
  submit(request: WriteRequest): void {
    this.pending = {
      doc: request.doc,
      summary: request.summary,
      opsDigest: request.opsDigest ?? sha256Text(request.summary).slice(0, 16),
    };
    if (this.timer) clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.timer = null;
      this.runSave();
    }, this.opts.debounceMs ?? DEFAULT_DEBOUNCE);
  }
  /** 立即写回（测试/退出前 flush） */
  flush(): WriteReceipt {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    return this.runSave();
  }
  /** 重试队列入口：重试挂起文档 / 补写审计；无待办返回 null */
  retryNow(): WriteReceipt | null {
    if (!this.pending && this.auditQueue.length === 0) return null;
    return this.runSave();
  }

  dispose(): void {
    if (this.timer) clearTimeout(this.timer);
    if (this.retryTimer) clearTimeout(this.retryTimer);
    this.timer = null;
    this.retryTimer = null;
  }

  // ---------------------------------------------------------------- pipeline
  private runSave(): WriteReceipt {
    this.auditQueue = flushAuditQueue(this.fs, this.docPath, this.auditQueue);
    const pending = this.pending;
    if (!pending) {
      const clean = this.auditQueue.length === 0;
      if (clean) this.attempts = 0;
      const receipt = this.finish({
        ok: clean,
        state: clean ? "idle" : "retry-queued",
        code: clean ? undefined : ERROR_CODES.audit,
        attempts: this.attempts,
        findings: clean ? [] : [commandFinding(ERROR_CODES.audit, "审计重试仍未完成")],
      });
      this.setState(clean ? "idle" : "retry-queued", receipt);
      return receipt;
    }
    this.attempts += 1;
    this.setState("saving");
    const lockAttempt = acquireLock(this.fs, lockPathOf(this.docPath), { staleMs: this.opts.lockStaleMs, now: this.now });
    if (!lockAttempt.lock) {
      const code = lockAttempt.error === "busy" ? ERROR_CODES.locked : ERROR_CODES.io;
      return this.fail(code, code === ERROR_CODES.locked ? "另一个写回进程持有锁（只读模式，不写）" : "锁 IO 异常", false, pending);
    }
    const lock = lockAttempt.lock;
    try {
      return this.saveLocked(pending, lock);
    } finally {
      lock.release();
    }
  }
  private saveLocked(pending: Pending, lock: LockHandle): WriteReceipt {
    void lock;
    const diskText = this.fs.readText(this.docPath);
    if (diskText === null) return this.fail(ERROR_CODES.noDoc, "文档已不存在", false, pending);
    const parsed = parseGraph(diskText, this.docPath);
    if (!parsed.doc || parsed.findings.some((f) => f.severity === "error")) {
      return this.fail(ERROR_CODES.validate, "磁盘文档校验失败，拒绝覆盖", false, pending);
    }
    const nextDoc: GraphDoc = { ...pending.doc, meta: { ...pending.doc.meta, rev: this.baseRev + 1 } };
    const nextText = serializeGraph(nextDoc);
    const cas = checkCas({ baseRev: this.baseRev, baseSha: this.baseSha, diskText, diskRev: revOf(parsed.doc) });
    if (!cas.ok) return this.conflict(nextText, cas.reason ?? "rev", pending);

    let backupPath: string;
    try {
      backupPath = backupDoc(this.fs, this.docPath, this.loaded?.id ?? pending.doc.id, this.baseRev, {
        maxBackups: this.opts.maxBackups,
        now: this.now,
      }).path;
    } catch (error) {
      return this.fail(ERROR_CODES.backup, `备份失败，未写盘：${(error as Error).message}`, true, pending);
    }

    const tmp = tmpPathOf(this.docPath, process.pid, stampOf(this.now()));
    try {
      this.fs.writeTmpFile(tmp, nextText);
    } catch (error) {
      this.safeRemove(tmp);
      return this.fail(ERROR_CODES.write, `tmp 写失败，未提交：${(error as Error).message}`, true, pending);
    }
    try {
      this.fs.rename(tmp, this.docPath);
    } catch (error) {
      return this.fail(ERROR_CODES.write, `rename 失败（tmp 保留待恢复）：${(error as Error).message}`, true, pending);
    }
    this.fs.fsyncDir(dirname(this.docPath));
    const rev = nextDoc.meta.rev ?? this.baseRev + 1;
    this.baseRev = rev;
    this.baseSha = sha256Text(nextText);
    this.loaded = nextDoc;
    this.pending = null;
    this.attempts = 0;

    const record: AuditRecord = {
      ts: new Date(this.now()).toISOString(),
      doc: pending.doc.id,
      actor: this.actor,
      rev,
      opsDigest: pending.opsDigest,
      summary: pending.summary,
      result: "ok",
    };
    try {
      const auditPath = appendAudit(this.fs, this.docPath, record);
      const receipt = this.finish({ ok: true, state: "idle", rev, backupPath, auditPath, attempts: 0, findings: [] });
      this.setState("idle", receipt);
      return receipt;
    } catch (error) {
      this.auditQueue.push(record);
      const finding = commandFinding(ERROR_CODES.audit, `文件已提交但审计失败（已进重试队列）：${(error as Error).message}`, "调用 retryNow() 或下次写回自动补写审计");
      const receipt = this.finish({ ok: true, code: ERROR_CODES.audit, state: "retry-queued", rev, backupPath, attempts: 0, findings: [finding] });
      this.setState("retry-queued", receipt);
      this.opts.onError?.(finding, receipt);
      return receipt;
    }
  }
  private conflict(candidateText: string, reason: "rev" | "external", pending: Pending): WriteReceipt {
    const { conflictPath, finding, record } = recordConflict(this.fs, this.docPath, candidateText, reason, {
      docId: pending.doc.id,
      actor: this.actor,
      baseRev: this.baseRev,
      opsDigest: pending.opsDigest,
      summary: pending.summary,
    }, this.now());
    const receipt = this.finish({ ok: false, code: ERROR_CODES.conflict, state: "conflict", conflictPath, attempts: this.attempts, findings: [finding] });
    this.setState("conflict", receipt);
    this.pending = null;
    this.opts.onConflict?.(conflictPath ?? "", receipt);
    this.opts.onError?.(finding, receipt);
    try {
      appendAudit(this.fs, this.docPath, record);
    } catch {
      /* 冲突审计失败不阻塞：receipt 已可见 */
    }
    return receipt;
  }
  private fail(code: ErrorCode, detail: string, retryable: boolean, pending: Pending): WriteReceipt {
    const finding = commandFinding(code, detail);
    const willRetry = retryable && this.attempts <= (this.opts.maxRetries ?? 2);
    const state: AutoSaveState = willRetry ? "retry-queued" : "error";
    const receipt = this.finish({ ok: false, code, state, attempts: this.attempts, findings: [finding] });
    this.setState(state, receipt);
    this.opts.onError?.(finding, receipt);
    if (willRetry) {
      if (this.retryTimer) clearTimeout(this.retryTimer);
      this.retryTimer = setTimeout(() => {
        this.retryTimer = null;
        this.runSave();
      }, this.opts.retryDelayMs ?? 50);
    } else {
      void pending;
    }
    return receipt;
  }
  private safeRemove(path: string): void {
    try {
      this.fs.remove(path);
    } catch {
      /* 清理失败不改变主结论：tmp 残留由 recover 处理 */
    }
  }
  private finish(receipt: WriteReceipt): WriteReceipt {
    this.lastReceipt = receipt;
    return receipt;
  }
  private setState(state: AutoSaveState, receipt?: WriteReceipt): void {
    this.stateData = state;
    this.opts.onState?.(state, receipt);
  }
}
