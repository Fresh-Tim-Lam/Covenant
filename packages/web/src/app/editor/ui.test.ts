import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { JSDOM } from "jsdom";
import { parsePatch } from "@covenant/patch";
import { fixtureDoc } from "./fixture";
import { EditorController } from "./ui";

function set(container: ParentNode, name: string, value: string): void {
  const el = container.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(`[name="${name}"]`)!;
  el.value = value;
  el.dispatchEvent(new (el.ownerDocument.defaultView as typeof window).Event("change", { bubbles: true }));
}

describe("M3a 编辑器 jsdom", () => {
  let dom: JSDOM;
  let editor: EditorController;
  beforeEach(() => {
    dom = new JSDOM("<!doctype html><html><head></head><body></body></html>", { url: "https://example.test/" });
    vi.stubGlobal("document", dom.window.document);
    vi.stubGlobal("window", dom.window);
    vi.stubGlobal("MouseEvent", dom.window.MouseEvent);
    editor = new EditorController(fixtureDoc());
  });
  afterEach(() => {
    editor.destroy();
    dom.window.close();
    vi.unstubAllGlobals();
  });

  it("工具栏/编辑模式/pending 计数", () => {
    expect(document.querySelector(".cvn-editor-bar")).not.toBeNull();
    expect(document.querySelector(".cvn-pending")!.textContent).toContain("pending 0");
    editor.toggleEdit();
    expect(editor.editMode).toBe(true);
    expect(document.querySelector(".cvn-edit-toggle")!.classList.contains("on")).toBe(true);
  });

  it("表单校验：必填 props 缺失/枚举非法不提交", () => {
    editor.openCreate("element");
    const dialog = document.querySelector(".cvn-editor-dialog")!;
    set(dialog, "kind", "datastore");
    set(dialog, "id", "e.new");
    set(dialog, "name", "N");
    set(dialog, "props.storage_kind", "");
    (dialog.querySelector(".cvn-save-btn") as HTMLElement).click();
    expect(editor.pendingCount).toBe(0);
    expect(dialog.querySelector(".cvn-dialog-error")!.textContent).toContain("必填");
    set(dialog, "props.storage_kind", "sqlite");
    (dialog.querySelector(".cvn-save-btn") as HTMLElement).click();
    expect(editor.pendingCount).toBe(0);
    set(dialog, "props.storage_kind", "kv");
    (dialog.querySelector(".cvn-save-btn") as HTMLElement).click();
    expect(editor.pendingCount).toBe(1);
    expect(document.querySelector(".cvn-editor-dialog")).toBeNull();
  });

  it("编辑已有元素生成 replace；删除需二次确认；撤销/重做", () => {
    editor.openEdit("label", "l.a");
    const dialog = document.querySelector(".cvn-editor-dialog")!;
    expect((dialog.querySelector('[name="text"]') as HTMLInputElement).value).toBe("标签");
    set(dialog, "text", "新标签");
    (dialog.querySelector(".cvn-save-btn") as HTMLElement).click();
    expect(editor.store.ops()).toContainEqual({ op: "replace", path: "/labels/l.a/text", value: "新标签" });

    editor.openEdit("label", "l.a");
    const del = document.querySelector(".cvn-delete-btn") as HTMLElement;
    del.click();
    expect(del.textContent).toBe("确认删除");
    expect(editor.pendingCount).toBe(1);
    del.click();
    expect(editor.store.ops()).toContainEqual({ op: "remove", path: "/labels/l.a", value: null });
    expect(editor.pendingCount).toBe(2);

    editor.undo();
    expect(editor.pendingCount).toBe(1);
    editor.redo();
    expect(editor.pendingCount).toBe(2);
  });

  it("导出补丁：covenant/patch JSON 可解析", () => {
    editor.openCreate("element");
    const dialog = document.querySelector(".cvn-editor-dialog")!;
    set(dialog, "kind", "container");
    set(dialog, "id", "e.new");
    set(dialog, "name", "N");
    (dialog.querySelector(".cvn-save-btn") as HTMLElement).click();
    expect(editor.pendingCount).toBe(1);
    (document.querySelector(".cvn-export-btn") as HTMLElement).click();
    const text = document.querySelector(".cvn-export") as HTMLTextAreaElement;
    const parsed = parsePatch(text.value);
    expect(parsed.findings).toEqual([]);
    expect(parsed.patch!.ops[0]).toMatchObject({ op: "add", path: "/elements/-" });
    expect(editor.exportJSON).toContain('"covenant": "0.1"');
  });
});
