/**
 * 写回 IO 端口（FsPort）默认实现与 sidecar 路径约定。
 *
 * 为什么要端口：C3 故障注入要求单测模拟 backup/tmp/rename/audit 失败与进程中断，
 * 直接 import node:fs 无法替换；这里把每个 IO 步骤做成可替换方法。
 *
 * 写回协议（架构 §4）：`.covenant.lock`、`.covenant/backups/<doc>/<rev>-<ts>.cvn.yaml`（保留 20）、
 * `.covenant/audit.jsonl`、`<doc>.tmp-<pid>-<ts>`、`<base>.conflict.<ts>.cvn.yaml`。
 */
import { createHash } from "node:crypto";
import {
  appendFileSync,
  closeSync,
  copyFileSync,
  existsSync,
  fsyncSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeSync,
} from "node:fs";
import { basename, dirname, join } from "node:path";

export interface FsPort {
  exists(path: string): boolean;
  readText(path: string): string | null;
  writeText(path: string, text: string): void;
  /** append + fsync（审计记录不允许丢） */
  appendText(path: string, text: string): void;
  mkdirp(path: string): void;
  readdir(path: string): string[];
  remove(path: string): void;
  rename(from: string, to: string): void;
  copyFile(from: string, to: string): void;
  mtimeMs(path: string): number;
  /** 独占创建（wx）；已存在返回 false */
  createExclusive(path: string, text: string): boolean;
  /** tmp 写：wx 打开 → write → fsync → close（原子写第一步） */
  writeTmpFile(path: string, text: string): void;
  /** 目录 fsync（平台不支持时静默跳过） */
  fsyncDir(path: string): void;
}

export const nodeFs: FsPort = {
  exists: (path) => existsSync(path),
  readText: (path) => (existsSync(path) ? readFileSync(path, "utf8") : null),
  writeText: (path, text) => writeFileText(path, text),
  appendText: (path, text) => {
    mkdirSync(dirname(path), { recursive: true });
    appendFileSync(path, text, "utf8");
  },
  mkdirp: (path) => mkdirSync(path, { recursive: true }),
  readdir: (path) => (existsSync(path) ? readdirSync(path) : []),
  remove: (path) => rmSync(path, { force: true, recursive: true }),
  rename: (from, to) => renameSync(from, to),
  copyFile: (from, to) => copyFileSync(from, to),
  mtimeMs: (path) => statSync(path).mtimeMs,
  createExclusive: (path, text) => {
    try {
      mkdirSync(dirname(path), { recursive: true });
      const fd = openSync(path, "wx");
      try {
        writeSync(fd, text);
      } finally {
        closeSync(fd);
      }
      return true;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "EEXIST") return false;
      throw error;
    }
  },
  writeTmpFile: (path, text) => {
    const fd = openSync(path, "wx", 0o600);
    try {
      writeSync(fd, text);
      fsyncSync(fd);
    } finally {
      closeSync(fd);
    }
  },
  fsyncDir: (path) => {
    try {
      const fd = openSync(path, "r");
      try {
        fsyncSync(fd);
      } finally {
        closeSync(fd);
      }
    } catch {
      /* Windows 等平台不支持目录 fsync：忽略（文件本身已 fsync） */
    }
  },
};

function writeFileText(path: string, text: string): void {
  mkdirSync(dirname(path), { recursive: true });
  const fd = openSync(path, "w");
  try {
    writeSync(fd, text);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
}

export const sha256Text = (text: string): string => createHash("sha256").update(text, "utf8").digest("hex");

/** 文档基础名：foo.cvn.yaml → foo */
export function docBase(docPath: string): string {
  return docPath.replace(/\.cvn(?:\.yaml)?$/, "");
}

export const lockPathOf = (docPath: string): string => join(dirname(docPath), ".covenant.lock");
export const sidecarDir = (docPath: string): string => join(dirname(docPath), ".covenant");
export const auditPathOf = (docPath: string): string => join(sidecarDir(docPath), "audit.jsonl");
export const backupDirOf = (docPath: string, docId: string): string =>
  join(sidecarDir(docPath), "backups", basename(docId).replace(/[^a-zA-Z0-9._-]+/g, "-"));
export const tmpPathOf = (docPath: string, pid: number, stamp: string): string =>
  `${docPath}.tmp-${pid}-${stamp}`;
export const conflictPathOf = (docPath: string, stamp: string): string => `${docBase(docPath)}.conflict.${stamp}.cvn.yaml`;
export const stampOf = (nowMs: number): string => new Date(nowMs).toISOString().replace(/[:.]/g, "-");
