import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import type { ViewerDoc } from "../contract/viewer-data";
import { AnnotationController } from "./annotations";
import { EditorController } from "./editor";

function makeDoc(withAnnotations = true): ViewerDoc {
  return {
    key: "d",
    docId: "d",
    viewId: null,
    title: "D",
    view: {
      size: { width: 800, height: 600 },
      layout: { nodes: { "e.a": { x: 40, y: 20, w: 100, h: 40 } } },
      anchors: { elements: { "e.a": { x: 100, y: 20 } }, relations: { "r.ab": { x: 200, y: 100 } } },
      centers: { elements: {}, relations: {} },
      segments: { "r.ab": { points: [[100, 100], [200, 100], [300, 100]], segmentCount: 2 } },
      frames: { "f.z": { rect: { x: 20, y: 10, w: 200, h: 120 } } },
      crossings: [],
      legend: [],
      labels: {},
    },
    elements: [{ id: "e.a", kind: "container", name: "A" }],
    relations: [{ id: "r.ab", kind: "calls", from: "e.a", to: "e.a" }],
    frames: [{ id: "f.z", kind: "region", name: "Z", members: ["e.a"] }],
    annotations: withAnnotations
      ? [
          { id: "a.01JAY0000000000000000", target: { kind: "element", id: "e.a" }, type: "risk", severity: "high", title: "风险 A", body: "body A", status: "open", author: "human:me", at: "2026-01-01T00:00:00Z" },
          { id: "a.01JAY0000000000000001", target: { kind: "element", id: "e.a" }, type: "todo", severity: "low", title: "二", status: "ack", author: "human:me", at: "2026-01-02T00:00:00Z" },
          { id: "a.01JAY0000000000000002", target: { kind: "relation", id: "r.ab" }, type: "risk", severity: "medium", title: "整边", status: "open", author: "human:me", at: "2026-01-03T00:00:00Z" },
          { id: "a.01JAY0000000000000003", target: { kind: "relation", id: "r.ab", segment: 0 }, type: "risk", severity: "medium", title: "段", status: "open", author: "human:me", at: "2026-01-04T00:00:00Z" },
          { id: "a.01JAY0000000000000004", target: { kind: "frame", id: "f.z" }, type: "question", severity: "low", title: "区域", status: "open", author: "human:me", at: "2026-01-05T00:00:00Z" },
          { id: "a.01JAY0000000000000005", target: { kind: "document", id: "d" }, type: "decision", severity: "low", title: "文档", status: "open", author: "human:me", at: "2026-01-06T00:00:00Z" },
        ]
      : [],
    annotationCounts: withAnnotations
      ? { "element|e.a|": 2, "relation|r.ab|": 1, "relation|r.ab|0": 1, "frame|f.z|": 1, "document|": 1 }
      : {},
  } as unknown as ViewerDoc;
}

function makeSvg(): SVGSVGElement {
  return document.querySelector("svg") as unknown as SVGSVGElement;
}

