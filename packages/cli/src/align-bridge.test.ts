import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { cmdAlign } from "./align";
import { cmdBridge } from "./bridge";
import { EXIT } from "./exit-codes";

function withLog<T>(fn: () => T): { code: T; out: string[] } {
  const out: string[] = [];
  const orig = console.log;
  console.log = (...args: unknown[]) => out.push(args.map(String).join(" "));
  try {
    const code = fn();
    return { code, out };
  } finally {
    console.log = orig;
  }
}

const DOC = `covenant: "0.1"
id: t/cdv-mini
profile: c4-container@1
meta:
  title: CDV 测试
  purpose: 对齐与桥接测试
  non_goals: []
elements:
  - id: e.a
    kind: container
    name: A
    summary: 已实现
    tech: t
    evidence: [{ kind: code, path: "src/a.ts" }]
  - id: e.b
    kind: container
    name: B
    summary: 未实现
    tech: t
    impl_status: planned
relations: []
annotations:
  - id: a.01JAY0000000000000000
    target: { kind: element, id: e.a }
    type: conflict
    severity: high
    title: 设计与实现冲突
    body: 设计说走队列，实现是直调
    status: open
    author: "human:me"
    created: "2026-12-07T00:00:00Z"
    ai_hint: 保留队列边界
    x-owner_agent_id: agent-7
  - id: a.01JAY0000000000000001
    target: { kind: element, id: e.b }
    type: todo
    severity: low
    title: 待补实现
    status: open
    author: "human:me"
    created: "2026-12-07T00:00:00Z"
  - id: a.01JAY0000000000000002
    target: { kind: element, id: e.b }
    type: risk
    severity: low
    title: 已解决
    status: resolved
    author: "human:me"
    created: "2026-12-07T00:00:00Z"
`;

function fixture(): string {
  const dir = mkdtempSync(join(tmpdir(), "covenant-cdv-"));
  writeFileSync(join(dir, "mini.cvn.yaml"), DOC, "utf8");
  return dir;
}

describe("covenant align", () => {
  it("--json 输出 covenant/alignment/v1 且计数覆盖元素", () => {
    const dir = fixture();
    const { code, out } = withLog(() => cmdAlign([dir], true));
    expect(code).toBe(EXIT.OK);
    const json = JSON.parse(out.join("\n"));
    expect(json.schema).toBe("covenant/alignment/v1");
    expect(json.project).toBe("t");
    expect(Object.keys(json.counts).sort()).toEqual(["aligned", "drifted", "not_connected", "planned", "unknown"]);
    const byId = Object.fromEntries(json.items.map((i: { id: string; alignment: string }) => [i.id, i.alignment]));
    expect(byId["e.a"]).toBe("drifted"); // open conflict 批注
    expect(byId["e.b"]).toBe("planned");
    expect(json.counts.drifted).toBe(1);
  });

  it("空目录返回 GATE_FAILURE（防假通过）", () => {
    const dir = mkdtempSync(join(tmpdir(), "covenant-cdv-empty-"));
    const err = console.error;
    console.error = () => undefined;
    try {
      expect(cmdAlign([dir], true)).toBe(EXIT.GATE_FAILURE);
    } finally {
      console.error = err;
    }
  });
});

describe("covenant bridge chorus", () => {
  it("输出 chorus/annotation-task/v1 JSONL：ownerId/routing/acceptance 适配 Chorus schema", () => {
    const dir = fixture();
    const outFile = join(dir, "tasks.jsonl");
    const { code } = withLog(() => cmdBridge(["chorus", dir], outFile, true));
    expect(code).toBe(EXIT.OK);
    const lines = readFileSync(outFile, "utf8").trim().split("\n");
    expect(lines.length).toBe(2); // 只桥接 open 批注
    const routed = JSON.parse(lines[0]!);
    expect(routed.schema).toBe("chorus/annotation-task/v1");
    expect(routed.annotation_id).toBe("a.01JAY0000000000000000");
    expect(routed.ownerId).toBe("agent-7");
    expect(routed.routing).toBe("ROUTED");
    expect(typeof routed.acceptance).toBe("string");
    expect(routed.acceptance.split("\n")[0]).toBe("设计与实现冲突");
    expect(Array.isArray(routed.acceptance_items)).toBe(true);
    expect(routed.acceptance_items.length).toBeGreaterThan(1);
    expect(routed.writeScopes).toEqual([]);
    expect(routed.ai_hint).toBe("保留队列边界");
    expect(routed.target).toEqual({ kind: "element", id: "e.a" });
    expect("id" in routed).toBe(false); // Chorus 自生成任务 id

    const unrouted = JSON.parse(lines[1]!);
    expect(unrouted.ownerId).toBeUndefined();
    expect(unrouted.routing).toBe("UNROUTED_ATTENTION");
  });

  it("非 chorus 子命令返回 TOOL_FAILURE", () => {
    const err = console.error;
    console.error = () => undefined;
    try {
      expect(cmdBridge(["other", "."], undefined, true)).toBe(EXIT.TOOL_FAILURE);
    } finally {
      console.error = err;
    }
  });
});
