import { describe, expect, it } from "vitest";
import { parsePatch } from "@covenant/patch";
import { fixtureDoc } from "./fixture";
import {
  PendingStore,
  addOps,
  deleteBlockers,
  deleteOps,
  exportPatch,
  patchFile,
  stageDraft,
  updateOps,
} from "./commands";

describe("M3a pending 命令 / patch", () => {
  it("创建四类实体生成 add op", () => {
    expect(addOps("element", { id: "e.new", kind: "container", name: "N" })).toEqual([
      { op: "add", path: "/elements/-", value: { id: "e.new", kind: "container", name: "N" } },
    ]);
    expect(addOps("relation", { id: "r.x", kind: "calls", from: "e.a", to: "e.b" })[0]!.path).toBe("/relations/-");
    expect(addOps("frame", { id: "f.x", kind: "region", name: "R", members: "e.a" })[0]!.path).toBe("/frames/-");
    expect(addOps("label", { id: "l.x", text: "L", attachKind: "element", attachId: "e.a" })[0]!.path).toBe("/labels/-");
  });

  it("编辑已有实体只生成变化字段的 replace op", () => {
    const doc = fixtureDoc();
    const ops = updateOps(
      "element",
      "e.db",
      { id: "e.db", kind: "datastore", name: "DB2", summary: "s", "props.storage_kind": "kv" },
      doc,
    );
    expect(ops).toContainEqual({ op: "replace", path: "/elements/e.db/name", value: "DB2" });
    expect(ops).toContainEqual({ op: "replace", path: "/elements/e.db/summary", value: "s" });
    expect(ops).toContainEqual({ op: "replace", path: "/elements/e.db/props/storage_kind", value: "kv" });
    const rel = updateOps("relation", "r.ab", { id: "r.ab", kind: "calls", from: "e.a", to: "e.db", summary: "S" }, doc);
    expect(rel).toContainEqual({ op: "replace", path: "/relations/r.ab/summary", value: "S" });
    const frame = updateOps("frame", "f.zone", { id: "f.zone", kind: "region", name: "区域", members: "e.a,e.db" }, doc);
    expect(frame).toContainEqual({ op: "replace", path: "/frames/f.zone/members", value: ["e.a", "e.db"] });
    const label = updateOps("label", "l.a", { id: "l.a", text: "T2", attachKind: "element", attachId: "e.a", anchor: "mid" }, doc);
    expect(label).toContainEqual({ op: "replace", path: "/labels/l.a/text", value: "T2" });
  });

  it("删除 op + 本地引用拦截", () => {
    const doc = fixtureDoc();
    expect(deleteOps("element", "e.db")).toEqual([{ op: "remove", path: "/elements/e.db", value: null }]);
    expect(deleteBlockers("element", "e.a", doc).length).toBeGreaterThan(0);
    expect(deleteBlockers("relation", "r.ab", doc)).toEqual([]);
  });

  it("pending 命令级撤销/重做", () => {
    const doc = fixtureDoc();
    const store = new PendingStore();
    stageDraft(store, "element", { id: "e.new", kind: "container", name: "N" }, doc);
    stageDraft(store, "relation", { id: "r.new", kind: "calls", from: "e.a", to: "e.new" }, doc);
    expect(store.ops()).toHaveLength(2);
    store.undo();
    expect(store.ops()).toHaveLength(1);
    expect(store.redoSize).toBe(1);
    store.redo();
    expect(store.ops()).toHaveLength(2);
  });

  it("导出 covenant/patch JSON 可被 CLI parsePatch 解析", () => {
    const doc = fixtureDoc();
    const store = new PendingStore();
    store.add("x", addOps("element", { id: "e.new", kind: "container", name: "N" }));
    const text = exportPatch(doc, store, "test intent");
    const parsed = parsePatch(text);
    expect(parsed.findings).toEqual([]);
    expect(parsed.patch).toMatchObject({
      covenant: "0.1",
      doc: "d",
      base_rev: 0,
      intent: "test intent",
    });
    expect(parsed.patch!.ops[0]).toMatchObject({ op: "add", path: "/elements/-" });
    expect(patchFile(doc, store).ops).toHaveLength(1);
  });
});
