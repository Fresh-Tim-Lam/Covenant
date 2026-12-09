/**
 * 补丁扩展 op 的端到端落盘（task-54）：gate 放行 → apply 文本级局部编辑 → 复验。
 *
 * 覆盖：element props / add frames / frame members / label 字段（+ label 增删改整块）。
 * 断言：解析后语义正确、块外注释保留、rev+1、复验零 error；不支持的文本形态明确失败且原文件不动。
 */
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseDocument } from "@covenant/core";
import type { CovenantDoc } from "@covenant/core";
import { checkDocument } from "@covenant/validate";
import { applyPatch, gatePatch, parseActor } from "./index";
import type { Patch, PatchOp } from "./index";

const DOC = `covenant: "0.1"
id: t/edit-apply
profile: c4-container@1
meta:
  title: 编辑器前置落盘
  purpose: task-54 e2e
  non_goals: []
  rev: 1
elements:
  - id: e.a
    kind: container
    name: A
    summary: 服务 A
    tech: ts
  - id: e.db
    kind: datastore
    name: DB
    summary: 数据库
    tech: pg
    props: { storage_kind: rdbms }
relations:
  - id: r.ab
    kind: writes
    from: e.a
    to: e.db
    summary: A 写 DB
frames:
  - id: f.outer
    kind: system-boundary
    name: 外边界
    members: [e.a, e.db]
# 标签段：这条注释必须保留
labels:
  - id: l.a
    text: A 标签
    attach: { kind: element, id: e.a }
    anchor: inside-top
  - id: l.p
    text: P0
    attach: null
    x: 10
    y: 20
`;

const DOC_NO_FRAMES = DOC.replace(
  /frames:\n  - id: f\.outer\n    kind: system-boundary\n    name: 外边界\n    members: \[e\.a, e\.db\]\n/,
  "",
);

const DOC_BLOCK_PROPS = `covenant: "0.1"
id: t/edit-apply
profile: c4-container@1
meta:
  title: 块状 props
  purpose: 局部编辑不支持的形态
  non_goals: []
  rev: 1
elements:
  - id: e.a
    kind: container
    name: A
    summary: 服务 A
    tech: ts
  - id: e.db
    kind: datastore
    name: DB
    summary: 数据库
    tech: pg
    props:
      storage_kind: rdbms
relations:
  - id: r.ab
    kind: writes
    from: e.a
    to: e.db
    summary: A 写 DB
`;

const human = parseActor("human:lead")!;

const patch = (ops: PatchOp[], baseRev = 1): Patch => ({
  covenant: "0.1",
  doc: "t/edit-apply",
  base_rev: baseRev,
  intent: "编辑器扩展落盘",
  ops,
});

function setup(text: string): { dir: string; docPath: string } {
  const dir = mkdtempSync(join(tmpdir(), "covenant-edit-"));
  const docPath = join(dir, "t.cvn.yaml");
  writeFileSync(docPath, text, "utf8");
  return { dir, docPath };
}

function baseDoc(text = DOC): CovenantDoc {
  const parsed = parseDocument(text, "t.cvn.yaml");
  if (!parsed.doc) throw new Error(`fixture 不合法：${JSON.stringify(parsed.findings)}`);
  return parsed.doc;
}

/** gate 往返：合法补丁必须过 gate，apply 后解析 + 复验零 error */
function applyAndParse(text: string, ops: PatchOp[]) {
  const { docPath } = setup(text);
  const gate = gatePatch(baseDoc(text), patch(ops), { actor: human });
  expect(gate, `gate 应放行：${JSON.stringify(gate)}`).toEqual([]);
  const result = applyPatch(docPath, patch(ops), { by: "human:lead" });
  expect(result.ok, `apply 应成功：${JSON.stringify(result.findings)}`).toBe(true);
  expect(result.newRev).toBe(2);
  const nextText = readFileSync(docPath, "utf8");
  const parsed = parseDocument(nextText, docPath);
  expect(parsed.doc).not.toBeNull();
  expect(checkDocument(parsed.doc!, docPath).filter((f) => f.severity === "error")).toEqual([]);
  return { doc: parsed.doc!, text: nextText };
}

describe("① element props 落盘", () => {
  it("改已有 prop：flow map 原位更新，其他字段/注释保留", () => {
    const { doc, text } = applyAndParse(DOC, [setOp("/elements/e.db/props/storage_kind", "kv")]);
    expect(doc.elements!.find((e) => e.id === "e.db")!.props!.storage_kind).toBe("kv");
    expect(text).toContain('props: { storage_kind: "kv" }');
    expect(text).toContain("# 标签段：这条注释必须保留");
  });

  it("新增 prop：元素原本无 props 时插入 props 行", () => {
    const { doc } = applyAndParse(DOC, [setOp("/elements/e.a/props/owner", "team-a")]);
    expect(doc.elements!.find((e) => e.id === "e.a")!.props!.owner).toBe("team-a");
  });

  it("dry-run：返回渲染文本但不写盘、不 bump rev", () => {
    const { docPath } = setup(DOC);
    const before = readFileSync(docPath, "utf8");
    const result = applyPatch(docPath, patch([setOp("/elements/e.db/props/storage_kind", "kv")]), {
      dryRun: true,
    });
    expect(result.ok).toBe(true);
    expect(result.rendered).toContain('storage_kind: "kv"');
    expect(readFileSync(docPath, "utf8")).toBe(before);
  });
});

