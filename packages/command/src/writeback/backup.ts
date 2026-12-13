/**
 * 备份（架构 §4：rename 前必须已备份；`.covenant/backups/<doc>/<rev>-<ts>.cvn.yaml`，保留 20）。
 *
 * 备份失败 = 写回中止（E_BACKUP），原文件不变；由 writer 进入重试队列。
 */
import { join } from "node:path";
import type { FsPort } from "./fs.js";
import { backupDirOf, stampOf } from "./fs.js";

export interface BackupOptions {
  maxBackups?: number;
  now?: () => number;
}

export interface BackupResult {
  path: string;
  pruned: string[];
}

export function backupDoc(
  fs: FsPort,
  docPath: string,
  docId: string,
  rev: number,
  options: BackupOptions = {},
): BackupResult {
  const maxBackups = options.maxBackups ?? 20;
  const now = options.now?.() ?? Date.now();
  const dir = backupDirOf(docPath, docId);
  fs.mkdirp(dir);
  const path = join(dir, `${rev}-${stampOf(now)}.cvn.yaml`);
  fs.copyFile(docPath, path);
  return { path, pruned: pruneBackups(fs, dir, maxBackups) };
}

/** 只保留最新 maxBackups 个（文件名 `<rev>-<ts>` 按字典序≈时间序，rev 前缀保证单调） */
export function pruneBackups(fs: FsPort, dir: string, maxBackups: number): string[] {
  const files = fs
    .readdir(dir)
    .filter((name) => name.endsWith(".cvn.yaml"))
    .sort();
  const excess = Math.max(0, files.length - Math.max(1, maxBackups));
  const pruned = files.slice(0, excess);
  for (const name of pruned) fs.remove(join(dir, name));
  return pruned.map((name) => join(dir, name));
}

/** 列出某文档的备份（新→旧） */
export function listBackups(fs: FsPort, docPath: string, docId: string): string[] {
  const dir = backupDirOf(docPath, docId);
  return fs
    .readdir(dir)
    .filter((name) => name.endsWith(".cvn.yaml"))
    .sort()
    .reverse()
    .map((name) => join(dir, name));
}
