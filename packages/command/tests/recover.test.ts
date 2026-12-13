/** 启动崩溃恢复：陈旧锁 / tmp 残留 / 备份恢复 / 审计缺口 / rev 单调异常。 */
import { afterEach, describe, expect, it } from "vitest";
import { utimesSync, writeFileSync } from "node:fs";
import { recover } from "../src/writeback/recover.js";
import { appendAudit, lastAuditRev } from "../src/writeback/audit.js";
import { backupDirOf, lockPathOf, nodeFs } from "../src/writeback/fs.js";
import { serializeGraph } from "../../core/src/graph/index.js";
import { cleanupDir, minimalDoc, readDoc, tempDir, writeDoc } from "./fixtures.js";
import { join } from "node:path";

const dirs: string[] = [];
function setup() {
  const dir = tempDir();
  dirs.push(dir);
  const docPath = writeDoc(dir);
  return { dir, docPath };
}

afterEach(() => {
  for (const dir of dirs.splice(0)) cleanupDir(dir);
});

describe("锁与 tmp 残留", () => {
  it("陈旧锁 → 释放并出报告", () => {
    const { docPath } = setup();
    const lock = lockPathOf(docPath);
    writeFileSync(lock, '{"pid":1}', "utf8");
    const old = new Date(Date.now() - 60_000);
    utimesSync(lock, old, old);
    const report = recover(nodeFs, docPath, { staleMs: 1_000 });
    expect(report.actions.map((a) => a.kind)).toContain("lock-released");
    expect(nodeFs.exists(lock)).toBe(false);
  });

  it("活锁 → 报告 lock-active 且不清理 tmp（可能有其它写回进程）", () => {
    const { dir, docPath } = setup();
    const lock = lockPathOf(docPath);
    expect(nodeFs.createExclusive(lock, '{"pid":1}')).toBe(true);
    const tmp = `${docPath}.tmp-1-x`;
    writeFileSync(tmp, "in-flight", "utf8");
    const report = recover(nodeFs, docPath, { staleMs: 60_000 });
    expect(report.actions.map((a) => a.kind)).toContain("lock-active");
    expect(nodeFs.exists(tmp)).toBe(true);
    expect(thetaDirHas(dir, ".tmp-")).toBe(true);
    nodeFs.remove(lock);
  });

  it("进程中断残留 tmp → 清理并报告（原文件不动）", () => {
    const { dir, docPath } = setup();
    const tmp = `${docPath}.tmp-9-abandoned`;
    writeFileSync(tmp, "half-written", "utf8");
    const report = recover(nodeFs, docPath);
    expect(report.actions.map((a) => a.kind)).toContain("tmp-cleaned");
    expect(nodeFs.exists(tmp)).toBe(false);
    expect(readDoc(docPath).meta.rev).toBe(1);
    void dir;
  });
});

describe("备份恢复与 rev 校验", () => {
  it("主文件损坏 → 用最新有效备份恢复", () => {
    const { docPath } = setup();
    const backupDir = backupDirOf(docPath, "t.doc");
    nodeFs.mkdirp(backupDir);
    const backup = join(backupDir, "2-2026-01-01T00-00-00-000Z.cvn.yaml");
    writeFileSync(backup, serializeGraph(minimalDoc(2)), "utf8");
    writeFileSync(docPath, "covenant: [broken", "utf8");
    const report = recover(nodeFs, docPath);
    expect(report.actions.map((a) => a.kind)).toContain("backup-restored");
    expect(readDoc(docPath).meta.rev).toBe(2);
  });

  it("主 rev 高于最后审计 rev → 补写 recovery 审计（缺口可见）", () => {
    const { dir, docPath } = setup();
    writeDoc(dir, minimalDoc(3));
    appendAudit(nodeFs, docPath, {
      ts: new Date().toISOString(),
      doc: "t.doc",
      actor: "ui",
      rev: 1,
      opsDigest: "x",
      summary: "旧记录",
      result: "ok",
    });
    expect(lastAuditRev(nodeFs, docPath, "t.doc")).toBe(1);
    const report = recover(nodeFs, docPath);
    expect(report.actions.map((a) => a.kind)).toContain("audit-gap");
    expect(lastAuditRev(nodeFs, docPath, "t.doc")).toBe(3);
  });

  it("备份 rev 高于主 rev → 报告 rev-anomaly（不自动回滚）", () => {
    const { docPath } = setup();
    const backupDir = backupDirOf(docPath, "t.doc");
    nodeFs.mkdirp(backupDir);
    writeFileSync(join(backupDir, "9-2026-01-01T00-00-00-000Z.cvn.yaml"), serializeGraph(minimalDoc(9)), "utf8");
    const report = recover(nodeFs, docPath);
    expect(report.actions.map((a) => a.kind)).toContain("rev-anomaly");
    expect(readDoc(docPath).meta.rev).toBe(1);
  });

  it("干净仓库 → 无恢复动作", () => {
    const { docPath } = setup();
    const report = recover(nodeFs, docPath);
    expect(report.actions).toEqual([]);
    expect(report.doc?.id).toBe("t.doc");
  });
});

/** 目录里是否存在以某片段开头的文件（tmp 残留断言辅助） */
function thetaDirHas(dir: string, fragment: string): boolean {
  return nodeFs.readdir(dir).some((name) => name.includes(fragment));
}