describe("M4b 批注角标/查看/新增补丁", () => {
  let dom: JSDOM;
  let ctrl: AnnotationController;
  let staged: { label: string; ops: unknown[] }[];
  beforeEach(() => {
    dom = new JSDOM("<!doctype html><html><head></head><body><svg></svg></body></html>", { url: "https://example.test/" });
    vi.stubGlobal("document", dom.window.document);
    vi.stubGlobal("window", dom.window);
    vi.stubGlobal("MouseEvent", dom.window.MouseEvent);
    staged = [];
    ctrl = new AnnotationController({ stage: (label, ops) => staged.push({ label, ops }) });
  });
  afterEach(() => {
    ctrl.destroy();
    dom.window.close();
    vi.unstubAllGlobals();
  });

  it("角标按 target 计数渲染：元素/整边/段/区域，document 不画角标", () => {
    ctrl.setDoc(makeDoc(), makeSvg());
    const svg = makeSvg();
    expect(svg.querySelectorAll("#cvn-badges circle")).toHaveLength(4);
    const el = svg.querySelector('#cvn-badges circle[data-kind="element"][data-id="e.a"]')!;
    expect(el.getAttribute("cx")).toBe("100");
    expect(el.getAttribute("data-count")).toBe("2");
    expect(svg.querySelector('#cvn-badges circle[data-kind="relation"][data-seg="0"]')).not.toBeNull();
    expect(svg.querySelector('#cvn-badges circle[data-kind="frame"]')).not.toBeNull();
    expect(svg.querySelector('#cvn-badges circle[data-kind="document"]')).toBeNull();
  });

  it("点击角标开窗显示 title/body/status/author", () => {
    ctrl.setDoc(makeDoc(), makeSvg());
    const badge = makeSvg().querySelector('#cvn-badges circle[data-kind="element"]')!;
    badge.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
    expect(ctrl.dialogOpen).toBe(true);
    const dlg = document.getElementById("cvn-ann-dialog")!;
    expect(dlg.textContent).toContain("风险 A");
    expect(dlg.textContent).toContain("body A");
    expect(dlg.textContent).toContain("open");
    expect(dlg.textContent).toContain("human:me");
  });

  it("新增批注生成 add /annotations/- op（合法 id/status/target/author）", () => {
    ctrl.setDoc(makeDoc(), makeSvg());
    ctrl.openForm();
    const dlg = document.getElementById("cvn-ann-dialog")!;
    (dlg.querySelector('[name="title"]') as HTMLInputElement).value = "新批注";
    (dlg.querySelector('[name="body"]') as HTMLTextAreaElement).value = "说明";
    (dlg.querySelector('[name="target"]') as HTMLSelectElement).value = "element|e.a";
    (dlg.querySelector('[name="status"]') as HTMLSelectElement).value = "open";
    (dlg.querySelector(".cvn-ann-save") as HTMLElement).click();
    expect(staged).toHaveLength(1);
    const op = staged[0]!.ops[0] as { op: string; path: string; value: Record<string, unknown> };
    expect(op.op).toBe("add");
    expect(op.path).toBe("/annotations/-");
    expect(op.value.title).toBe("新批注");
    expect(op.value.status).toBe("open");
    expect(op.value.author).toBe("human:local");
    expect(op.value.target).toEqual({ kind: "element", id: "e.a" });
    expect(String(op.value.id)).toMatch(/^a\.[0-9A-HJKMNP-TV-Z]{12,26}$/);
    expect(ctrl.dialogOpen).toBe(false);
  });

  it("切图刷新角标；无批注时零残留", () => {
    ctrl.setDoc(makeDoc(), makeSvg());
    expect(ctrl.badgeCount).toBe(4);
    ctrl.setDoc(makeDoc(false), makeSvg());
    expect(makeSvg().querySelector("#cvn-badges")).toBeNull();
    expect(ctrl.badgeCount).toBe(0);
  });

  it("初始无批注不产生角标组", () => {
    ctrl.setDoc(makeDoc(false), makeSvg());
    expect(makeSvg().querySelector("#cvn-badges")).toBeNull();
    expect(document.getElementById("cvn-ann-add")).not.toBeNull();
  });

  it("新增批注并入编辑器 pending，导出 patch 含 /annotations/-", () => {
    const editor = new EditorController(makeDoc());
    const ann = new AnnotationController({
      stage: (label, ops) => editor.addExternalCommand(label, ops),
    });
    ann.setDoc(makeDoc(), makeSvg());
    ann.openForm();
    const dlg = document.getElementById("cvn-ann-dialog")!;
    (dlg.querySelector('[name="title"]') as HTMLInputElement).value = "合流";
    (dlg.querySelector('[name="target"]') as HTMLSelectElement).value = "document|";
    (dlg.querySelector(".cvn-ann-save") as HTMLElement).click();
    expect(editor.pendingCount).toBe(1);
    const patch = JSON.parse(editor.exportJSON) as { ops: { op: string; path: string }[] };
    expect(patch.ops[0]).toMatchObject({ op: "add", path: "/annotations/-" });
    ann.destroy();
    editor.destroy();
  });
});
