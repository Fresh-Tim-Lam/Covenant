/**
 * alignment 计算（CDV 0.5.0，covenant/alignment/v1）。
 *
 * 只计算、不写回：设计与实现的对齐状态由 `covenant align` 实时计算，viewer 只做投影。
 * 判定优先级：drifted（open conflict/defect/decision 批注）> planned/not_connected/unknown > aligned。
 * unknown 另含「缺少实现证据」：无 evidence 且无 links.kind=code。
 * 关系缺省状态取两端较弱者（implemented(0) < partial(1) < planned(2) < not_connected(3) < unknown(4)）。
 */
import type { CovenantDoc, ElementDef, RelationDef } from "@covenant/core";

export type AlignmentState = "aligned" | "drifted" | "planned" | "not_connected" | "unknown";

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

/** 计算一批文档的 alignment（跨文档合并 items；project 由调用方填）。 */
export function computeAlignment(docs: CovenantDoc[]): AlignmentSummary {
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
      const state = classify(
        relationStatus(rel, byId),
        reasons,
        impl.length > 0,
        openDriftAnnotations(doc, "relation", rel.id),
      );
      items.push({ id: rel.id, alignment: state, reasons, intent_refs: [], implementation_refs: impl });
      counts[state] += 1;
    }
  }
  items.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  return { items, counts };
}
