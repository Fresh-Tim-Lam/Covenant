import { describe, expect, it } from "vitest";
import { createScene } from "../src/scene/store.js";
import { createConnectorTool, pickSnap, resolveAnchor } from "../src/connector/tool.js";
import type { BoardNode } from "../src/types.js";
const node = (id: string, extra: Partial<BoardNode> = {}): BoardNode => ({ id, type: "composite_shape", x: 0, y: 0, width: 100, height: 50, ...extra });
describe("connector tool", () => {
  it("moves idle → armed → pending → idle", () => {
    const t = createConnectorTool();
    expect(t.state).toBe("idle");
    t.arm("n1"); expect(t.state).toBe("armed");
    expect(t.start({ x: 10, y: 10 }, "n1")).toBe(true); expect(t.state).toBe("pending");
    t.cancel(); expect(t.state).toBe("idle");
  });
  it("previews a route while pending", () => {
    const t = createConnectorTool(); t.arm(); t.start({ x: 0, y: 0 }); t.move({ x: 100, y: 60 });
    expect(t.preview().length).toBeGreaterThanOrEqual(2);
  });
  it("commits a connector into the scene", () => {
    const s = createScene(); const t = createConnectorTool(); t.arm("a"); t.start({ x: 0, y: 0 }, "a"); t.move({ x: 50, y: 50 });
    const id = t.commit(s); expect(id).toBeTruthy(); expect(s.get(id!)?.type).toBe("connector"); expect(t.state).toBe("idle");
  });
  it("snaps to nearest anchor", () => {
    const n = node("a"); const hit = pickSnap({ x: 75, y: 0 }, [n], 8);
    expect(hit?.nodeId).toBe("a"); expect(hit?.anchor).toBe(0.25);
  });
  it("returns null outside threshold", () => {
    expect(resolveAnchor({ x: 500, y: 500 }, [node("a")], 14)).toBeNull();
  });
  it("notifies state listeners", () => {
    const t = createConnectorTool(); const seen: string[] = []; t.subscribe((s) => seen.push(s));
    t.arm(); t.start({ x: 0, y: 0 }); t.cancel(); expect(seen).toEqual(["armed", "pending", "idle"]);
  });
});
