/** view pins 补丁 op 的正反例（IC-1 无限画布拖拽写回）。 */
import { describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { parseDocument } from "@covenant/core";
import { gatePatch, parseActor, applyPatch, type Patch, type PatchOp } from "./index";

const DOC = `covenant: "0.1"
id: t/view-pins
profile: c4-container@1
meta:
  title: 视图位置
  purpose: IC-1 pins 写回
  non_goals: []
  rev: 1
elements:
  - id: e.a
    kind: container
    name: A
    summary: 服务 A
    tech: ts
views:
  - id: v.main
    title: 主视图
`;

const human = parseActor("human:lead")!;
const doc = () => {
  const p = parseDocument(DOC, "t.cvn.yaml");
  if (!p.doc) throw new Error("fixture 不合法");
  return p.doc;
};
const patch = (ops: PatchOp[]): Patch => ({ covenant: "0.1", doc: "t/view-pins", base_rev: 1, intent: "拖拽摆放", ops });
const codes = (ops: PatchOp[]) => gatePatch(doc(), patch(ops), { actor: human }).map((f) => f.code);
const set = (view: string, id: string, value: unknown): PatchOp => ({
  op: "replace", path: `/views/${view}/layout/pins/${id}`, value,
});

describe("view pins 门禁", () => {
  it("合法：[x,y] 数字坐标", () => {
    expect(codes([set("v.main", "e.a", [120, 80])])).toEqual([]);
  });
  it("非法：视图不存在", () => {
    expect(codes([set("v.missing", "e.a", [1, 2])])).toContain("gate/view-exists");
  });
  it("非法：元素不存在", () => {
    expect(codes([set("v.main", "e.missing", [1, 2])])).toContain("gate/element-exists");
  });
  it("非法：坐标不是两元数字", () => {
    expect(codes([set("v.main", "e.a", [1, "x"])])).toContain("gate/view-pin");
  });
});

describe("view pins 文本落盘", () => {
  function apply(ops: PatchOp[]) {
    const dir = mkdtempSync(join(tmpdir(), "covenant-viewpin-"));
    const file = join(dir, "t.cvn.yaml");
    writeFileSync(file, DOC, "utf8");
    const r = applyPatch(file, patch(ops), { by: "human:lead" });
    return { r, text: readFileSync(file, "utf8") };
  }
  it("无 layout 行时插入 flow-map", () => {
    const { r, text } = apply([set("v.main", "e.a", [120, 80])]);
    expect(r.ok).toBe(true);
    expect(text).toContain("layout: { pins: { e.a: [120,80] } }");
  });
  it("已有 layout flow-map 时原位改 key", () => {
    const dir = mkdtempSync(join(tmpdir(), "covenant-viewpin-"));
    const file = join(dir, "t.cvn.yaml");
    writeFileSync(file, DOC.replace("    title: 主视图\n", "    title: 主视图\n    layout: { pins: { e.a: [1,2] } }\n"), "utf8");
    const r = applyPatch(file, patch([set("v.main", "e.a", [9, 7])]), { by: "human:lead" });
    console.log("EXISTING LAYOUT:", JSON.stringify(r.findings));
    expect(r.ok).toBe(true);
    expect(readFileSync(file, "utf8")).toContain("e.a: [9,7]");
  });
});
