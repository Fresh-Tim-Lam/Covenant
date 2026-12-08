/**
 * gate 对原子模型 A 批字段的补丁校验（labels / relation.representation·role / frame 结构）。
 *
 * 复用策略（避免复制 validate 逻辑，task-34 约束）：
 *   - 字段形状（id 前缀、enum、pattern、数组/对象结构）在本地判定 —— 属 L1 语义；
 *   - 跨对象规则（attach 悬空、anchor 相容、frame.parent 环、overlap 自引用、
 *     order ⊆ members、contact 端点/routing）不复制：把原子 op 依次累计到 working doc，
 *     再调用 @covenant/validate 的 validateL2/validateL3，与补丁前 findings 做差集，
 *     只报新增项；错误码按 `gate/` 前缀镜像（label/position → gate/label-position）。
 *   - 多 op 补丁先在 working doc 累计再校验：`axis` + `order` 分两条 op 时不会误报 order-axis。
 *
 * 依据：docs/audits/declaration/schema-change-draft.md §1/§2；validate 侧见 packages/validate/src/atoms.ts。
 */
import type { CovenantDoc, Finding, FrameDef, LabelDef } from "@covenant/core";
import { validateL2, validateL3 } from "@covenant/validate";
import { atomFinding, GATE_FILE, keyOf, mirrored } from "./gate-mirror";
import { FRAME_FIELD_PATH, LABEL_PATH, LABELS_ADD_PATH, RELATION_FIELD_PATH } from "./parse";
import type { PatchOp } from "./parse";

const LABEL_ID = /^l\.[a-z][a-z0-9-]{0,62}$/;
const ROLE = /^[a-z][a-z0-9-]{0,62}$/;
const REPRESENTATIONS = ["line", "contact"];
const AXES = ["horizontal", "vertical"];
const ATTACH_KINDS = ["element", "relation", "frame"];

const asObject = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string" && x.length > 0);

/** label 的形状校验（L1 语义）：id 前缀 / text / attach / offset / x-y 类型。返回形状是否可用于跨对象校验 */
function checkLabelShape(v: Record<string, unknown>, out: Finding[]): boolean {
  const start = out.length;
  if (typeof v.id !== "string" || !LABEL_ID.test(v.id)) {
    out.push(
      atomFinding("gate/label-id", `label id "${String(v.id)}" 不合法（需 l. + slug）`, "形如 l.order-total"),
    );
  }
  if (typeof v.text !== "string" || v.text.trim().length === 0) {
    out.push(atomFinding("gate/label-text", "label text 必填且非空"));
  }
  if (v.attach === undefined) {
    out.push(atomFinding("gate/label-attach", "label 缺少 attach（null 表示独立标签）", "attach: null 或 { kind, id }"));
  } else if (v.attach !== null) {
    const attach = asObject(v.attach);
    const ok =
      attach !== null &&
      typeof attach.kind === "string" &&
      ATTACH_KINDS.includes(attach.kind) &&
      typeof attach.id === "string" &&
      attach.id.length > 0;
    if (!ok) {
      out.push(
        atomFinding("gate/label-attach", "attach 必须是 null 或 { kind: element|relation|frame, id }", ATTACH_KINDS.join(" | ")),
      );
    }
  }
  if (v.offset !== undefined) {
    const offset = asObject(v.offset);
    const ok =
      offset !== null &&
      typeof offset.dx === "number" &&
      typeof offset.dy === "number" &&
      Number.isFinite(offset.dx) &&
      Number.isFinite(offset.dy);
    if (!ok) out.push(atomFinding("gate/label-offset", "offset 必须是 { dx: number, dy: number }"));
  }
  for (const axis of ["x", "y"] as const) {
    const value = v[axis];
    if (value !== undefined && (typeof value !== "number" || !Number.isFinite(value))) {
      out.push(atomFinding("gate/label-position", `label ${axis} 必须是有限数字，实际 ${JSON.stringify(value)}`));
    }
  }
  return out.length === start;
}

/** 该 op 是否属于本模块负责的原子字段补丁（gate.ts 的兜底 gate/op 分支据此放行） */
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
  let next: FrameDef;
  if (field === "parent") {
    if (typeof op.value !== "string" || op.value.length === 0) {
      out.push(atomFinding("gate/frame-parent", "frame.parent 必须是非空 frame id"));
      return;
    }
    next = { ...frame, parent: op.value };
  } else if (field === "overlap") {
    if (!isStringArray(op.value)) {
      out.push(atomFinding("gate/frame-overlap", "frame.overlap 必须是 frame id 数组"));
      return;
    }
    for (const [i, target] of op.value.entries()) {
      if (op.value.indexOf(target) !== i) {
        out.push(atomFinding("gate/frame-overlap", `frame.overlap 重复引用 "${target}"`, "同一目标只写一次"));
      }
    }
    next = { ...frame, overlap: [...op.value] };
  } else if (field === "axis") {
    if (typeof op.value !== "string" || !AXES.includes(op.value)) {
      out.push(atomFinding("gate/frame-axis", `frame.axis ${JSON.stringify(op.value)} 不在允许值内`, AXES.join(" | ")));
      return;
    }
    next = { ...frame, axis: op.value as "horizontal" | "vertical" };
  } else {
    if (!isStringArray(op.value)) {
      out.push(atomFinding("gate/frame-order", "frame.order 必须是 member id 数组"));
      return;
    }
    next = { ...frame, order: [...op.value] };
  }
  working.frames = frames.map((f) => (f.id === id ? next : f));
  touched.add(id);
}

function applyAtomOp(working: CovenantDoc, op: PatchOp, touched: Set<string>, out: Finding[]): void {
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

/**
 * 原子模型 A 批字段的补丁校验。返回 gate findings（空数组 = 放行）；
 * 非原子字段 op 不在此处理（由 gate.ts 的通用分支负责）。
 */
export function gateAtomOps(doc: CovenantDoc, ops: PatchOp[]): Finding[] {
  const atomOps = (ops ?? []).filter(isAtomOp);
  if (atomOps.length === 0) return [];

  const out: Finding[] = [];
  const touched = new Set<string>();
  const working = structuredClone(doc);
  const baseline = new Set(
    [...validateL2(doc, GATE_FILE), ...validateL3(doc, GATE_FILE)].map(keyOf),
  );

  for (const op of atomOps) applyAtomOp(working, op, touched, out);

  const after = [...validateL2(working, GATE_FILE), ...validateL3(working, GATE_FILE)];
  const seen = new Set(out.map(keyOf));
  for (const f of after) {
    if (!f.elementId || !touched.has(f.elementId)) continue;
    if (baseline.has(keyOf(f))) continue;
    const mapped = mirrored(f);
    const key = keyOf(mapped);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(mapped);
  }
  return out;
}
