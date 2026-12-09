/**
 * M3a 编辑器控制器：工具栏 / 表单弹窗 / pending / 撤销重做 / 导出。
 * 只进 pending，不直接改 DATA 与 SVG；导出 patch 供 CLI apply。
 */
import type { ViewerDoc } from "../../contract/viewer-data";
import { PendingStore, deleteBlockers, deleteOps, exportPatch, stageDraft } from "./commands";
import { EDITOR_CSS, dialogHtml, formHtml, readValues, showErrors } from "./form";
import {
  formSpecFor,
  valuesFromEntity,
  type EditKind,
  type FormSpec,
} from "./schema";
import { validateDraft } from "./validate";

type Values = Record<string, unknown>
export interface EditorOptions {
  root?: HTMLElement;
  onChange?: (pending: number) => void;
}

const escAttr = (s: unknown): string =>
  String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

function entityOf(doc: ViewerDoc, kind: EditKind, id: string): Record<string, unknown> | undefined {  if (kind === "element") return (doc.elements ?? []).find((e) => e.id === id) as unknown as Record<string, unknown> | undefined;
  if (kind === "relation") return (doc.relations ?? []).find((r) => r.id === id) as unknown as Record<string, unknown> | undefined;
  if (kind === "frame") return (doc.frames ?? []).find((f) => f.id === id) as unknown as Record<string, unknown> | undefined;
  return (doc.labels ?? []).find((l) => l.id === id) as unknown as Record<string, unknown> | undefined;
}

export class EditorController {
  readonly store = new PendingStore();
  editMode = false;
  private doc: ViewerDoc;
  private root: HTMLElement;
  private onChange?: (pending: number) => void;
  private bar: HTMLElement;
  private dialog: HTMLElement | null = null;
  private kind: EditKind = "element";
  private editingId: string | undefined;
  private deleteArmed = false;

  constructor(doc: ViewerDoc, opts: EditorOptions = {}) {
    this.doc = doc;
    this.root = opts.root ?? document.body;
    this.onChange = opts.onChange;
    if (!document.getElementById("cvn-editor-style")) {
      const st = document.createElement("style");
      st.id = "cvn-editor-style";
      st.textContent = EDITOR_CSS;
      document.head.appendChild(st);
    }
    this.bar = document.createElement("div");
    this.bar.className = "cvn-editor-bar";
    this.bar.innerHTML =
      `<button type="button" class="cvn-edit-toggle">编辑模式</button>` +
      `<button type="button" class="cvn-new-btn">新建</button>` +
      `<select class="cvn-edit-target"><option value="">编辑已有…</option></select>` +
      `<button type="button" class="cvn-undo-btn">撤销</button>` +
      `<button type="button" class="cvn-redo-btn">重做</button>` +
      `<button type="button" class="cvn-export-btn">导出补丁</button>` +
      `<span class="cvn-pending">pending 0</span>`;
    this.root.appendChild(this.bar);
    this.bar.querySelector(".cvn-edit-toggle")!.addEventListener("click", () => this.toggleEdit());
    this.bar.querySelector(".cvn-new-btn")!.addEventListener("click", () => this.openCreate());
    this.bar.querySelector<HTMLSelectElement>(".cvn-edit-target")!.addEventListener("change", (ev) => {
      const value = (ev.target as HTMLSelectElement).value;
      const [kind, id] = value.split("|");
      if (kind && id) this.openEdit(kind as EditKind, id);
    });
    this.bar.querySelector(".cvn-undo-btn")!.addEventListener("click", () => this.undo());
    this.bar.querySelector(".cvn-redo-btn")!.addEventListener("click", () => this.redo());
    this.bar.querySelector(".cvn-export-btn")!.addEventListener("click", () => this.openExport());
    this.root.addEventListener("click", this.onRootClick);
    this.root.addEventListener("contextmenu", this.onContextMenu);
    this.populateTargets();
    this.renderPending();
  }

  get pendingCount(): number {
    return this.store.size;
  }
  get exportJSON(): string {
    return exportPatch(this.doc, this.store);
  }
  setDoc(doc: ViewerDoc): void {
    this.doc = doc;
    this.store.clear();
    this.populateTargets();
    this.renderPending();
    this.closeDialog();
  }
  destroy(): void {
    this.closeDialog();
    this.bar.remove();
    this.root.removeEventListener("click", this.onRootClick);
    this.root.removeEventListener("contextmenu", this.onContextMenu);
  }

