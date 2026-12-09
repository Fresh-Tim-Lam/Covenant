/**
 * gate 对原子模型 A 批字段的补丁校验（labels / relation.representation·role / frame 结构）。
 *
 * 分工（task-34 / task-54）：
 *   - 本文件只处理"原子字段 op"：labels add/remove/replace、relation 字段、frame 结构字段；
 *   - 字段形状由 gate-shape 判定；跨对象规则由 gate-pipeline 统一用 validateL2/L3 差集镜像。
 *
 * 依据：docs/audits/declaration/schema-change-draft.md §1/§2；validate 侧见 packages/validate/src/atoms.ts。
 */
import type { CovenantDoc, Finding, FrameDef, LabelDef } from "@covenant/core";
import {
  asObject,
  checkFrameFieldShape,
  checkLabelShape,
  FRAME_FIELDS,
  LABEL_ID,
  REPRESENTATIONS,
  ROLE,
  withFrameField,
} from "./gate-shape";
import type { FrameField } from "./gate-shape";
import { atomFinding } from "./gate-mirror";
import { FRAME_FIELD_PATH, LABEL_PATH, LABELS_ADD_PATH, RELATION_FIELD_PATH } from "./parse";
import type { PatchOp } from "./parse";

/** 该 op 是否属于本模块负责的原子字段补丁（gate-pipeline 据此分派） */
export function isAtomOp(op: PatchOp): boolean {
  const path = op.path ?? "";
  if (op.op === "add" && path === LABELS_ADD_PATH) return true;
  if (op.op === "remove" && LABEL_PATH.test(path)) return true;
  if (op.op !== "replace") return false;
  return LABEL_PATH.test(path) || RELATION_FIELD_PATH.test(path) || FRAME_FIELD_PATH.test(path);
}

function applyLabelOp(
  working: CovenantDoc,
  op: PatchOp,
  id: string,
  touched: Set<string>,
  out: Finding[],
): void {
  const labels = working.labels ?? [];
  const index = labels.findIndex((l) => l.id === id);
  if (op.op === "remove") {
    if (index < 0) {
      out.push(atomFinding("gate/label-exists", `label ${id} 不存在`));
      return;
    }
    working.labels = labels.filter((l) => l.id !== id);
    touched.add(id);
    return;
  }
  const value = asObject(op.value);
  if (!value) {
    out.push(atomFinding("gate/label-object", "label 必须是对象"));
    return;
  }
  const shapeOk = checkLabelShape(value, out);
  if (value.id !== id) {
    out.push(atomFinding("gate/label-id", `replace 路径 ${id} 与 value.id "${String(value.id)}" 不一致`));
    return;
  }
  if (!LABEL_ID.test(id) || !shapeOk) return;
  if (index < 0) {
    out.push(atomFinding("gate/label-exists", `label ${id} 不存在`));
    return;
  }
  working.labels = labels.map((l) => (l.id === id ? (value as unknown as LabelDef) : l));
  touched.add(id);
}

function applyRelationFieldOp(
  working: CovenantDoc,
  op: PatchOp,
  id: string,
  field: string,
  touched: Set<string>,
  out: Finding[],
): void {
  const relations = working.relations ?? [];
  if (!relations.some((r) => r.id === id)) {
    out.push(atomFinding("gate/relation-exists", `关系 ${id} 不存在`));
    return;
  }
  if (field === "representation") {
    if (typeof op.value !== "string" || !REPRESENTATIONS.includes(op.value)) {
      out.push(
        atomFinding(
          "gate/relation-representation",
          `representation ${JSON.stringify(op.value)} 不在允许值内`,
          REPRESENTATIONS.join(" | "),
        ),
      );
      return;
    }
    working.relations = relations.map((r) =>
      r.id === id ? { ...r, representation: op.value as "line" | "contact" } : r,
    );
  } else {
    if (typeof op.value !== "string" || !ROLE.test(op.value)) {
      out.push(atomFinding("gate/relation-role", `role ${JSON.stringify(op.value)} 不合法（需小写 slug）`));
      return;
    }
    working.relations = relations.map((r) => (r.id === id ? { ...r, role: op.value as string } : r));
  }
  touched.add(id);
}

function applyFrameFieldOp(
  working: CovenantDoc,
  op: PatchOp,
  id: string,
  field: string,
  touched: Set<string>,
  out: Finding[],
): void {
  const frames = working.frames ?? [];
  const frame = frames.find((f) => f.id === id);
  if (!frame) {
    out.push(atomFinding("gate/frame-exists", `frame ${id} 不存在`));
    return;
  }
  if (!(FRAME_FIELDS as readonly string[]).includes(field)) return;
  if (!checkFrameFieldShape(field, op.value, out)) return;
  const next = withFrameField(frame, field as FrameField, op.value);
  working.frames = frames.map((f) => (f.id === id ? next : f));
  touched.add(id);
}

/**
 * 把一个原子字段 op 应用到 working doc（结构错误写入 out；未通过形状校验的改动不写入）。
 * gate-pipeline 负责最终的一次性 validate 差集。
 */
export function applyAtomOp(working: CovenantDoc, op: PatchOp, touched: Set<string>, out: Finding[]): void {
  const path = op.path ?? "";
  if (op.op === "add" && path === LABELS_ADD_PATH) {
    const value = asObject(op.value);
    if (!value) {
      out.push(atomFinding("gate/label-object", "label 必须是对象"));
      return;
    }
    const id = typeof value.id === "string" ? value.id : "";
    // 形状非法 → 只报结构错误，不进入 working doc（validate 假设 doc schema 合法）
    const shapeOk = checkLabelShape(value, out);
    if (!LABEL_ID.test(id) || !shapeOk) return;
    working.labels = [...(working.labels ?? []), value as unknown as LabelDef];
    touched.add(id);
    return;
  }
  const labelMatch = LABEL_PATH.exec(path);
  if (labelMatch) {
    applyLabelOp(working, op, labelMatch[1]!, touched, out);
    return;
  }
  const relationMatch = RELATION_FIELD_PATH.exec(path);
  if (relationMatch) {
    applyRelationFieldOp(working, op, relationMatch[1]!, relationMatch[2]!, touched, out);
    return;
  }
  const frameMatch = FRAME_FIELD_PATH.exec(path);
  if (frameMatch) {
    applyFrameFieldOp(working, op, frameMatch[1]!, frameMatch[2]!, touched, out);
  }
}
