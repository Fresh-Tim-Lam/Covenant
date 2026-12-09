/**
 * M3a pending 命令与 patch 导出：op 形式对齐 CLI 补丁（add/remove/replace）。
 * 只进本地 pending，不改 DATA；撤销/重做为命令级（一条命令可含多 op）。
 */
import type { ViewerDoc, ViewerElement, ViewerFrame, ViewerLabel, ViewerRelation } from "../../contract/viewer-data";
import { entityFromDraft, type EditKind } from "./schema";

/** 与 CLI @covenant/patch 的 PatchOp 同形；运行时零依赖本地声明。 */
export interface PatchOp {
  op: string;
  path: string;
  value: unknown;
}
export interface PendingCommand {
  label: string;
  ops: PatchOp[];
}
type Values = Record<string, unknown>;
const ADD_PATH: Record<EditKind, string> = {
  element: "/elements/-",
  relation: "/relations/-",
  frame: "/frames/-",
  label: "/labels/-",
};
const REMOVE_PATH: Record<EditKind, string> = {
  element: "/elements",
  relation: "/relations",
  frame: "/frames",
  label: "/labels",
};
const token = (s: string): string => s.replace(/~/g, "~0").replace(/\//g, "~1");
const same = (a: unknown, b: unknown): boolean => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

export class PendingStore {
  private commands: PendingCommand[] = [];
  private redoStack: PendingCommand[] = [];

  get size(): number {
    return this.commands.length;
  }
  get undoSize(): number {
    return this.commands.length;
  }
  get redoSize(): number {
    return this.redoStack.length;
  }
  get lastCommand(): PendingCommand | undefined {
    return this.commands[this.commands.length - 1];
  }
  all(): PendingCommand[] {
    return [...this.commands];
  }
  ops(): PatchOp[] {
    return this.commands.flatMap((c) => c.ops);
  }
  add(label: string, ops: PatchOp[]): void {
    if (ops.length === 0) return;
    this.commands.push({ label, ops });
    this.redoStack = [];
  }
  undo(): PendingCommand | undefined {
    const cmd = this.commands.pop();
    if (cmd) this.redoStack.push(cmd);
    return cmd;
  }
  redo(): PendingCommand | undefined {
    const cmd = this.redoStack.pop();
    if (cmd) this.commands.push(cmd);
    return cmd;
  }
  clear(): void {
    this.commands = [];
    this.redoStack = [];
  }
}

export function addOps(kind: EditKind, values: Values): PatchOp[] {
  return [{ op: "add", path: ADD_PATH[kind], value: entityFromDraft(kind, values) }];
}

export function deleteOps(kind: EditKind, id: string): PatchOp[] {
  return [{ op: "remove", path: `${REMOVE_PATH[kind]}/${token(id)}`, value: null }];
}

/** 删除前置引用检查（本地先拦；服务端 gate 仍会复验）。 */
export function deleteBlockers(kind: EditKind, id: string, doc: ViewerDoc): string[] {
  const out: string[] = [];
  if (kind === "element") {
    for (const r of doc.relations ?? []) if (r.from === id || r.to === id) out.push(`关系 ${r.id} 引用`);
    for (const f of doc.frames ?? []) if ((f.members ?? []).includes(id)) out.push(`区域 ${f.id} 成员引用`);
    for (const l of doc.labels ?? []) if (l.attach?.kind === "element" && l.attach.id === id) out.push(`标签 ${l.id} 引用`);
  } else if (kind === "relation") {
    for (const l of doc.labels ?? []) if (l.attach?.kind === "relation" && l.attach.id === id) out.push(`标签 ${l.id} 引用`);
  } else if (kind === "frame") {
    for (const f of doc.frames ?? []) if (f.parent === id || (f.overlap ?? []).includes(id)) out.push(`区域 ${f.id} 引用`);
    for (const l of doc.labels ?? []) if (l.attach?.kind === "frame" && l.attach.id === id) out.push(`标签 ${l.id} 引用`);
  }
  return out;
}

function findEntity(kind: EditKind, id: string, doc: ViewerDoc): Record<string, unknown> | undefined {
  if (kind === "element") return (doc.elements ?? []).find((e) => e.id === id) as unknown as Record<string, unknown> | undefined;
  if (kind === "relation") return (doc.relations ?? []).find((r) => r.id === id) as unknown as Record<string, unknown> | undefined;
  if (kind === "frame") return (doc.frames ?? []).find((f) => f.id === id) as unknown as Record<string, unknown> | undefined;
  return (doc.labels ?? []).find((l) => l.id === id) as unknown as Record<string, unknown> | undefined;
}

/** 编辑已有实体：只生成实际变化的 replace op（元素 props/kind/name/summary/tech，关系字段，区域成员等）。 */
export function updateOps(kind: EditKind, id: string, values: Values, doc: ViewerDoc): PatchOp[] {
  const before = findEntity(kind, id, doc);
  if (!before) return [];
  const draft = entityFromDraft(kind, values);
  const ops: PatchOp[] = [];
  const idToken = token(id);
  const set = (path: string, value: unknown): void => {
    ops.push({ op: "replace", path, value });
  };
  if (kind === "element") {
    const b = before as unknown as ViewerElement;
    for (const field of ["kind", "name", "summary", "tech"] as const) {
      if (!same(b[field], draft[field])) set(`/elements/${idToken}/${field}`, draft[field]);
    }
    const oldProps = (b.props ?? {}) as Record<string, unknown>;
    const nextProps = (draft.props ?? {}) as Record<string, unknown>;
    for (const [key, value] of Object.entries(nextProps)) {
      if (!same(oldProps[key], value)) set(`/elements/${idToken}/props/${token(key)}`, value);
    }
  } else if (kind === "relation") {
    const b = before as unknown as ViewerRelation;
    for (const field of ["kind", "from", "to", "summary", "representation", "role"] as const) {
      if (!same(b[field], draft[field])) set(`/relations/${idToken}/${field}`, draft[field]);
    }
  } else if (kind === "frame") {
    const b = before as unknown as ViewerFrame;
    for (const field of ["kind", "name", "members", "axis", "parent", "overlap"] as const) {
      if (!same(b[field], draft[field])) set(`/frames/${idToken}/${field}`, draft[field]);
    }
  } else {
    const b = before as unknown as ViewerLabel;
    for (const field of ["text", "attach", "anchor", "x", "y"] as const) {
      if (!same(b[field], draft[field])) set(`/labels/${idToken}/${field}`, draft[field]);
    }
  }
  return ops;
}

export interface PatchFile {
  covenant: string;
  doc: string;
  base_rev: number;
  intent: string;
  ops: PatchOp[];
}

export function patchFile(doc: ViewerDoc, store: PendingStore, intent = "M3a editor pending changes"): PatchFile {
  return {
    covenant: "0.1",
    doc: doc.docId,
    base_rev: doc.rev ?? 0,
    intent,
    ops: store.ops(),
  };
}

export function exportPatch(doc: ViewerDoc, store: PendingStore, intent?: string): string {
  return JSON.stringify(patchFile(doc, store, intent), null, 2);
}

/** 表单字段变化 → 单条待提交命令（创建/编辑/删除共用入口）。 */
export function stageDraft(
  store: PendingStore,
  kind: EditKind,
  values: Values,
  doc: ViewerDoc,
  editingId?: string,
): PendingCommand | null {
  if (editingId) {
    const ops = updateOps(kind, editingId, values, doc);
    if (ops.length === 0) return null;
    const cmd = { label: `编辑${kind} ${editingId}`, ops };
    store.add(cmd.label, cmd.ops);
    return cmd;
  }
  const ops = addOps(kind, values);
  const cmd = { label: `新建${kind} ${String(values.id ?? "")}`, ops };
  store.add(cmd.label, cmd.ops);
  return cmd;
}
