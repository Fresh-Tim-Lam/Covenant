/**
 * gate 的"完整编辑器前置"op 校验（task-54）：element props / frame 新建 / frame members / label 字段。
 *
 * 分工：字段形状由 gate-shape 判定；跨对象规则（成员悬空、order⊆members、label 交叉字段、
 * propEnums/requiredProps）由 gate-pipeline 统一用 validateL2/L3 差集镜像，不复制 validate 逻辑。
 *
 * 依据：docs/design/frontend-architecture-v1.md §4.2/§8.3。
 */
import type { CovenantDoc, Finding, FrameDef, LabelDef } from "@covenant/core";
import {
  asObject,
  checkFrameShape,
  checkLabelShape,
  ELEMENT_REF,
  FRAME_FIELDS,
  FRAME_ID,
  LABEL_FIELDS,
  ROLE,
  withFrameField,
} from "./gate-shape";
import { atomFinding } from "./gate-mirror";
import { decodePointerToken, ELEMENT_FIELD_PATH, ELEMENT_PROPS_PATH, FRAME_MEMBERS_PATH, FRAME_PATH, FRAMES_ADD_PATH, LABEL_FIELD_PATH, VIEW_PIN_PATH } from "./parse";
import type { PatchOp } from "./parse";

/** 该 op 是否属于本模块负责的编辑 op（gate-pipeline 据此分派） */
export function isEditOp(op: PatchOp): boolean {
  const path = op.path ?? "";
  if (op.op === "add" && path === FRAMES_ADD_PATH) return true;
  if (op.op === "remove" && FRAME_PATH.test(path)) return true;
  if (op.op !== "replace") return false;
  return ELEMENT_PROPS_PATH.test(path) || ELEMENT_FIELD_PATH.test(path) || FRAME_MEMBERS_PATH.test(path) || LABEL_FIELD_PATH.test(path) || VIEW_PIN_PATH.test(path);
}

function applyElementPropOp(
  working: CovenantDoc,
  op: PatchOp,
  id: string,
  key: string,
  touched: Set<string>,
  out: Finding[],
): void {
  const elements = working.elements ?? [];
  const element = elements.find((e) => e.id === id);
  if (!element) {
    out.push(atomFinding("gate/element-exists", `元素 ${id} 不存在`));
    return;
  }
  if (!key) {
    out.push(atomFinding("gate/props-key", "props 的 key 不能为空", "形如 /elements/e.a/props/storage_kind"));
    return;
  }
  if (op.value === undefined) {
    out.push(atomFinding("gate/props-value", `props.${key} 缺少 value`, "delete 语义暂不支持，请写入新值"));
    return;
  }
  const props = { ...(element.props ?? {}), [key]: op.value };
  working.elements = elements.map((e) => (e.id === id ? { ...e, props } : e));
  touched.add(id);
}

function applyFrameAddOp(working: CovenantDoc, op: PatchOp, touched: Set<string>, out: Finding[]): void {
  const value = asObject(op.value);
  if (!value) {
    out.push(atomFinding("gate/frame-object", "frame 必须是对象"));
    return;
  }
  // 形状非法 → 只报结构错误，不进入 working doc（validate 假设 doc schema 合法）
  const shapeOk = checkFrameShape(value, out);
  const id = typeof value.id === "string" ? value.id : "";
  if (!FRAME_ID.test(id) || !shapeOk) return;
  let frame: FrameDef = {
    id,
    kind: value.kind as FrameDef["kind"],
    name: value.name as string,
    members: [...(value.members as string[])],
  };
  for (const field of FRAME_FIELDS) {
    if (value[field] !== undefined) frame = withFrameField(frame, field, value[field]);
  }
  working.frames = [...(working.frames ?? []), frame];
  touched.add(id);
}

function applyFrameMembersOp(
  working: CovenantDoc,
  op: PatchOp,
  id: string,
  touched: Set<string>,
  out: Finding[],
): void {
  const frames = working.frames ?? [];
  if (!frames.some((f) => f.id === id)) {
    out.push(atomFinding("gate/frame-exists", `frame ${id} 不存在`));
    return;
  }
  const members = op.value;
  if (!Array.isArray(members) || !members.every((m) => typeof m === "string" && ELEMENT_REF.test(m))) {
    out.push(atomFinding("gate/frame-members", "frame.members 必须是 e.* 元素 id 数组", "members: [e.a, e.b]"));
    return;
  }
  working.frames = frames.map((f) => (f.id === id ? { ...f, members: [...(members as string[])] } : f));
  touched.add(id);
}

function applyLabelFieldOp(
  working: CovenantDoc,
  op: PatchOp,
  id: string,
  field: string,
  touched: Set<string>,
  out: Finding[],
): void {
  const labels = working.labels ?? [];
  const label = labels.find((l) => l.id === id);
  if (!label) {
    out.push(atomFinding("gate/label-exists", `label ${id} 不存在`));
    return;
  }
  if (!(LABEL_FIELDS as readonly string[]).includes(field)) return;
  if (op.value === undefined) {
    out.push(atomFinding("gate/label-value", `label.${field} 缺少 value（清空字段暂不支持）`));
    return;
  }
  const merged = { ...label, [field]: op.value } as unknown as Record<string, unknown>;
  // 整体形状用同一 helper 判定（text/attach/offset/x-y 类型；交叉规则留给 validate 差集）
  if (!checkLabelShape(merged, out)) return;
  working.labels = labels.map((l) => (l.id === id ? (merged as unknown as LabelDef) : l));
  touched.add(id);
}

