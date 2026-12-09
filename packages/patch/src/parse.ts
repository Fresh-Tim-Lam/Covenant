/**
 * 补丁模型与输入解析：`Patch` / `PatchOp` 契约、JSON 解析、操作分类。
 *
 * 模型与共用诊断构造器放在最底层：gate.ts 只做纯校验、apply.ts 只做文本落盘，
 * 二者都从本文件取类型，避免同目录循环依赖。
 */
import type { Finding } from "@covenant/core";

export interface PatchOp {
  op: string;
  path: string;
  value: unknown;
}

export interface Patch {
  covenant: string;
  doc: string;
  base_rev: number;
  intent: string;
  ops: PatchOp[];
}

/** 状态流转（replace /annotations/<id>/status）的解析结果 */
export interface StatusOp {
  id: string;
  status: string;
}

/** 补丁模块统一的 L4 Finding 构造器（与 validate 的 finding 同形） */
export const finding = (
  code: string,
  message: string,
  fixHint?: string,
): Finding => ({ code, level: "L4", severity: "error", message, fixHint });

export const STATUS_PATH = /^\/annotations\/([^/]+)\/status$/;
export const REMOVE_PATH = /^\/annotations\/([^/]+)$/;
export const ELEMENT_PATH = /^\/elements\/([^/]+)$/;
export const RELATION_PATH = /^\/relations\/([^/]+)$/;

/* 原子模型 A 批字段的 patch 路径（task-34；语义见 gate-atoms.ts） */
export const LABELS_ADD_PATH = "/labels/-";
export const LABEL_PATH = /^\/labels\/([^/]+)$/;
export const RELATION_FIELD_PATH = /^\/relations\/([^/]+)\/(representation|role)$/;
export const FRAME_FIELD_PATH = /^\/frames\/([^/]+)\/(parent|overlap|axis|order)$/;

/* 完整编辑器扩展路径（task-54；gate 语义见 gate-edit.ts，落盘见 text-edit.ts） */
export const FRAMES_ADD_PATH = "/frames/-";
export const ELEMENT_PROPS_PATH = /^\/elements\/([^/]+)\/props\/([^/]*)$/;
export const FRAME_MEMBERS_PATH = /^\/frames\/([^/]+)\/members$/;
export const ELEMENT_FIELD_PATH = /^\/elements\/([^/]+)\/(name|summary|tech|kind)$/;
export const FRAME_PATH = /^\/frames\/([^/]+)$/;
export const VIEW_PIN_PATH = /^\/views\/([^/]+)\/layout\/pins\/([^/]+)$/;
export const LABEL_FIELD_PATH = /^\/labels\/([^/]+)\/(text|attach|anchor|offset|x|y)$/;

/** JSON Pointer token 解码（~1 → /，~0 → ~） */
export const decodePointerToken = (token: string): string =>
  token.replace(/~1/g, "/").replace(/~0/g, "~");

/** 把补丁操作分成：新增批注 / 状态流转 / 未知 */
export interface AnnotationEdit {
  id: string;
  value: Record<string, unknown>;
}

/** task-54 扩展 op 的解析结果 */
export interface ElementPropSet {
  id: string;
  key: string;
  value: unknown;
}

export interface FrameMemberSet {
  id: string;
  members: unknown;
}

export interface ViewPinSet {
  view: string;
  id: string;
  value: unknown;
}

export interface ElementFieldSet {
  id: string;
  field: string;
  value: unknown;
}

export interface LabelFieldSet {
  id: string;
  field: string;
  value: unknown;
}

