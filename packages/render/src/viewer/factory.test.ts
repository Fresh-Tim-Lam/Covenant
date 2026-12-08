import { describe, expect, it } from "vitest";
import { JSDOM } from "jsdom";
import type { CovenantDoc } from "@covenant/core";
import { layout } from "@covenant/layout";
import { buildCatalog } from "../../../profile/src/catalog";
import { renderSvg } from "../index";
import { renderHtml } from "../html";

/**
 * P0-4：viewer 创建表单/工具栏由构建期 DATA.factory（元素工厂 catalog）驱动；
 * 未知 profile / 空 catalog 时回退旧逻辑（当前 doc 已有 kind + 固定 5 类工具栏）。
 */

function c4Doc(id = "t/factory"): CovenantDoc {
  return {
    covenant: "0.1",
    id,
    profile: "c4-container@1",
    meta: { title: "工厂", purpose: "p", non_goals: [], rev: 1 },
    elements: [
      { id: "e.a", kind: "container", name: "A", summary: "a", tech: "ts" },
      { id: "e.b", kind: "datastore", name: "B", summary: "b", tech: "pg", props: { storage_kind: "rdbms" } },
    ],
    relations: [{ id: "r.ab", kind: "writes", from: "e.a", to: "e.b", summary: "写" }],
    views: [{ id: "v.main", title: "主视图" }],
  };
}

function dfdDoc(): CovenantDoc {
  return {
    covenant: "0.1",
    id: "t/dfd",
    profile: "dfd@1",
    meta: { title: "DFD", purpose: "p", non_goals: [] },
    elements: [
      { id: "e.p", kind: "process", name: "处理", summary: "p" },
      { id: "e.s", kind: "data-store", name: "存储", summary: "s" },
    ],
    relations: [{ id: "r.ps", kind: "flows", from: "e.p", to: "e.s", summary: "流" }],
    views: [{ id: "v.main", title: "DFD" }],
  };
}

function unknownDoc(): CovenantDoc {
  const d = c4Doc("t/unknown");
  d.profile = "mystery@9";
  return d;
}

interface Booted {
  window: JSDOM["window"];
  document: Document;
}

function htmlOf(docs: CovenantDoc[]): string {
  return renderHtml(
    docs.map((d) => {
      const l = layout(d);
      return { doc: d, svg: renderSvg(d, l, { showBadges: false }), layout: l };
    }),
  );
}

function boot(docs: CovenantDoc[] = [c4Doc()], url = "https://example.test/"): Booted {
  const dom = new JSDOM(htmlOf(docs), { runScripts: "dangerously", url });
  const w = dom.window;
  w.document.getElementById("btn-edit")!.dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  return { window: w, document: w.document };
}

function click(w: JSDOM["window"], el: Element): void {
  el.dispatchEvent(new w.MouseEvent("click", { bubbles: true, cancelable: true }));
}

function blankDblclick(w: JSDOM["window"], d: Document): void {
  d.getElementById("stage-wrap")!.dispatchEvent(
    new w.MouseEvent("dblclick", { bubbles: true, cancelable: true, clientX: 320, clientY: 240 }),
  );
}

function dataDoc(d: Document): any {
  return JSON.parse(d.getElementById("covenant-data")!.textContent ?? "{}").docs[0];
}

function kindOptions(d: Document): string[] {
  const sel = d.getElementById("ce-kind") as HTMLSelectElement | null;
  return sel ? Array.from(sel.options).map((o) => o.value) : [];
}

function toolbarKinds(d: Document): string[] {
  return Array.from(d.querySelectorAll(".elem-tb-btn")).map((b) => b.getAttribute("data-kind") ?? "");
}

interface Capture {
  blob: { text: () => Promise<string> } | null;
}

function stubDownload(w: JSDOM["window"]): Capture {
  const state: Capture = { blob: null };
  class CaptureBlob {
    private readonly parts: string[];
    constructor(parts: string[]) {
      this.parts = parts;
    }
    text(): Promise<string> {
      return Promise.resolve(this.parts.join(""));
    }
  }
  // @ts-expect-error 测试内替换浏览器 Blob
  w.Blob = CaptureBlob;
  w.URL.createObjectURL = ((b: unknown) => {
    state.blob = b as { text: () => Promise<string> };
    return "blob:mock";
  }) as typeof w.URL.createObjectURL;
  w.URL.revokeObjectURL = (() => undefined) as typeof w.URL.revokeObjectURL;
  w.HTMLAnchorElement.prototype.click = function () {
    /* 不真正下载 */
  };
  return state;
}

