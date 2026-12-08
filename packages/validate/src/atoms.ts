/**
 * 原子模型 v0 的 kernel 扩展校验（A 批 schema 变更）。
 *
 * 覆盖：labels[]（attach/anchor/offset/x-y）、frame.parent/overlap/axis/order、
 * relation.representation。交叉字段规则（attach=null ⇔ x/y 等）刻意放在 L2 而非
 * schema if/then：草案 §2 要求稳定的 label/* 错误码，schema 只能给 schema/*。
 *
 * profile/unknown-role 需要命名空间 `relations[].roles` 声明（batch B / namespace loader），
 * 本批按 task-33 约定跳过。
 *
 * 依据：docs/audits/declaration/schema-change-draft.md §1/§2。
 */
import type { CovenantDoc, Finding, FrameDef, LabelDef } from "@covenant/core";

/** 关系端点 id 解析："e.a:port" → "e.a"（L2/L3 与原子规则共用） */
export const baseEndpoint = (ref: string): string => ref.split(":")[0] ?? ref;

/** v0 最小 anchor 集：anchor 必须与 attach.kind 相容（docs/design/atom-model-v0.md §11） */
const ANCHORS_BY_KIND: Record<string, string[]> = {
  element: ["inside-top"],
  relation: ["mid"],
  frame: ["title-bar"],
};

/** labels[] 校验：attach 目标/anchor 相容/独立标签位置/offset 语义 */
function checkLabels(
  labels: LabelDef[],
  sets: Record<string, Set<string>>,
  file: string,
): Finding[] {
  const out: Finding[] = [];
  for (const label of labels) {
    const attach = label.attach;
    if (attach === null) {
      if (label.x === undefined || label.y === undefined) {
        out.push({
          code: "label/position",
          level: "L2",
          severity: "error",
          message: `${label.id}：attach=null 的独立标签必须同时有 x/y`,
          elementId: label.id,
          path: file,
          fixHint: "补 x/y（视图坐标），或给 attach 指向目标图元",
        });
      }
      if (label.anchor !== undefined) {
        out.push({
          code: "label/anchor-invalid",
          level: "L2",
          severity: "error",
          message: `${label.id}：attach=null 时不允许 anchor`,
          elementId: label.id,
          path: file,
          fixHint: "删除 anchor；独立标签只用 x/y",
        });
      }
      if (label.offset !== undefined) {
        out.push({
          code: "label/offset",
          level: "L2",
          severity: "error",
          message: `${label.id}：attach=null 时不允许 offset`,
          elementId: label.id,
          path: file,
          fixHint: "删除 offset；offset 只用于附着标签的位置微调",
        });
      }
      continue;
    }

    const set = sets[attach.kind];
    if (!set || !set.has(attach.id)) {
      out.push({
        code: "kernel/dangling-ref",
        level: "L2",
        severity: "error",
        message: `${label.id}.attach 指向不存在的 ${attach.kind} "${attach.id}"`,
        elementId: label.id,
        path: file,
        fixHint: "修正 attach.id，或删除该标签",
      });
    }
    if (label.x !== undefined || label.y !== undefined) {
      out.push({
        code: "label/position",
        level: "L2",
        severity: "error",
        message: `${label.id}：附着标签不允许 x/y（位置由 anchor/offset 决定）`,
        elementId: label.id,
        path: file,
        fixHint: "删除 x/y；需要微调用 offset",
      });
    }
    if (label.anchor !== undefined && !(ANCHORS_BY_KIND[attach.kind] ?? []).includes(label.anchor)) {
      out.push({
        code: "label/anchor-invalid",
        level: "L2",
        severity: "error",
        message: `${label.id}：anchor "${label.anchor}" 不适用于 ${attach.kind}`,
        elementId: label.id,
        path: file,
        fixHint: `可用 anchor：${(ANCHORS_BY_KIND[attach.kind] ?? []).join(" | ") || "无"}`,
      });
    }
  }
  return out;
}

/** frame.parent 存在 + 无环（注意：与 element.parent 语义不同） */
function checkFrameParent(frames: FrameDef[], file: string): Finding[] {
  const out: Finding[] = [];
  const frameIds = new Set(frames.map((f) => f.id));
  const parentOf = new Map<string, string>();
  for (const frame of frames) {
    if (!frame.parent) continue;
    if (!frameIds.has(frame.parent)) {
      out.push({
        code: "kernel/dangling-ref",
        level: "L2",
        severity: "error",
        message: `${frame.id}.parent 指向不存在的 frame "${frame.parent}"`,
        elementId: frame.id,
        path: file,
        fixHint: "补上父 frame，或删除 parent",
      });
    } else {
      parentOf.set(frame.id, frame.parent);
    }
  }
  for (const frame of frames) {
    const chain = new Set<string>([frame.id]);
    let cur = parentOf.get(frame.id);
    while (cur) {
      if (chain.has(cur)) {
        out.push({
          code: "frame/parent-cycle",
          level: "L2",
          severity: "error",
          message: `${frame.id} 的 frame.parent 链存在环`,
          elementId: frame.id,
          path: file,
          fixHint: "打断 frame.parent 环",
        });
        break;
      }
      chain.add(cur);
      cur = parentOf.get(cur);
    }
  }
  return out;
}