export function classifyOps(ops: PatchOp[]): {
  adds: PatchOp[];
  statuses: StatusOp[];
  removes: string[];
  edits: AnnotationEdit[];
  elementAdds: PatchOp[];
  elementRemoves: string[];
  relationAdds: PatchOp[];
  relationRemoves: string[];
  labelAdds: PatchOp[];
  labelRemoves: string[];
  labelEdits: AnnotationEdit[];
  elementProps: ElementPropSet[];
  elementFields: ElementFieldSet[];
  frameAdds: PatchOp[];
  frameMemberSets: FrameMemberSet[];
  frameRemoves: string[];
  viewPins: ViewPinSet[];
  labelFieldSets: LabelFieldSet[];
  unknown: PatchOp[];
} {
  const adds: PatchOp[] = [];
  const statuses: StatusOp[] = [];
  const removes: string[] = [];
  const edits: AnnotationEdit[] = [];
  const elementAdds: PatchOp[] = [];
  const elementRemoves: string[] = [];
  const relationAdds: PatchOp[] = [];
  const relationRemoves: string[] = [];
  const labelAdds: PatchOp[] = [];
  const labelRemoves: string[] = [];
  const labelEdits: AnnotationEdit[] = [];
  const elementProps: ElementPropSet[] = [];
  const elementFields: ElementFieldSet[] = [];
  const frameAdds: PatchOp[] = [];
  const frameMemberSets: FrameMemberSet[] = [];
  const frameRemoves: string[] = [];
  const viewPins: ViewPinSet[] = [];
  const labelFieldSets: LabelFieldSet[] = [];
  const unknown: PatchOp[] = [];
  for (const op of ops ?? []) {
    if (op.op === "add" && op.path === "/annotations/-") {
      adds.push(op);
      continue;
    }
    if (op.op === "add" && op.path === "/elements/-") {
      elementAdds.push(op);
      continue;
    }
    if (op.op === "add" && op.path === "/relations/-") {
      relationAdds.push(op);
      continue;
    }
    if (op.op === "add" && op.path === LABELS_ADD_PATH) {
      labelAdds.push(op);
      continue;
    }
    if (op.op === "add" && op.path === FRAMES_ADD_PATH) {
      frameAdds.push(op);
      continue;
    }
    const pm = ELEMENT_PROPS_PATH.exec(op.path ?? "");
    if (op.op === "replace" && pm) {
      elementProps.push({ id: pm[1]!, key: decodePointerToken(pm[2] ?? ""), value: op.value });
      continue;
    }
    const ef = ELEMENT_FIELD_PATH.exec(op.path ?? "");
    if (op.op === "replace" && ef) {
      elementFields.push({ id: ef[1]!, field: ef[2]!, value: op.value });
      continue;
    }
    const fr = FRAME_PATH.exec(op.path ?? "");
    if (op.op === "remove" && fr) {
      frameRemoves.push(fr[1]!);
      continue;
    }
    const vp = VIEW_PIN_PATH.exec(op.path ?? "");
    if (op.op === "replace" && vp) {
      viewPins.push({ view: vp[1]!, id: decodePointerToken(vp[2] ?? ""), value: op.value });
      continue;
    }

    const fm = FRAME_MEMBERS_PATH.exec(op.path ?? "");
    if (op.op === "replace" && fm) {
      frameMemberSets.push({ id: fm[1]!, members: op.value });
      continue;
    }
    const lf = LABEL_FIELD_PATH.exec(op.path ?? "");
    if (op.op === "replace" && lf) {
      labelFieldSets.push({ id: lf[1]!, field: lf[2]!, value: op.value });
      continue;
    }
    const lb = LABEL_PATH.exec(op.path ?? "");
    if (op.op === "remove" && lb) {
      labelRemoves.push(lb[1]!);
      continue;
    }
    if (op.op === "replace" && lb) {
      labelEdits.push({ id: lb[1]!, value: (op.value ?? {}) as Record<string, unknown> });
      continue;
    }
    const em = ELEMENT_PATH.exec(op.path ?? "");
    if (op.op === "remove" && em) {
      elementRemoves.push(em[1]!);
      continue;
    }
    const rm2 = RELATION_PATH.exec(op.path ?? "");
    if (op.op === "remove" && rm2) {
      relationRemoves.push(rm2[1]!);
      continue;
    }
    const m = STATUS_PATH.exec(op.path ?? "");
    if (op.op === "replace" && m) {
      statuses.push({ id: m[1]!, status: String(op.value) });
      continue;
    }
    const rm = REMOVE_PATH.exec(op.path ?? "");
    if (op.op === "remove" && rm) {
      removes.push(rm[1]!);
      continue;
    }
    if (op.op === "replace" && rm) {
      edits.push({ id: rm[1]!, value: (op.value ?? {}) as Record<string, unknown> });
      continue;
    }
    unknown.push(op);
  }
  return {
    adds,
    statuses,
    removes,
    edits,
    elementAdds,
    elementRemoves,
    relationAdds,
    relationRemoves,
    labelAdds,
    labelRemoves,
    labelEdits,
    elementProps,
    elementFields,
    frameRemoves,
    viewPins,
    frameAdds,
    frameMemberSets,
    labelFieldSets,
    unknown,
  };
}

export function parsePatch(text: string, file = "patch.json"): { patch?: Patch; findings: Finding[] } {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (e) {
    return { findings: [finding("patch/json", `补丁不是合法 JSON: ${(e as Error).message}`)] };
  }
  const p = data as Partial<Patch>;
  const findings: Finding[] = [];
  if (typeof p.doc !== "string") findings.push(finding("patch/schema", "缺少 doc"));
  if (typeof p.base_rev !== "number") findings.push(finding("patch/schema", "缺少 base_rev"));
  if (typeof p.intent !== "string") findings.push(finding("patch/schema", "缺少 intent"));
  if (!Array.isArray(p.ops)) findings.push(finding("patch/schema", "缺少 ops 数组"));
  if (findings.length > 0) return { findings };
  return { patch: p as Patch, findings: [] };
}
