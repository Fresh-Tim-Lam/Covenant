/** graph v0.2 ↔ BoardScene 适配：往返保真 / 几何与文本同步 / 无载荷兜底。 */
import { describe, expect, it } from "vitest";
import { fromDoc, nodeTypeOf, toDoc } from "../src/adapter/graph-scene.js";
import type { BoardNode, BoardSceneData } from "../../board-engine/src/types.js";
import { minimalDoc } from "./fixtures.js";

const boardNode = (id: string, extra: Partial<BoardNode> = {}): BoardNode => ({
  id,
  type: "composite_shape",
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...extra,
});

const sceneOf = (...nodes: BoardNode[]): BoardSceneData => ({ version: "board-engine/1", nodes });

describe("fromDoc", () => {
  it("graph 四类对象映射为扁平节点（node/edge/container/label）", () => {
    const scene = fromDoc(minimalDoc());
    expect(scene.nodes).toHaveLength(5);
    const kinds = scene.nodes.map((n) => (n as { graph?: { kind?: string } }).graph?.kind);
    expect(kinds).toEqual(["node", "node", "edge", "container", "label"]);
    expect(scene.whiteboard).toMatchObject({ id: "t.doc" });
  });

  it("节点几何/文本/父容器映射到普通字段", () => {
    const scene = fromDoc(minimalDoc());
    const a = scene.nodes.find((n) => n.id === "n.a")!;
    expect(a).toMatchObject({ x: 0, y: 0, width: 100, height: 60, parent_id: "c.zone" });
    expect(a.text?.text).toBe("A");
    const connector = scene.nodes.find((n) => n.id === "e.ab")!;
    expect(connector.type).toBe("connector");
    expect(connector.connector?.start.attached_object?.id).toBe("n.a");
  });

  it("node preset → L1 结构类型（text/sticky/media，其余 composite_shape）", () => {
    expect(nodeTypeOf({ id: "n.t", kind: "container", preset: "text", at: { x: 0, y: 0, w: 1, h: 1 }, semantic: { name: "t" } })).toBe("text_shape");
    expect(nodeTypeOf({ id: "n.s", kind: "container", preset: "sticky", at: { x: 0, y: 0, w: 1, h: 1 }, semantic: { name: "s" } })).toBe("sticky_note");
    expect(nodeTypeOf({ id: "n.m", kind: "container", preset: "media", at: { x: 0, y: 0, w: 1, h: 1 }, semantic: { name: "m" } })).toBe("image");
  });
});

describe("toDoc 往返", () => {
  it("toDoc(fromDoc(doc), doc) 与原文档深度相等（顺序/未知字段保真）", () => {
    const doc = minimalDoc();
    expect(toDoc(fromDoc(doc), doc)).toEqual(doc);
  });

  it("保留 doc 级字段（meta/views/annotations）", () => {
    const doc = minimalDoc(3);
    const next = toDoc(fromDoc(doc), doc);
    expect(next.meta).toEqual(doc.meta);
    expect(next.views).toEqual(doc.views);
    expect(next.annotations).toEqual(doc.annotations);
  });

  it("节点几何编辑回写为 at（x/y/w/h）", () => {
    const doc = minimalDoc();
    const scene = fromDoc(doc);
    const a = scene.nodes.find((n) => n.id === "n.a")!;
    a.x = 55;
    a.width = 180;
    const next = toDoc(scene, doc);
    expect(next.graph.nodes.find((n) => n.id === "n.a")!.at).toMatchObject({ x: 55, w: 180 });
  });

  it("节点显示文本编辑回写 semantic.name（无 text 覆盖时）", () => {
    const doc = minimalDoc();
    const scene = fromDoc(doc);
    scene.nodes.find((n) => n.id === "n.b")!.text = { text: "B 改" };
    const next = toDoc(scene, doc);
    expect(next.graph.nodes.find((n) => n.id === "n.b")!.semantic.name).toBe("B 改");
  });

  it("容器移动回写 at，成员保持", () => {
    const doc = minimalDoc();
    const scene = fromDoc(doc);
    const zone = scene.nodes.find((n) => n.id === "c.zone")!;
    zone.x = -40;
    const next = toDoc(scene, doc);
    expect(next.graph.containers[0]!.at?.x).toBe(-40);
    expect(next.graph.containers[0]!.members).toEqual(["n.a", "n.b"]);
  });
});

describe("无载荷兜底（引擎原生节点）", () => {
  it("普通节点 → graph node（preset plain）", () => {
    const next = toDoc(sceneOf(boardNode("n.raw", { text: { text: "原生" } })), minimalDoc());
    expect(next.graph.nodes).toHaveLength(1);
    expect(next.graph.nodes[0]).toMatchObject({ id: "n.raw", kind: "composite_shape", semantic: { name: "原生" } });
  });

  it("section/group 类型 → container（preset region/group）", () => {
    const next = toDoc(sceneOf(boardNode("c.raw", { type: "section" }), boardNode("g.raw", { type: "group" })), minimalDoc());
    expect(next.graph.containers.map((c) => c.preset)).toEqual(["region", "group"]);
  });

  it("connector 类型 → edge（free 端点）", () => {
    const next = toDoc(sceneOf(boardNode("e.raw", { type: "connector" })), minimalDoc());
    expect(next.graph.edges).toHaveLength(1);
    expect(next.graph.edges[0]).toMatchObject({ id: "e.raw", kind: "connector" });
  });
});
