/**
 * rev CAS / 外部修改检测（架构 §4：写前校验磁盘 rev 与内存 base；mtime+sha 变化 → 冲突）。
 *
 * 不做自动 merge（Q10）；冲突由 writer 写冲突稿并回调，不覆盖原文件。
 */
import { sha256Text } from "./fs.js";

export interface CasInput {
  /** 编辑器加载时（或上次成功写回后）的 rev */
  baseRev: number;
  /** base 文本 sha256 */
  baseSha: string;
  diskText: string;
  diskRev: number;
}

export interface CasResult {
  ok: boolean;
  reason?: "rev" | "external";
  diskSha: string;
  diskRev: number;
}

export function checkCas(input: CasInput): CasResult {
  const diskSha = sha256Text(input.diskText);
  if (input.diskRev !== input.baseRev) {
    return { ok: false, reason: "rev", diskSha, diskRev: input.diskRev };
  }
  if (input.baseSha && diskSha !== input.baseSha) {
    return { ok: false, reason: "external", diskSha, diskRev: input.diskRev };
  }
  return { ok: true, diskSha, diskRev: input.diskRev };
}

/** meta.rev 读取（只接受非负整数；缺省 0） */
export function revOf(value: unknown): number {
  const rev = (value as { meta?: { rev?: unknown } } | null)?.meta?.rev;
  return typeof rev === "number" && Number.isInteger(rev) && rev >= 0 ? rev : 0;
}