function applyElementFieldOp(
  working: CovenantDoc,
  op: PatchOp,
  id: string,
  field: string,
  touched: Set<string>,
  out: Finding[],
): void {
  const elements = working.elements ?? [];
  const element = elements.find((e) => e.id === id);
  if (!element) {
    out.push(atomFinding("gate/element-exists", `元素 ${id} 不存在`));
    return;
  }
  if (op.value === undefined) {
    out.push(atomFinding("gate/element-field-value", `元素 ${field} 缺少 value`));
    return;
  }
  if (field === "name" && (typeof op.value !== "string" || !op.value.trim())) {
    out.push(atomFinding("gate/element-name", "元素 name 必须是非空字符串"));
    return;
  }
  if ((field === "summary" || field === "tech") && typeof op.value !== "string" && !Array.isArray(op.value)) {
    out.push(atomFinding("gate/element-field-type", `元素 ${field} 必须是字符串或字符串数组`));
    return;
  }
  if (field === "kind" && (typeof op.value !== "string" || !ROLE.test(op.value))) {
    out.push(atomFinding("gate/element-kind", "元素 kind 必须是 slug（小写字母/数字/连字符）"));
    return;
  }
  working.elements = elements.map((e) => (e.id === id ? ({ ...e, [field]: op.value } as typeof e) : e));
  touched.add(id);
}

function applyFrameRemoveOp(working: CovenantDoc, id: string, touched: Set<string>, out: Finding[]): void {
  const frames = working.frames ?? [];
  if (!frames.some((f) => f.id === id)) {
    out.push(atomFinding("gate/frame-exists", `frame ${id} 不存在`));
    return;
  }
  const usedByLabel = (working.labels ?? []).some((l) => l.attach?.kind === "frame" && l.attach.id === id);
  const usedByAnn = (working.annotations ?? []).some((a) => {
    const t = a.target as { kind?: string; id?: string } | undefined;
    return t?.kind === "frame" && t?.id === id;
  });
  if (usedByLabel || usedByAnn) {
    out.push(atomFinding("gate/frame-in-use", `frame ${id} 仍被标签或批注引用，先移除引用`));
    return;
  }
  working.frames = frames.filter((f) => f.id !== id);
  touched.add(id);
}
function applyViewPinOp(
  working: CovenantDoc,
  op: PatchOp,
  viewId: string,
  id: string,
  touched: Set<string>,
  out: Finding[],
): void {
  const views = (working as unknown as { views?: { id: string; layout?: { pins?: Record<string, number[]> } }[] }).views ?? [];
  if (!views.some((v) => v.id === viewId)) {
    out.push(atomFinding("gate/view-exists", `视图 ${viewId} 不存在`));
    return;
  }
  if (!(working.elements ?? []).some((e) => e.id === id)) {
    out.push(atomFinding("gate/element-exists", `元素 ${id} 不存在`));
    return;
  }
  const val = op.value;
  if (!Array.isArray(val) || val.length !== 2 || !val.every((n) => typeof n === "number" && Number.isFinite(n))) {
    out.push(atomFinding("gate/view-pin", "pins 坐标必须是 [number, number]"));
    return;
  }
  touched.add(id);
}
/** 把一个编辑 op 应用到 working doc（结构错误写入 out；未通过形状校验的改动不写入） */
export function applyEditOp(working: CovenantDoc, op: PatchOp, touched: Set<string>, out: Finding[]): void {
  const path = op.path ?? "";
  if (op.op === "add" && path === FRAMES_ADD_PATH) {
    applyFrameAddOp(working, op, touched, out);
    return;
  }
  const propsMatch = ELEMENT_PROPS_PATH.exec(path);
  if (propsMatch) {
    applyElementPropOp(working, op, propsMatch[1]!, propsMatch[2]!, touched, out);
    return;
  }
  const membersMatch = FRAME_MEMBERS_PATH.exec(path);
  if (membersMatch) {
    applyFrameMembersOp(working, op, membersMatch[1]!, touched, out);
    return;
  }
  const labelMatch = LABEL_FIELD_PATH.exec(path);
  if (labelMatch) {
    applyLabelFieldOp(working, op, labelMatch[1]!, labelMatch[2]!, touched, out);
    return;
  }
  const fieldMatch = ELEMENT_FIELD_PATH.exec(path);
  if (fieldMatch) {
    applyElementFieldOp(working, op, fieldMatch[1]!, fieldMatch[2]!, touched, out);
    return;
  }
  const frameMatch = FRAME_PATH.exec(path);
  if (op.op === "remove" && frameMatch) {
    applyFrameRemoveOp(working, frameMatch[1]!, touched, out);
    return;
  }
  const pinMatch = VIEW_PIN_PATH.exec(path);
  if (pinMatch) {
    applyViewPinOp(working, op, pinMatch[1]!, decodePointerToken(pinMatch[2] ?? ""), touched, out);
  }
}
