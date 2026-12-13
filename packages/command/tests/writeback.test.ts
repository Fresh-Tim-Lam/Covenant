/** AutoSaver 写回管线 + C3 故障注入（真实临时目录 IO，端口替换模拟故障）。 */
import { afterEach, describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { AutoSaver } from "../src/writeback/writer.js";
import { lockPathOf, nodeFs } from "../src/writeback/fs.js";
import { lastAuditRev } from "../src/writeback/audit.js";
import { serializeGraph } from "../../core/src/graph/index.js";
import { cleanupDir, minimalDoc, readDoc, tempDir, writeDoc } from "./fixtures.js";
import type { FsPort } from "../src/writeback/fs.js";

const dirs: string[] = [];
const savers: AutoSaver[] = [];

function setup(fs: FsPort = nodeFs, options: Partial<ConstructorParameters<typeof AutoSaver>[0]> = {}) {
  const dir = tempDir();
  dirs.push(dir);
  const docPath = writeDoc(dir);
  const saver = new AutoSaver({ docPath, actor: "ui", debounceMs: 5, maxRetries: 0, ...options, fs });
  savers.push(saver);
  expect(saver.open().ok).toBe(true);
  return { dir, docPath, saver };
}

const submit = (saver: AutoSaver, summary = "改标题") => saver.submit({ doc: minimalDoc(), actor: "ui", summary, opsDigest: "ops-1" });
const existsOf = (fs: FsPort, path: string) => fs.exists(path);

afterEach(() => {
  for (const saver of savers.splice(0)) saver.dispose();
  for (const dir of dirs.splice(0)) cleanupDir(dir);
  vi.useRealTimers();
});

describe("happy path（事务顺序 backup → tmp → rename → audit）", () => {
  it("写回成功：rev+1、备份/审计产物齐全、锁与 tmp 清理", () => {
    const { dir, docPath, saver } = setup();
    submit(saver);
    const receipt = saver.flush();
    expect(receipt.ok).toBe(true);
    expect(receipt.state).toBe("idle");
    expect(receipt.rev).toBe(2);
    expect(readDoc(docPath).meta.rev).toBe(2);
    expect(existsOf(nodeFs, lockPathOf(docPath))).toBe(false);
    expect(readdirSync(dir).some((name) => name.includes(".tmp-"))).toBe(false);
    expect(receipt.backupPath && existsOf(nodeFs, receipt.backupPath)).toBe(true);
    expect(receipt.auditPath && existsOf(nodeFs, receipt.auditPath)).toBe(true);
    expect(lastAuditRev(nodeFs, docPath, "t.doc")).toBe(2);
  });

  it("状态回调按 saving → idle 流转", () => {
    const states: string[] = [];
    const { saver } = setup(nodeFs, { onState: (state) => states.push(state) });
    submit(saver);
    saver.flush();
    expect(states).toEqual(["idle", "saving", "idle"]);
  });

  it("400ms 去抖：未到点不写，到点只写最后一次", () => {
    vi.useFakeTimers();
    const dir = tempDir();
    dirs.push(dir);
    const docPath = writeDoc(dir);
    const saver = new AutoSaver({ docPath, actor: "ui", debounceMs: 400 });
    savers.push(saver);
    saver.open();
    submit(saver, "第一次");
    vi.advanceTimersByTime(399);
    expect(readDoc(docPath).meta.rev).toBe(1);
    vi.advanceTimersByTime(1);
    expect(readDoc(docPath).meta.rev).toBe(2);
  });
});

describe("冲突（不覆盖、写冲突稿、状态可见）", () => {
  it("外部修改（sha 不匹配）→ E_CONFLICT + 冲突稿 + 原文件保持外部内容", () => {
    const { dir, docPath, saver } = setup();
    const external = minimalDoc();
    external.meta.title = "外部改过的标题";
    writeFileSync(docPath, serializeGraph(external), "utf8");
    submit(saver);
    const receipt = saver.flush();
    expect(receipt.ok).toBe(false);
    expect(receipt.code).toBe("E_CONFLICT");
    expect(receipt.state).toBe("conflict");
    expect(readFileSync(docPath, "utf8")).toContain("外部改过的标题");
    const drafts = readdirSync(dir).filter((name) => name.includes(".conflict.") && name.endsWith(".cvn.yaml"));
    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.startsWith("doc.conflict.")).toBe(true);
    expect(receipt.conflictPath?.endsWith(drafts[0]!)).toBe(true);
    expect(saver.retryNow()).toBeNull();
  });

  it("rev CAS 不匹配 → E_CONFLICT", () => {
    const { docPath, saver } = setup();
    writeFileSync(docPath, serializeGraph(minimalDoc(9)), "utf8");
    submit(saver);
    expect(saver.flush().code).toBe("E_CONFLICT");
  });
});

