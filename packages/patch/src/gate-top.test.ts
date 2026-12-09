/**
 * 元素顶层字段 / 类型变更 / 区域删除的补丁测试（task-61）。
 * 复用 gate-edit.test.ts 的 fixture 结构（同 doc），断言 gate 码与 apply 文本落盘。
 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseDocument } from "@covenant/core";
import { gatePatch, parseActor, applyPatch, type Patch, type PatchOp } from "./index";

const DOC = `covenant: "0.1"
id: t/top-fields
profile: c4-container@1
meta:
  title: 顶层字段与区域删除
  purpose: task-61 正反例
  non_goals: []
  rev: 1
elements:
  - id: e.a
    kind: container
    name: A
    summary: 服务 A
    tech: ts
  - id: e.b
    kind: container
    name: B
    summary: 服务 B
    tech: ts
  - id: e.db
    kind: datastore
    name: DB
    summary: 数据库
    tech: pg
    props: { storage_kind: rdbms }
relations:
  - id: r.ab
    kind: calls
    from: e.a
    to: e.b
    summary: A 调用 B
frames:
  - id: f.outer
    kind: system-boundary
    name: 外边界
    members: [e.a, e.b]
  - id: f.lane
    kind: swimlane
    name: 泳道
    members: [e.a, e.b]
    axis: vertical
    order: [e.a, e.b]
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

const human = parseActor("human:lead")!;
const doc = () => {
  const p = parseDocument(DOC, "t.cvn.yaml");
  if (!p.doc) throw new Error("fixture 不合法");
  return p.doc;
};
const patch = (ops: PatchOp[]): Patch => ({
  covenant: "0.1", doc: "t/top-fields", base_rev: 1, intent: "顶层字段测试", ops,
});
const codes = (ops: PatchOp[]) => gatePatch(doc(), patch(ops), { actor: human }).map((f) => f.code);
const set = (path: string, value: unknown): PatchOp => ({ op: "replace", path, value });
const rm = (path: string): PatchOp => ({ op: "remove", path, value: null });

describe("元素顶层字段 replace（name/summary/tech/kind）", () => {
  it("合法：name/summary/tech 字符串改写", () => {
    const out = codes([
      set("/elements/e.a/name", "A2"),
      set("/elements/e.a/summary", "改名后的服务"),
      set("/elements/e.a/tech", "ts,node"),
    ]);
    expect(out).not.toContain("gate/op");
    expect(out).toEqual([]);
  });
  it("kind 变更：datastore 缺必填 props 被拒（validateL3 差集），补 props 后放行", () => {
    expect(codes([set("/elements/e.b/kind", "datastore")])).toContain("gate/profile-required-prop");
    expect(codes([
      set("/elements/e.b/kind", "datastore"),
      set("/elements/e.b/props/storage_kind", "rdbms"),
    ])).not.toContain("gate/profile-required-prop");
  });
  it("非法：name 空字符串", () => {
    expect(codes([set("/elements/e.a/name", "  ")])).toContain("gate/element-name");
  });
  it("非法：tech 数字", () => {
    expect(codes([set("/elements/e.a/tech", 42)])).toContain("gate/element-field-type");
  });
  it("非法：kind 带空格（非 slug）", () => {
    expect(codes([set("/elements/e.a/kind", "by pass")])).toContain("gate/element-kind");
  });
  it("非法：元素不存在", () => {
    expect(codes([set("/elements/e.missing/name", "X")])).toContain("gate/element-exists");
  });
});

describe("区域删除（remove /frames/<id>）", () => {
  it("合法：删除无人引用的 frame", () => {
    expect(codes([rm("/frames/f.outer")])).toEqual([]);
  });
  it("非法：frame 不存在", () => {
    expect(codes([rm("/frames/f.missing")])).toContain("gate/frame-exists");
  });
  it("非法：frame 仍被标签引用，先移除引用", () => {
    const withLabel = DOC.replace(
      "    y: 20\n",
      "    y: 20\n  - id: l.f\n    text: 边界标签\n    attach: { kind: frame, id: f.outer }\n    anchor: title-bar\n",
    );
    const parsed = parseDocument(withLabel, "t.cvn.yaml");
    if (!parsed.doc) throw new Error("带标签 fixture 不合法");
    const out = gatePatch(parsed.doc, patch([rm("/frames/f.outer")]), { actor: human });
    expect(out.map((f) => f.code)).toContain("gate/frame-in-use");
  });
});

describe("apply 文本落盘", () => {
  function applyToTemp(ops: PatchOp[]) {
    const dir = mkdtempSync(join(tmpdir(), "covenant-task61-"));
    const file = join(dir, "t.cvn.yaml");
    writeFileSync(file, DOC, "utf8");
    const result = applyPatch(file, patch(ops), { by: "human:lead" });
    return { result, text: readFileSync(file, "utf8") };
  }
  it("name/summary/tech 原位改写且保留注释", () => {
    const commented = DOC.replace("    tech: ts\n", "    # 技术栈\n    tech: ts\n");
    const dir = mkdtempSync(join(tmpdir(), "covenant-task61-"));
    const file = join(dir, "t.cvn.yaml");
    writeFileSync(file, commented, "utf8");
    const r = applyPatch(file, patch([set("/elements/e.a/name", "A2")]), { by: "human:lead" });
    expect(r.ok).toBe(true);
    const text = readFileSync(file, "utf8");
    expect(text).toContain("# 技术栈");
    expect(text).toContain("name: \"A2\"");
  });
  it("frame remove 从文本移除块", () => {
    const { result, text } = applyToTemp([rm("/frames/f.outer")]);
    expect(result.ok).toBe(true);
    expect(text).not.toContain("f.outer");
    expect(text).toContain("e.a");
  });
  it("块状字段无法局部编辑时明确失败（不静默跳过）", () => {
    const blocked = DOC.replace("    props: { storage_kind: rdbms }\n", "    props:\n      storage_kind: rdbms\n");
    const dir = mkdtempSync(join(tmpdir(), "covenant-task61-"));
    const file = join(dir, "t.cvn.yaml");
    writeFileSync(file, blocked, "utf8");
    const r = applyPatch(file, patch([set("/elements/e.db/props/storage_kind", "nosql")]), { by: "human:lead" });
    expect(r.ok).toBe(false);
    expect(r.findings.some((f) => f.code === "patch/edit-target")).toBe(true);
  });
});
