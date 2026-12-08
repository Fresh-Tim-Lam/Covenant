/**
 * alignment 计算（CDV 0.5.0，covenant/alignment/v1）。
 *
 * 只计算、不写回：设计与实现的对齐状态由 `covenant align` 实时计算，viewer 只做投影。
 * 判定优先级：drifted（open conflict/defect/decision 批注）> planned/not_connected/unknown > aligned。
 * unknown 另含「缺少实现证据」：无 evidence 且无 links.kind=code。
 * 关系缺省状态取两端较弱者（implemented(0) < partial(1) < planned(2) < not_connected(3) < unknown(4)）。
 * contact 关系（relation.representation=contact）走单独分支：无语义声明→unknown、
 * 有 evidence→aligned、无 evidence→planned（v0；见 docs/audits/declaration/contact-consumption.md）。
 */
import type { CovenantDoc, ElementDef, Finding, RelationDef } from "@covenant/core";

export type AlignmentState = "aligned" | "drifted" | "planned" | "not_connected" | "unknown";

/** 空间关系机制闭集（namespace `contact` 段的键；relation.representation=contact 的类型） */
export const CONTACT_KINDS = ["adjacent", "overlap", "flush"] as const;

/** namespace `contact` 段投影：kind → 语义文本（profile.contactSemantics 读取） */
export type ContactSemantics = Record<string, string>;

export interface AlignmentOptions {
  /** 项目级 contact 语义；缺省=无语义声明（contact 关系判 unknown） */
  contactSemantics?: ContactSemantics;
}

const STATUS_ORDER: Record<string, number> = {
  implemented: 0,
  partial: 1,
  planned: 2,
  not_connected: 3,
  unknown: 4,
};

const DRIFT_TYPES = new Set(["conflict", "defect", "decision"]);

export interface AlignmentItem {
  id: string;
  alignment: AlignmentState;
  reasons: string[];
  intent_refs: string[];
  implementation_refs: string[];
}

export interface AlignmentSummary {
  items: AlignmentItem[];
  counts: Record<AlignmentState, number>;
}

function linksOf(node: { links?: { kind: string; ref: string }[] }): { intent: string[]; impl: string[] } {
  const intent: string[] = [];
  const impl: string[] = [];
  for (const l of node.links ?? []) {
    if (l.kind === "doc") intent.push(l.ref);
    if (l.kind === "code") impl.push(l.ref);
  }
  return { intent, impl };
}

function evidencePaths(node: { evidence?: { path: string }[] }): string[] {
  return (node.evidence ?? []).map((e) => e.path);
}

/** 该对象上的 open 漂移批注（conflict/defect/decision）。region/view/document 批注不计入对象级。 */
function openDriftAnnotations(doc: CovenantDoc, kind: "element" | "relation", id: string): string[] {
  const out: string[] = [];
  for (const a of doc.annotations ?? []) {
    if (a.status !== "open" || !DRIFT_TYPES.has(a.type)) continue;
    const t = a.target;
    if (t.kind === kind && "id" in t && t.id === id) out.push(a.id);
  }
  return out;
}

function effectiveStatus(node: { impl_status?: string }, fallback = "implemented"): string {
  return node.impl_status ?? fallback;
}

function relationStatus(rel: RelationDef, byId: Map<string, ElementDef>): string {
  if (rel.impl_status) return rel.impl_status;
  const from = byId.get(rel.from);
  const to = byId.get(rel.to);
  const a = STATUS_ORDER[effectiveStatus(from ?? {})] ?? 0;
  const b = STATUS_ORDER[effectiveStatus(to ?? {})] ?? 0;
  return Object.keys(STATUS_ORDER).find((k) => STATUS_ORDER[k] === Math.max(a, b)) ?? "implemented";
}

function classify(
  implStatus: string,
  reasons: string[],
  hasEvidence: boolean,
  driftIds: string[],
): AlignmentState {
  if (driftIds.length) {
    reasons.push(...driftIds.map((id) => `open annotation ${id}`));
    return "drifted";
  }
  if (implStatus === "planned") {
    reasons.push("impl_status=planned");
    return "planned";
  }
  if (implStatus === "not_connected") {
    reasons.push("impl_status=not_connected");
    return "not_connected";
  }
  if (implStatus === "unknown") {
    reasons.push("impl_status=unknown");
    return "unknown";
  }
  if (!hasEvidence) {
    reasons.push("missing implementation evidence");
    return "unknown";
  }
  return "aligned";
}