describe("C3 故障注入", () => {
  it("锁被占用 → E_LOCKED（只读，不写）", () => {
    const { docPath, saver } = setup();
    expect(nodeFs.createExclusive(lockPathOf(docPath), "{}")).toBe(true);
    submit(saver);
    const receipt = saver.flush();
    expect(receipt.code).toBe("E_LOCKED");
    expect(readDoc(docPath).meta.rev).toBe(1);
    nodeFs.remove(lockPathOf(docPath));
  });

  it("backup 失败 → E_BACKUP，原文件不变（rename 未发生）", () => {
    const fs: FsPort = { ...nodeFs, copyFile: () => { throw new Error("备份盘满"); } };
    const { docPath, saver } = setup(fs);
    submit(saver);
    const receipt = saver.flush();
    expect(receipt.code).toBe("E_BACKUP");
    expect(readDoc(docPath).meta.rev).toBe(1);
  });

  it("tmp 写失败 → E_WRITE，原文件不变且 tmp 已清理", () => {
    const fs: FsPort = { ...nodeFs, writeTmpFile: () => { throw new Error("tmp 写失败"); } };
    const { dir, docPath, saver } = setup(fs);
    submit(saver);
    const receipt = saver.flush();
    expect(receipt.code).toBe("E_WRITE");
    expect(readDoc(docPath).meta.rev).toBe(1);
    expect(readdirSync(dir).some((name) => name.includes(".tmp-"))).toBe(false);
  });

  it("rename 失败 → E_WRITE，原文件不变，tmp 残留交给 recover", () => {
    const fs: FsPort = { ...nodeFs, rename: () => { throw new Error("rename 失败"); } };
    const { dir, docPath, saver } = setup(fs);
    submit(saver);
    const receipt = saver.flush();
    expect(receipt.code).toBe("E_WRITE");
    expect(readDoc(docPath).meta.rev).toBe(1);
    expect(readdirSync(dir).some((name) => name.startsWith("doc.cvn.yaml.tmp-"))).toBe(true);
  });

  it("audit 失败（rename 已提交）→ ok+E_AUDIT 可见并进重试；retryNow 补写成功", () => {
    let failAudit = true;
    const fs: FsPort = {
      ...nodeFs,
      appendText: (path, text) => {
        if (failAudit) {
          failAudit = false;
          throw new Error("audit 盘满");
        }
        nodeFs.appendText(path, text);
      },
    };
    const errors: string[] = [];
    const { docPath, saver } = setup(fs, { onError: (finding) => errors.push(finding.code) });
    submit(saver);
    const receipt = saver.flush();
    expect(receipt.ok).toBe(true);
    expect(receipt.code).toBe("E_AUDIT");
    expect(receipt.state).toBe("retry-queued");
    expect(readDoc(docPath).meta.rev).toBe(2);
    expect(errors).toContain("E_AUDIT");
    const retried = saver.retryNow();
    expect(retried?.ok).toBe(true);
    expect(retried?.state).toBe("idle");
    expect(lastAuditRev(nodeFs, docPath, "t.doc")).toBe(2);
  });

  it("rename 瞬时失败进入重试队列，定时重试成功（不静默丢数据）", async () => {
    vi.useFakeTimers();
    let attempts = 0;
    const fs: FsPort = {
      ...nodeFs,
      rename: (from, to) => {
        attempts += 1;
        if (attempts === 1) throw new Error("瞬时 rename 失败");
        nodeFs.rename(from, to);
      },
    };
    const dir = tempDir();
    dirs.push(dir);
    const docPath = writeDoc(dir);
    const saver = new AutoSaver({ docPath, actor: "ui", fs, debounceMs: 0, maxRetries: 2, retryDelayMs: 5 });
    savers.push(saver);
    saver.open();
    submit(saver);
    const first = saver.flush();
    expect(first.code).toBe("E_WRITE");
    expect(first.state).toBe("retry-queued");
    await vi.advanceTimersByTimeAsync(10);
    expect(saver.state).toBe("idle");
    expect(readDoc(docPath).meta.rev).toBe(2);
    expect(attempts).toBeGreaterThanOrEqual(2);
  });
});

describe("打开时校验", () => {
  it("主文档非法 → E_VALIDATE，拒绝建立写回基准", () => {
    const dir = tempDir();
    dirs.push(dir);
    const docPath = `${dir}/bad.cvn.yaml`;
    writeFileSync(docPath, "covenant: [unclosed", "utf8");
    const saver = new AutoSaver({ docPath, actor: "ui" });
    savers.push(saver);
    const receipt = saver.open();
    expect(receipt.ok).toBe(false);
    expect(receipt.code).toBe("E_VALIDATE");
    expect(saver.state).toBe("error");
  });
});