async function exportedPatch(w: JSDOM["window"], d: Document): Promise<any> {
  const cap = stubDownload(w);
  click(w, d.getElementById("btn-export")!);
  expect(cap.blob, "导出补丁应产生下载 Blob").not.toBeNull();
  return JSON.parse(await cap.blob!.text());
}

describe("P0-4 DATA.factory 注入", () => {
  it("构建期按 doc.profile 注入 {profileRef,kinds,byKind}，与 buildCatalog 一致", () => {
    const { document: d } = boot();
    const factory = dataDoc(d).factory;
    const catalog = buildCatalog("c4-container@1");
    expect(factory.profileRef).toBe("c4-container@1");
    expect(factory.kinds).toEqual(catalog.kinds);
    expect(Object.keys(factory.byKind)).toEqual(catalog.kinds);
    expect(factory.byKind.datastore.defaults).toEqual({ storage_kind: "rdbms" });
    expect(factory.byKind.datastore.required).toContain("tech");
  });

  it("创建表单 kind 下拉 == DATA.factory.kinds（profile 顺序）", () => {
    const { window: w, document: d } = boot();
    blankDblclick(w, d);
    expect(kindOptions(d)).toEqual(buildCatalog("c4-container@1").kinds);
  });

  it("工具栏按钮 kind 与 catalog 对齐（c4-container 5 类）", () => {
    const { document: d } = boot();
    expect(toolbarKinds(d)).toEqual(buildCatalog("c4-container@1").kinds);
  });

  it("切换 profile 后工具栏按新 catalog 重建（dfd@1）", () => {
    const { window: w, document: d } = boot([c4Doc(), dfdDoc()]);
    click(w, d.querySelector('#views button[data-doc="t/dfd"]')!);
    expect(toolbarKinds(d)).toEqual(buildCatalog("dfd@1").kinds);
  });
});

describe("P0-4 catalog defaults 生效", () => {
  it("选 datastore 创建：props 取 catalog defaults（storage_kind=rdbms）", async () => {
    const { window: w, document: d } = boot();
    blankDblclick(w, d);
    (d.getElementById("ce-kind") as HTMLSelectElement).value = "datastore";
    (d.getElementById("ce-name") as HTMLInputElement).value = "新存储";
    click(w, d.getElementById("ce-create")!);
    const patch = await exportedPatch(w, d);
    const add = patch.ops.find((o: any) => o.op === "add" && o.path === "/elements/-");
    expect(add.value.kind).toBe("datastore");
    expect(add.value.props).toEqual({ storage_kind: "rdbms" });
  });
});

describe("P0-4 未知 profile 回退旧逻辑", () => {
  it("factory.kinds 为空；下拉回退当前 doc 已有 kind（排序）", () => {
    const { window: w, document: d } = boot([unknownDoc()]);
    const factory = dataDoc(d).factory;
    expect(factory.profileRef).toBe("mystery@9");
    expect(factory.kinds).toEqual([]);
    blankDblclick(w, d);
    expect(kindOptions(d)).toEqual(["container", "datastore"]);
  });

  it("工具栏回退固定 5 类（legacy palette）", () => {
    const { document: d } = boot([unknownDoc()]);
    expect(toolbarKinds(d)).toEqual([
      "container",
      "person",
      "datastore",
      "queue",
      "external-system",
    ]);
  });

  it("?factory=off 强制回退旧逻辑（下拉=已有 kind，工具栏=5 类）", () => {
    const { window: w, document: d } = boot([c4Doc()], "https://example.test/?factory=off");
    blankDblclick(w, d);
    expect(kindOptions(d)).toEqual(["container", "datastore"]);
    expect(toolbarKinds(d)).toEqual([
      "container",
      "person",
      "datastore",
      "queue",
      "external-system",
    ]);
  });
});
