/**
 * 命令层测试公共 fixture（v0.2 最小文档 + 临时目录 IO）。
 * 不是测试文件（无 .test.ts），不会被 vitest 收集。
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseGraph, serializeGraph } from "../../core/src/graph/index.js";
import type { GraphDoc } from "../../core/src/graph/index.js";

export function minimalDoc(rev = 1): GraphDoc {
  return {
    covenant: "0.2",
    id: "t.doc",
    profile: "c4-container@1",
    meta: { title: "测试文档", purpose: "P0-3 命令层测试", non_goals: [], rev },
    graph: {
      nodes: [
        { id: "n.a", kind: "container", at: { x: 0, y: 0, w: 100, h: 60 }, semantic: { name: "A", summary: "服务 A" } },
        { id: "n.b", kind: "container", at: { x: 200, y: 0, w: 100, h: 60 }, semantic: { name: "B", summary: "服务 B" } },
      ],
      edges: [
        {
          id: "e.ab",
          kind: "calls",
          from: { kind: "node", id: "n.a" },
          to: { kind: "node", id: "n.b" },
          semantic: { summary: "A 调用 B" },
        },
      ],
      containers: [
        {
          id: "c.zone",
          kind: "region",
          preset: "region",
          at: { x: -20, y: -20, w: 400, h: 140 },
          members: ["n.a", "n.b"],
          semantic: { name: "区域" },
        },
      ],
      labels: [{ id: "l.a", text: "标签 A", attach: { kind: "node", id: "n.a" }, anchor: "inside-top" }],
    },
    views: [{ id: "v.main", title: "总览" }],
    annotations: [],
  };
}

export function tempDir(): string {
  return mkdtempSync(join(tmpdir(), "covenant-command-"));
}

export function writeDoc(dir: string, doc: GraphDoc = minimalDoc(), name = "doc.cvn.yaml"): string {
  const path = join(dir, name);
  writeFileSync(path, serializeGraph(doc), "utf8");
  return path;
}

export function readDoc(path: string): GraphDoc {
  const parsed = parseGraph(readFileSync(path, "utf8"), path);
  if (!parsed.doc) throw new Error(`fixture 解析失败: ${JSON.stringify(parsed.findings)}`);
  return parsed.doc;
}

export function cleanupDir(dir: string): void {
  rmSync(dir, { recursive: true, force: true });
}