const isContactRelation = (rel: RelationDef): boolean => rel.representation === "contact";

/**
 * contact 关系的 alignment 分支（v0）：drifted > 语义缺失(unknown) > 显式 impl_status >
 * evidence(aligned) > 无证据(planned)。与 line 关系差异：无证据时不判 unknown
 * （contact 本身是设计声明，实现证据可后补；见 docs/audits/declaration/contact-consumption.md）。
 */
function classifyContact(
  rel: RelationDef,
  semantics: ContactSemantics | undefined,
  reasons: string[],
  hasEvidence: boolean,
  driftIds: string[],
): AlignmentState {
  if (driftIds.length) {
    reasons.push(...driftIds.map((id) => `open annotation ${id}`));
    return "drifted";
  }
  const semantic = semantics?.[rel.kind];
  if (!semantic) {
    reasons.push(`contact semantics missing: ${rel.kind}`);
    return "unknown";
  }
  if (
    rel.impl_status === "planned" ||
    rel.impl_status === "not_connected" ||
    rel.impl_status === "unknown"
  ) {
    reasons.push(`impl_status=${rel.impl_status}`);
    return rel.impl_status;
  }
  reasons.push(`contact-declared: ${semantic}`);
  if (hasEvidence) {
    reasons.push("contact relation has implementation evidence");
    return "aligned";
  }
  reasons.push("contact relation without evidence (v0: planned)");
  return "planned";
}

/**
 * 新规则（v0，warning）：图里 contact 关系但项目未声明对应 namespace contact 语义。
 * 纯函数：语义由调用方从项目配置（covenant.yaml use: → loader → profile.contactSemantics）
 * 传入；未接线前不要在通用 checkDocument 中调用（避免误报）。
 */
export function checkContactSemantics(
  doc: CovenantDoc,
  file: string,
  semantics: ContactSemantics = {},
): Finding[] {
  const out: Finding[] = [];
  for (const rel of doc.relations ?? []) {
    if (!isContactRelation(rel)) continue;
    if (semantics[rel.kind]) continue;
    out.push({
      code: "contact/semantic-missing",
      level: "L3",
      severity: "warning",
      message: `${rel.id}：contact 关系 kind "${rel.kind}" 没有 namespace contact 语义声明`,
      elementId: rel.id,
      path: file,
      fixHint: `在 namespace 的 contact 段声明 "${rel.kind}": <语义>（机制闭集：${CONTACT_KINDS.join(" | ")}）`,
    });
  }
  return out;
}

/** 计算一批文档的 alignment（跨文档合并 items；project 由调用方填）。 */
export function computeAlignment(
  docs: CovenantDoc[],
  options: AlignmentOptions = {},
): AlignmentSummary {
  const items: AlignmentItem[] = [];
  const counts: Record<AlignmentState, number> = {
    aligned: 0,
    drifted: 0,
    planned: 0,
    not_connected: 0,
    unknown: 0,
  };
  for (const doc of docs) {
    const byId = new Map((doc.elements ?? []).map((e) => [e.id, e]));
    for (const el of doc.elements ?? []) {
      const l = linksOf(el);
      const impl = [...l.impl, ...evidencePaths(el)];
      const reasons: string[] = [];
      const state = classify(
        effectiveStatus(el),
        reasons,
        impl.length > 0,
        openDriftAnnotations(doc, "element", el.id),
      );
      items.push({ id: el.id, alignment: state, reasons, intent_refs: l.intent, implementation_refs: impl });
      counts[state] += 1;
    }
    for (const rel of doc.relations ?? []) {
      const impl = evidencePaths(rel);
      const reasons: string[] = [];
      const driftIds = openDriftAnnotations(doc, "relation", rel.id);
      const state = isContactRelation(rel)
        ? classifyContact(rel, options.contactSemantics, reasons, impl.length > 0, driftIds)
        : classify(relationStatus(rel, byId), reasons, impl.length > 0, driftIds);
      items.push({ id: rel.id, alignment: state, reasons, intent_refs: [], implementation_refs: impl });
      counts[state] += 1;
    }
  }
  items.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { items, counts };
}