/** frame.overlap / axis / order 结构校验 */
function checkFrameLayoutFields(frames: FrameDef[], file: string): Finding[] {
  const out: Finding[] = [];
  const frameIds = new Set(frames.map((f) => f.id));
  for (const frame of frames) {
    for (const target of frame.overlap ?? []) {
      if (target === frame.id) {
        out.push({
          code: "frame/overlap-self",
          level: "L2",
          severity: "error",
          message: `${frame.id}.overlap 不能包含自身`,
          elementId: frame.id,
          path: file,
          fixHint: "删除自身引用",
        });
      } else if (!frameIds.has(target)) {
        out.push({
          code: "kernel/dangling-ref",
          level: "L2",
          severity: "error",
          message: `${frame.id}.overlap 含不存在的 frame "${target}"`,
          elementId: frame.id,
          path: file,
          fixHint: "修正 overlap 目标，或删除该引用",
        });
      }
    }

    if (frame.axis !== undefined && frame.kind !== "swimlane") {
      out.push({
        code: "frame/axis-kind",
        level: "L2",
        severity: "warning",
        message: `${frame.id}：axis 只对 swimlane 有意义（当前 kind: ${frame.kind}）`,
        elementId: frame.id,
        path: file,
        fixHint: "把 kind 改为 swimlane，或删除 axis",
      });
    }

    if (frame.order === undefined) continue;
    if (frame.axis === undefined) {
      out.push({
        code: "frame/order-axis",
        level: "L2",
        severity: "error",
        message: `${frame.id}：声明 order 时必须同时声明 axis`,
        elementId: frame.id,
        path: file,
        fixHint: "补 axis: horizontal | vertical",
      });
    }
    const members = frame.members ?? [];
    const seen = new Set<string>();
    for (const id of frame.order) {
      if (!members.includes(id)) {
        out.push({
          code: "frame/order-members",
          level: "L2",
          severity: "error",
          message: `${frame.id}.order 含非成员 "${id}"`,
          elementId: frame.id,
          path: file,
          fixHint: "order 只能排列本 frame 的 members",
        });
      }
      if (seen.has(id)) {
        out.push({
          code: "frame/order-duplicate",
          level: "L2",
          severity: "error",
          message: `${frame.id}.order 重复成员 "${id}"`,
          elementId: frame.id,
          path: file,
          fixHint: "删除重复项",
        });
      }
      seen.add(id);
    }
  }
  return out;
}

/** L2 增量：labels[] + frame 结构字段 */
export function checkAtomL2(doc: CovenantDoc, file: string): Finding[] {
  const labels = doc.labels ?? [];
  const frames = doc.frames ?? [];
  const elements = doc.elements ?? [];
  const relations = doc.relations ?? [];
  const sets: Record<string, Set<string>> = {
    element: new Set(elements.map((e) => e.id)),
    relation: new Set(relations.map((r) => r.id)),
    frame: new Set(frames.map((f) => f.id)),
  };
  return [
    ...checkLabels(labels, sets, file),
    ...checkFrameParent(frames, file),
    ...checkFrameLayoutFields(frames, file),
  ];
}

/**
 * L3 增量：relation.representation = contact 的 v0 契约。
 * contact 只做"契约+校验+边界标记"：不画线，故端点必须是元素（不支持 port/区域），
 * 且 routing/waypoints 无意义（v0 给 warning，不阻塞旧文档）。
 */
export function checkAtomL3(doc: CovenantDoc, file: string): Finding[] {
  const out: Finding[] = [];
  const relations = doc.relations ?? [];
  const elIds = new Set((doc.elements ?? []).map((e) => e.id));
  for (const rel of relations) {
    if (rel.representation !== "contact") continue;
    for (const [side, ref] of [
      ["from", rel.from],
      ["to", rel.to],
    ] as const) {
      const raw = String(ref ?? "");
      if (raw.includes(":") || !elIds.has(baseEndpoint(raw))) {
        out.push({
          code: "relation/contact-endpoint",
          level: "L3",
          severity: "error",
          message: `${rel.id}.${side}：contact 关系端点必须是元素 id（不支持 port/区域）`,
          elementId: rel.id,
          path: file,
          fixHint: "contact 仅支持 element↔element；区域接触留 v1",
        });
      }
    }
    if (rel.routing !== undefined || rel.waypoints !== undefined) {
      out.push({
        code: "relation/contact-routing",
        level: "L3",
        severity: "warning",
        message: `${rel.id}：contact 关系不画线，routing/waypoints 将被忽略`,
        elementId: rel.id,
        path: file,
        fixHint: "删除 routing/waypoints，或改为 representation: line",
      });
    }
  }
  return out;
}
