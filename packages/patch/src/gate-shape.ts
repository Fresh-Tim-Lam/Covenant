/**
 * gate 原子/编辑 op 共用的字段形状判定（L1 语义，纯本地）。
 *
 * 只回答"这个值本身是否合法"；跨对象规则（引用悬空/环/枚举对照/交叉字段）仍由
 * gate-pipeline 用 validateL2/validateL3 差集镜像，避免复制 validate 逻辑。
 *
 * 依据：task-34（A 批字段）+ task-54（完整编辑器前置 props/frames/labels 扩展）。
 */
import type { Finding, FrameDef } from "@covenant/core";
import { atomFinding } from "./gate-mirror";

export const LABEL_ID = /^l\.[a-z][a-z0-9-]{0,62}$/;
export const FRAME_ID = /^f\.[a-z][a-z0-9-]{0,62}$/;
export const ELEMENT_REF = /^e\./;
export const ROLE = /^[a-z][a-z0-9-]{0,62}$/;
export const LABEL_FIELDS = ["text", "attach", "anchor", "offset", "x", "y"] as const;
export const FRAME_FIELDS = ["parent", "overlap", "axis", "order"] as const;
export const REPRESENTATIONS = ["line", "contact"];
export const AXES = ["horizontal", "vertical"];
export const ATTACH_KINDS = ["element", "relation", "frame"];
export const FRAME_KINDS = ["trust-boundary", "system-boundary", "swimlane", "deployment-zone", "region"];

export type LabelField = (typeof LABEL_FIELDS)[number];
export type FrameField = (typeof FRAME_FIELDS)[number];

export const asObject = (v: unknown): Record<string, unknown> | null =>
  v !== null && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

export const isStringArray = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string" && x.length > 0);

/** label 的整体形状校验：id/text/attach/offset/x-y 类型；返回形状是否可用于跨对象校验 */
export function checkLabelShape(v: Record<string, unknown>, out: Finding[]): boolean {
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

/** frame 可选结构字段形状（parent/overlap/axis/order）；返回该值是否可写入 working doc */
export function checkFrameFieldShape(field: string, value: unknown, out: Finding[]): boolean {
  const start = out.length;
  if (field === "parent") {
    if (typeof value !== "string" || value.length === 0) {
      out.push(atomFinding("gate/frame-parent", "frame.parent 必须是非空 frame id"));
    }
  } else if (field === "overlap") {
    if (!isStringArray(value)) {
      out.push(atomFinding("gate/frame-overlap", "frame.overlap 必须是 frame id 数组"));
    } else {
      for (const [i, target] of value.entries()) {
        if (value.indexOf(target) !== i) {
          out.push(atomFinding("gate/frame-overlap", `frame.overlap 重复引用 "${target}"`, "同一目标只写一次"));
        }
      }
    }
  } else if (field === "axis") {
    if (typeof value !== "string" || !AXES.includes(value)) {
      out.push(atomFinding("gate/frame-axis", `frame.axis ${JSON.stringify(value)} 不在允许值内`, AXES.join(" | ")));
    }
  } else if (field === "order") {
    if (!isStringArray(value)) {
      out.push(atomFinding("gate/frame-order", "frame.order 必须是 member id 数组"));
    }
  }
  return out.length === start;
}

/** 把 frame 可选字段写入对象（调用前必须已过 checkFrameFieldShape） */
export function withFrameField(frame: FrameDef, field: FrameField, value: unknown): FrameDef {
  if (field === "parent") return { ...frame, parent: value as string };
  if (field === "overlap") return { ...frame, overlap: [...(value as string[])] };
  if (field === "axis") return { ...frame, axis: value as "horizontal" | "vertical" };
  return { ...frame, order: [...(value as string[])] };
}

/** 新建 frame 的整体形状校验（id/kind/name/members + 可选结构字段） */
export function checkFrameShape(v: Record<string, unknown>, out: Finding[]): boolean {
  const start = out.length;
  if (typeof v.id !== "string" || !FRAME_ID.test(v.id)) {
    out.push(atomFinding("gate/frame-id", `frame id "${String(v.id)}" 不合法（需 f. + slug）`, "形如 f.payments-zone"));
  }
  if (typeof v.kind !== "string" || !FRAME_KINDS.includes(v.kind)) {
    out.push(atomFinding("gate/frame-kind", `frame kind ${JSON.stringify(v.kind)} 不在允许值内`, FRAME_KINDS.join(" | ")));
  }
  if (typeof v.name !== "string" || v.name.trim().length === 0) {
    out.push(atomFinding("gate/frame-name", "frame name 必填且非空"));
  }
  const members = v.members;
  if (!Array.isArray(members) || !members.every((m) => typeof m === "string" && ELEMENT_REF.test(m))) {
    out.push(atomFinding("gate/frame-members", "frame.members 必须是 e.* 元素 id 数组", "members: [e.a, e.b]"));
  }
  for (const field of FRAME_FIELDS) {
    if (v[field] !== undefined) checkFrameFieldShape(field, v[field], out);
  }
  return out.length === start;
}