  toggleEdit(): void {
    this.editMode = !this.editMode;
    this.bar.querySelector(".cvn-edit-toggle")!.classList.toggle("on", this.editMode);
    if (!this.editMode) this.closeDialog();
  }

  private onRootClick = (ev: Event): void => {
    if (!this.editMode) return;
    const el = ev.target as Element;
    if (el.closest(".cvn-editor-bar, .cvn-editor-dialog")) return;
    const node = el.closest(".node[data-id]") as Element | null;
    const edge = el.closest(".edge[data-id]") as Element | null;
    const kind: EditKind | null = node ? "element" : edge ? "relation" : null;
    const id = node?.getAttribute("data-id") ?? edge?.getAttribute("data-id");
    if (!kind || !id || !entityOf(this.doc, kind, id)) return;
    ev.stopPropagation();
    this.openEdit(kind, id);
  };

  private onContextMenu = (ev: Event): void => {
    if (!this.editMode) return;
    const el = ev.target as Element;
    const node = el.closest(".node[data-id]") as Element | null;
    const edge = el.closest(".edge[data-id]") as Element | null;
    const kind: EditKind | null = node ? "element" : edge ? "relation" : null;
    const id = node?.getAttribute("data-id") ?? edge?.getAttribute("data-id");
    if (!kind || !id || !entityOf(this.doc, kind, id)) return;
    ev.preventDefault();
    ev.stopPropagation();
    this.openEdit(kind, id);
  };

  openCreate(kind: EditKind = this.kind): void {
    this.kind = kind;
    this.editingId = undefined;
    this.openDialog(kind, {});
  }

  openEdit(kind: EditKind, id: string): void {
    const entity = entityOf(this.doc, kind, id);
    if (!entity) return;
    this.kind = kind;
    this.editingId = id;
    this.openDialog(kind, valuesFromEntity(kind, entity as never));
  }

  undo(): void {
    this.store.undo();
    this.renderPending();
  }
  redo(): void {
    this.store.redo();
    this.renderPending();
  }

  /** 供批注等外部模块把命令并入同一 pending/导出。 */
  addExternalCommand(label: string, ops: Parameters<PendingStore["add"]>[1]): void {
    this.store.add(label, ops);
    this.renderPending();
  }

  private openDialog(kind: EditKind, values: Values): void {
    this.closeDialog();
    const spec = formSpecFor(kind, this.doc, values);
    const wrap = document.createElement("div");
    wrap.innerHTML = dialogHtml(spec.title);
    this.dialog = wrap.firstElementChild as HTMLElement;
    this.root.appendChild(this.dialog);
    this.fillForm(kind, values);
    this.dialog.querySelector(".cvn-dialog-close")!.addEventListener("click", () => this.closeDialog());
    this.dialog.querySelector(".cvn-cancel-btn")!.addEventListener("click", () => this.closeDialog());
    this.dialog.querySelector(".cvn-save-btn")!.addEventListener("click", () => this.save());
    this.dialog.querySelector(".cvn-delete-btn")!.addEventListener("click", () => this.remove());
    const kindSelect = this.dialog.querySelector<HTMLSelectElement>(".cvn-entity-kind")!;
    kindSelect.value = kind;
    kindSelect.disabled = Boolean(this.editingId);
    kindSelect.addEventListener("change", () => {
      if (this.editingId) return;
      this.kind = kindSelect.value as EditKind;
      this.openCreate(this.kind);
    });
    const del = this.dialog.querySelector<HTMLElement>(".cvn-delete-btn")!;
    del.style.display = this.editingId ? "" : "none";
  }

  private fillForm(kind: EditKind, values: Values): void {
    if (!this.dialog) return;
    const form = this.dialog.querySelector<HTMLElement>(".cvn-editor-form")!;
    const spec = formSpecFor(kind, this.doc, values);
    form.innerHTML = formHtml(spec) + this.shapeHtml(spec);
    form.addEventListener("change", (ev) => {
      const target = ev.target as HTMLSelectElement;
      if (target.name !== "kind" || this.kind !== "element") return;
      const values = readValues(form);
      this.fillForm(this.kind, values);
    });
    this.deleteArmed = false;
    const del = this.dialog.querySelector(".cvn-delete-btn");
    if (del) del.textContent = "删除";
    this.dialog.querySelector(".cvn-dialog-kind")!.setAttribute("data-kind", kind);
  }

