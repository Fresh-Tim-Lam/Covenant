/** 编辑器测试共享 fixture（不进入 app bundle；仅测试 import）。 */
import type { ViewerDoc } from "../../contract/viewer-data";

export function fixtureDoc(): ViewerDoc {
  return {
    key: "d",
    docId: "d",
    viewId: null,
    title: "D",
    profile: "c4-container@1",
    view: {
      size: { width: 800, height: 600 },
      layout: { nodes: { "e.a": { x: 0, y: 0, w: 100, h: 40 }, "e.b": { x: 200, y: 0, w: 100, h: 40 } } },
      anchors: { elements: {}, relations: {} },
      centers: { elements: {}, relations: {} },
      segments: {},
      frames: {},
      crossings: [],
      legend: [],
      labels: {},
    },
    elements: [
      { id: "e.a", kind: "container", name: "A" },
      { id: "e.db", kind: "datastore", name: "DB", props: { storage_kind: "rdbms" } },
    ],
    relations: [{ id: "r.ab", kind: "calls", from: "e.a", to: "e.db" }],
    frames: [{ id: "f.zone", kind: "region", name: "区域", members: ["e.a"] }],
    labels: [{ id: "l.a", text: "标签", attach: { kind: "element", id: "e.a" }, anchor: "inside-top" }],
    catalog: {
      profileRef: "c4-container@1",
      kinds: ["container", "datastore"],
      relationKinds: ["calls", "reads"],
      byKind: {
        container: { shape: "rounded-box", required: [], requiredProps: [], propEnums: {} },
        datastore: {
          shape: "cylinder",
          required: ["storage_kind"],
          requiredProps: ["storage_kind"],
          propEnums: { storage_kind: ["rdbms", "kv"] },
          defaults: { storage_kind: "rdbms" },
        },
      },
    },
  } as unknown as ViewerDoc;
}
