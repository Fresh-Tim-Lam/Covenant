/**
 * 文件锁（架构 §4：同目录 `.covenant.lock`；拿不到 → 只读提示，不写）。
 *
 * 锁内容 `{pid, at}`；陈旧判定用 mtime（默认 10s）。心跳由调用方周期性 touch（P0 原型未启用）。
 */
import type { FsPort } from "./fs.js";

export interface LockHandle {
  path: string;
  release(): void;
}

export interface LockOptions {
  staleMs?: number;
  now?: () => number;
  pid?: number;
}

export interface LockAttempt {
  lock?: LockHandle;
  /** 拿不到：busy=活锁；io=异常 */
  error?: "busy" | "io";
  /** 是否顺带清理了陈旧锁 */
  staleReleased?: boolean;
}

const DEFAULT_STALE_MS = 10_000;

function isStale(fs: FsPort, path: string, now: number, staleMs: number): boolean {
  try {
    return now - fs.mtimeMs(path) > staleMs;
  } catch {
    return true;
  }
}

export function acquireLock(fs: FsPort, path: string, options: LockOptions = {}): LockAttempt {
  const now = options.now?.() ?? Date.now();
  const staleMs = options.staleMs ?? DEFAULT_STALE_MS;
  const payload = JSON.stringify({ pid: options.pid ?? process.pid, at: now });
  const handle: LockHandle = {
    path,
    release() {
      try {
        fs.remove(path);
      } catch {
        /* 解锁失败不吞：状态由调用方审计 */
      }
    },
  };

  try {
    if (fs.createExclusive(path, payload)) return { lock: handle };
  } catch {
    return { error: "io" };
  }

  if (!isStale(fs, path, now, staleMs)) return { error: "busy" };
  try {
    fs.remove(path);
    if (fs.createExclusive(path, payload)) return { lock: handle, staleReleased: true };
  } catch {
    return { error: "io" };
  }
  return { error: "busy" };
}