  private shapeHtml(spec: FormSpec): string {
    if (!spec.shape) return "";
    return `<label class="cvn-field" data-field="shape"><span>shape（只读）</span><input type="text" value="${spec.shape}" readonly></label>`;
  }

  private save(): void {
    if (!this.dialog) return;
    const form = this.dialog.querySelector<HTMLElement>(".cvn-editor-form")!;
    const values = readValues(form);
    const errors = validateDraft(this.kind, values, this.doc, this.editingId);
    showErrors(form, errors);
    const err = this.dialog.querySelector<HTMLElement>(".cvn-dialog-error")!;
    err.textContent = Object.values(errors)[0] ?? "";
    if (Object.keys(errors).length > 0) return;
    stageDraft(this.store, this.kind, values, this.doc, this.editingId);
    this.closeDialog();
    this.renderPending();
  }

  private remove(): void {
    if (!this.dialog || !this.editingId) return;
    const id = this.editingId;
    const blockers = deleteBlockers(this.kind, id, this.doc);
    if (blockers.length > 0) {
      this.dialog.querySelector<HTMLElement>(".cvn-dialog-error")!.textContent = blockers.join("；");
      return;
    }
    if (!this.deleteArmed) {
      this.deleteArmed = true;
      const btn = this.dialog.querySelector<HTMLElement>(".cvn-delete-btn")!;
      btn.textContent = "确认删除";
      return;
    }
    this.store.add(`删除${this.kind} ${id}`, deleteOps(this.kind, id));
    this.closeDialog();
    this.renderPending();
  }

  private openExport(): void {
    this.closeDialog();
    const wrap = document.createElement("div");
    wrap.innerHTML = dialogHtml("导出补丁（covenant/patch JSON）");
    this.dialog = wrap.firstElementChild as HTMLElement;
    this.root.appendChild(this.dialog);
    const kind = this.dialog.querySelector<HTMLElement>(".cvn-dialog-kind")!;
    kind.innerHTML = `<textarea class="cvn-export" readonly>${this.exportJSON.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!)}</textarea>`;
    this.dialog.querySelector(".cvn-dialog-close")!.addEventListener("click", () => this.closeDialog());
    this.dialog.querySelector(".cvn-cancel-btn")!.addEventListener("click", () => this.closeDialog());
    this.dialog.querySelector(".cvn-save-btn")!.addEventListener("click", () => this.closeDialog());
    const del = this.dialog.querySelector<HTMLElement>(".cvn-delete-btn")!;
    del.style.display = "none";
    (this.dialog.querySelector(".cvn-editor-form") as HTMLElement).style.display = "none";
  }

  private closeDialog(): void {
    this.dialog?.remove();
    this.dialog = null;
    this.deleteArmed = false;
  }

  private renderPending(): void {
    const el = this.bar.querySelector<HTMLElement>(".cvn-pending");
    if (el) el.textContent = `pending ${this.store.size}`;
    this.onChange?.(this.store.size);
  }

  private populateTargets(): void {
    const sel = this.bar.querySelector<HTMLSelectElement>(".cvn-edit-target");
    if (!sel) return;
    const opts: string[] = ['<option value="">编辑已有…</option>'];
    for (const [kind, label] of [
      ["element", "元素"],
      ["relation", "关系"],
      ["frame", "区域"],
      ["label", "标签"],
    ] as const) {
      for (const entity of (this.doc as unknown as Record<string, Array<{ id: string; name?: string; text?: string }>>)[
        kind === "element" ? "elements" : kind === "relation" ? "relations" : kind === "frame" ? "frames" : "labels"
      ] ?? []) {
        const text = entity.name ?? entity.text ?? entity.id;
        opts.push(`<option value="${kind}|${escAttr(entity.id)}">${label} · ${escAttr(text)}</option>`);
      }
    }
    sel.innerHTML = opts.join("");
  }
}
