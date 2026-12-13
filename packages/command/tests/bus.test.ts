/** 命令总线：dispatch / undo / redo / batch / rev 校验 / invert 契约。 */
import { describe, expect, it } from "vitest";
import { CommandBus } from "../src/bus.js";
import {
  addCommand,
  addLabelCommand,
  connectCommand,
  disconnectCommand,
  moveCommand,
  removeCommand,
  updateCommand,
} from "../src/commands.js";
import { minimalDoc } from "./fixtures.js";
import type { BoardNode } from "../../board-engine/src/types.js";

const node = (id: string, extra: Partial<BoardNode> = {}): BoardNode => ({
  id,
  type: "composite_shape",
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...extra,
});

function makeBus(): CommandBus {
  return new CommandBus({ baseDoc: minimalDoc(), actor: "ui" });
}

const ctx = (bus: CommandBus) => ({ docId: bus.baseDoc.id, baseRev: bus.rev, actor: "ui" as const });

describe("dispatch", () => {
  it("add 节点：rev+1、场景包含新节点、toDoc 反映", () => {
    const bus = makeBus();
    const result = bus.dispatch(addCommand(node("n.new"), ctx(bus)));
    expect(result.ok).toBe(true);
    expect(result.rev).toBe(1);
    expect(bus.scene.nodes.some((n) => n.id === "n.new")).toBe(true);
    expect(bus.toDoc().graph.nodes.some((n) => n.id === "n.new")).toBe(true);
    expect(result.changed).toEqual(["n.new"]);
  });

  it("update 节点：只改目标字段；undefined 表示删除字段", () => {
    const bus = makeBus();
    bus.dispatch(updateCommand("n.a", { x: 42, locked: true }, ctx(bus)));
    const target = bus.scene.nodes.find((n) => n.id === "n.a")!;
    expect(target.x).toBe(42);
    expect(target.locked).toBe(true);
    bus.dispatch(updateCommand("n.a", { locked: undefined }, ctx(bus)));
    expect(bus.scene.nodes.find((n) => n.id === "n.a")!.locked).toBeUndefined();
  });

  it("remove 节点：级联删后代与引用它的连接线", () => {
    const bus = makeBus();
    bus.dispatch(addCommand(node("n.child", { parent_id: "n.a" }), ctx(bus)));
    bus.dispatch(connectCommand({ id: "e.ac", from: "n.a", to: "n.child" }, ctx(bus)));
    const result = bus.dispatch(removeCommand("n.a", ctx(bus)));
    expect(result.ok).toBe(true);
    const ids = bus.scene.nodes.map((n) => n.id);
    expect(ids).not.toContain("n.a");
    expect(ids).not.toContain("n.child");
    expect(ids).not.toContain("e.ac");
    expect(ids).toContain("n.b");
  });

  it("move 节点：后代一起平移", () => {
    const bus = makeBus();
    bus.dispatch(addCommand(node("n.child", { parent_id: "n.a", x: 10, y: 10 }), ctx(bus)));
    bus.dispatch(moveCommand("n.a", { dx: 5, dy: 7 }, ctx(bus)));
    expect(bus.scene.nodes.find((n) => n.id === "n.a")!.x).toBe(5);
    expect(bus.scene.nodes.find((n) => n.id === "n.child")!.x).toBe(15);
    expect(bus.scene.nodes.find((n) => n.id === "n.child")!.y).toBe(17);
  });

  it("connect / disconnect：生成并删除 connector 节点", () => {
    const bus = makeBus();
    bus.dispatch(connectCommand({ id: "e.bc", from: "n.b", to: "n.a", kind: "reads" }, ctx(bus)));
    const connector = bus.scene.nodes.find((n) => n.id === "e.bc")!;
    expect(connector.type).toBe("connector");
    expect((connector as unknown as { graph: { kind: string } }).graph.kind).toBe("edge");
    bus.dispatch(disconnectCommand("e.bc", ctx(bus)));
    expect(bus.scene.nodes.some((n) => n.id === "e.bc")).toBe(false);
  });

  it("addLabel：text_shape + graph label 载荷", () => {
    const bus = makeBus();
    bus.dispatch(addLabelCommand({ id: "l.new", text: "新标签", x: 1, y: 2 }, ctx(bus)));
    const label = bus.toDoc().graph.labels.find((l) => l.id === "l.new")!;
    expect(label.text).toBe("新标签");
    expect(label.attach).toBeNull();
  });
});

describe("undo / redo / batch", () => {
  it("undo add 后场景回到原状，redo 恢复", () => {
    const bus = makeBus();
    const before = bus.scene;
    bus.dispatch(addCommand(node("n.x"), ctx(bus)));
    const undo = bus.undo();
    expect(undo.ok).toBe(true);
    expect(bus.scene).toEqual(before);
    const redo = bus.redo();
    expect(redo.ok).toBe(true);
    expect(bus.scene.nodes.some((n) => n.id === "n.x")).toBe(true);
  });

  it("undo remove 恢复原顺序与连接线", () => {
    const bus = makeBus();
    const before = bus.scene;
    bus.dispatch(connectCommand({ id: "e.extra", from: "n.a", to: "n.b" }, ctx(bus)));
    bus.dispatch(removeCommand("n.a", ctx(bus)));
    bus.undo();
    bus.undo();
    expect(bus.scene).toEqual(before);
  });

  it("batch：一次 rev + 一次 undo 撤回全部", () => {
    const bus = makeBus();
    const revBefore = bus.rev;
    const result = bus.batch(
      [addCommand(node("n.p"), ctx(bus)), addCommand(node("n.q"), ctx(bus))],
      "批量加两个节点",
    );
    expect(result.rev).toBe(revBefore + 1);
    expect(bus.scene.nodes.map((n) => n.id)).toContain("n.p");
    bus.undo();
    expect(bus.scene.nodes.some((n) => n.id === "n.p")).toBe(false);
    expect(bus.scene.nodes.some((n) => n.id === "n.q")).toBe(false);
  });

  it("没有可撤销/可重做时返回可见 finding", () => {
    const bus = makeBus();
    expect(bus.undo().ok).toBe(false);
    expect(bus.undo().findings[0]!.code).toBe("E_IO");
    expect(bus.canRedo).toBe(false);
  });
});

describe("契约校验", () => {
  it("stale baseRev → E_REV 且场景不变", () => {
    const bus = makeBus();
    const stale = addCommand(node("n.stale"), { docId: bus.baseDoc.id, baseRev: 99, actor: "ui" });
    const result = bus.dispatch(stale);
    expect(result.ok).toBe(false);
    expect(result.findings.map((f) => f.code)).toContain("E_REV");
    expect(bus.scene.nodes.some((n) => n.id === "n.stale")).toBe(false);
  });

  it("docId 不匹配 → E_REV", () => {
    const bus = makeBus();
    const wrong = addCommand(node("n.wrong"), { docId: "other.doc", baseRev: bus.rev, actor: "ui" });
    expect(bus.dispatch(wrong).findings.map((f) => f.code)).toContain("E_REV");
  });

  it("命令 invert() 反向应用后场景完全恢复", () => {
    const bus = makeBus();
    const before = bus.scene;
    const command = addCommand(node("n.inv"), ctx(bus));
    const after = command.apply(before);
    expect(after).not.toEqual(before);
    expect(command.invert().apply(after)).toEqual(before);
  });
});