describe("② add frames 落盘", () => {
  it("已有 frames 段：追加 frame（含 axis/order/parent/overlap）", () => {
    const { doc } = applyAndParse(DOC, [
      { op: "add", path: "/frames/-", value: { id: "f.zone", kind: "swimlane", name: "泳道 Z", members: ["e.a", "e.db"], axis: "horizontal", order: ["e.db", "e.a"], parent: "f.outer", overlap: ["f.outer"] } },
    ]);
    const frame = doc.frames!.find((f) => f.id === "f.zone")!;
    expect(frame.axis).toBe("horizontal");
    expect(frame.order).toEqual(["e.db", "e.a"]);
    expect(frame.parent).toBe("f.outer");
  });

  it("无 frames 段：自动新建 frames: 段", () => {
    const { doc, text } = applyAndParse(DOC_NO_FRAMES, [
      { op: "add", path: "/frames/-", value: { id: "f.first", kind: "region", name: "首个区域", members: ["e.a"] } },
    ]);
    expect(doc.frames).toHaveLength(1);
    expect(doc.frames![0]!.id).toBe("f.first");
    expect(text).toMatch(/^frames:$/m);
  });
});

describe("③ frame members 落盘", () => {
  it("替换成员列表（保留 frame 其他字段）", () => {
    const { doc } = applyAndParse(DOC, [setOp("/frames/f.outer/members", ["e.a"])]);
    expect(doc.frames![0]!.members).toEqual(["e.a"]);
    expect(doc.frames![0]!.name).toBe("外边界");
  });
});

describe("④ label 字段 / 增删改落盘", () => {
  it("字段编辑：text 与 offset", () => {
    const { doc } = applyAndParse(DOC, [
      setOp("/labels/l.a/text", "改后的标签"),
      setOp("/labels/l.a/offset", { dx: 4, dy: -2 }),
    ]);
    expect(doc.labels![0]!.text).toBe("改后的标签");
    expect(doc.labels![0]!.offset).toEqual({ dx: 4, dy: -2 });
  });

  it("独立标签字段编辑：x", () => {
    const { doc } = applyAndParse(DOC, [setOp("/labels/l.p/x", 320)]);
    expect(doc.labels!.find((l) => l.id === "l.p")!.x).toBe(320);
  });

  it("label add：新增附着标签落到 labels 段", () => {
    const { doc } = applyAndParse(DOC, [
      {
        op: "add",
        path: "/labels/-",
        value: { id: "l.new", text: "新标签", attach: { kind: "element", id: "e.db" }, anchor: "inside-top" },
      },
    ]);
    expect(doc.labels!.find((l) => l.id === "l.new")!.text).toBe("新标签");
  });

  it("label 整块 replace 与 remove", () => {
    const { doc } = applyAndParse(DOC, [
      setOp("/labels/l.a", {
        id: "l.a",
        text: "整块替换",
        attach: { kind: "element", id: "e.db" },
        anchor: "inside-top",
      }),
      { op: "remove", path: "/labels/l.p", value: null },
    ]);
    expect(doc.labels).toHaveLength(1);
    expect(doc.labels![0]!.text).toBe("整块替换");
  });
});

describe("不支持形态 / 安全网", () => {
  it("块状 props：apply 明确失败（patch/edit-target），原文件不动", () => {
    const { docPath } = setup(DOC_BLOCK_PROPS);
    const before = readFileSync(docPath, "utf8");
    const result = applyPatch(docPath, patch([setOp("/elements/e.db/props/storage_kind", "kv")]), {
      by: "human:lead",
    });
    expect(result.ok).toBe(false);
    expect(result.findings.map((f) => f.code)).toContain("patch/edit-target");
    expect(readFileSync(docPath, "utf8")).toBe(before);
  });

  it("绕过 gate 的非法改动由复验兜底：附着标签设 x → patch/would-invalidate，原文件不动", () => {
    const { docPath } = setup(DOC);
    const before = readFileSync(docPath, "utf8");
    const result = applyPatch(docPath, patch([setOp("/labels/l.a/x", 5)]), { by: "human:lead" });
    expect(result.ok).toBe(false);
    expect(result.findings.map((f) => f.code)).toContain("patch/would-invalidate");
    expect(readFileSync(docPath, "utf8")).toBe(before);
  });
});

function setOp(path: string, value: unknown): PatchOp {
  return { op: "replace", path, value };
}
