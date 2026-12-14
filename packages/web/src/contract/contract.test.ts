import { describe, expect, it } from "vitest";
import { COVENANT_VERSION } from "@covenant/core/version";
import {
  emptyViewerData,
  isViewerData,
  VIEWER_DATA_VERSION,
  type ViewerData,
  type ViewerDoc,
} from "./viewer-data";

const MIN_DOC: ViewerDoc = {
  key: "demo/arch#v.main",
  docId: "demo/arch",
  viewId: "v.main",
  title: "示例",
  view: {
    size: { width: 800, height: 600 },
    layout: { nodes: { "e.a": { x: 0, y: 0, w: 120, h: 40 } } },
    anchors: { elements: {}, relations: {} },
    centers: { elements: {}, relations: {} },
    segments: { "r.ab": { points: [[0, 20], [120, 20]], segmentCount: 1 } },
    frames: {},
  },
  elements: [{ id: "e.a", kind: "container", name: "A" }],
  relations: [{ id: "r.ab", kind: "calls", from: "e.a", to: "e.a" }],
};

const DATA: ViewerData = {
  version: VIEWER_DATA_VERSION,
  generator: { name: "covenant", version: COVENANT_VERSION },
  meta: { title: "示例", docs: 1, annotations: 0 },
  docs: [MIN_DOC],
};

describe("viewer-data/v2 契约", () => {
  it("版本常量固定，空数据可构造", () => {
    expect(VIEWER_DATA_VERSION).toBe("covenant/viewer-data/v2");
    const empty = emptyViewerData("空");
    expect(empty.version).toBe(VIEWER_DATA_VERSION);
    expect(empty.docs).toEqual([]);
    expect(isViewerData(empty)).toBe(true);
  });

  it("合法 v2 数据通过守卫；v1/缺 docs 拒绝", () => {
    expect(isViewerData(DATA)).toBe(true);
    expect(isViewerData({ version: "covenant/viewer-data/v1", docs: [] })).toBe(false);
    expect(isViewerData({ version: VIEWER_DATA_VERSION })).toBe(false);
    expect(isViewerData(null)).toBe(false);
  });

  it("最小文档形状覆盖 geometry/labels/frames/crossings/legend/catalog/cdv/writeback 字段", () => {
    const doc: ViewerDoc = {
      ...MIN_DOC,
      capabilities: ["legend", "crossings"],
      view: {
        ...MIN_DOC.view,
        crossings: [{ relation: "r.ab", frame: "f.zone" }],
        legend: [{ kind: "container", type: "element", shape: "rounded-box", dash: "", label: "container" }],
        labels: { "l.p0": { rect: { x: 1, y: 2, w: 3, h: 4 } } },
      },
      frames: [
        {
          id: "f.zone",
          kind: "zone",
          name: "区域",
          members: ["e.a"],
          axis: "horizontal",
          order: ["e.a"],
        },
      ],
      labels: [{ id: "l.p0", text: "P0", attach: null, x: 1, y: 2 }],
      catalog: {
        profileRef: "c4-container@1",
        namespaces: ["c4-container@1"],
        kinds: ["container"],
        byKind: { container: { shape: "rounded-box", required: ["tech"], defaults: {} } },
      },
      cdv: { includeClosed: false, elements: {}, relations: {} },
      writeback: { docPath: "demo/arch.cvn.yaml", baseRev: 1, baseHash: "sha256:x" },
    };
    expect(doc.view.crossings?.[0]).toEqual({ relation: "r.ab", frame: "f.zone" });
    expect(doc.frames?.[0].axis).toBe("horizontal");
    expect(doc.catalog?.byKind.container.shape).toBe("rounded-box");
    expect(doc.writeback?.serve).toBeUndefined();
  });
});
