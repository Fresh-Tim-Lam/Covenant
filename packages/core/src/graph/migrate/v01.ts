/**
 * v0.1 → v0.2 迁移（PoC）：四原子映射 + ID remap + 报告。
 *
 * 约束：L2 纯函数（无 IO、不 import layout/engine）；旧 id 只进报告（不保留别名）；
 * 注释归档进 report.comments[]（js-yaml 不保留注释，C1 已裁决）。
 */
import type {
  CovenantDoc,
  ElementDef,
  Finding,
  FrameDef,
  LabelDef as V01Label,
  RelationDef,
} from "@covenant/core";
import { parseDocument } from "../../parse";
import type {
  ContainerDef,
  EdgeDef,
  GraphDoc,
  LabelAttach,
  LabelDef,
  NodeDef,
  NodeSemantic,
} from "../model";
import { scanComments } from "../parse";
import { bboxOf, NODE_H, NODE_W, remapId, viewPositions, type Pos } from "./geometry";
import type { MigrationReport } from "./report";
import { mapAnnotation, mapConstraints, mapViews, remapSelect } from "./views";

export interface MigrateOptions {
  file?: string;
}
export interface MigrateResult {
  doc?: GraphDoc;
  report: MigrationReport;
  findings: Finding[];
}

const VIEW_KIND: Record<string, "node" | "edge" | "container"> = {
  element: "node",
  relation: "edge",
  frame: "container",
};

export function migrateV01(text: string, opts: MigrateOptions = {}): MigrateResult {
  const file = opts.file ?? "<migrate>";
  const report: MigrationReport = {
    from: "0.1",
    to: "0.2",
    lossless: true,
    applied: [],
    skipped: [],
    comments: [],
    conflicts: [],
    warnings: [],
    remaps: {},
  };
  const findings: Finding[] = [];
  const parsed = parseDocument(text, file);
  findings.push(...parsed.findings);
  const src = parsed.doc as CovenantDoc | undefined;
  if (!src) return { doc: undefined, report, findings };
  if (src.covenant !== "0.1") {
    findings.push({
      code: "migrate/version",
      level: "L1",
      severity: "error",
      message: `migrateV01 只接受 covenant:"0.1"（当前 ${JSON.stringify(src.covenant)}）`,
      path: file,
    });
    return { doc: undefined, report, findings };
  }
  for (const c of scanComments(text)) report.comments.push({ file, line: c.line, text: c.text });
  const doc = convert(src, report);
  report.lossless = report.skipped.length === 0 && report.comments.length === 0 && report.conflicts.length === 0;
  return { doc, report, findings };
}

function convert(src: CovenantDoc, report: MigrationReport): GraphDoc {
  const elements = src.elements ?? [];
  const relations = src.relations ?? [];
  const frames = src.frames ?? [];
  const views = mapViews(src, report);
  const canonicalPos = viewPositions(elements, (src.views ?? [])[0]);
  const nodes = elements.map((e) => toNode(e, canonicalPos.get(e.id) ?? { x: 80, y: 80 }));
  const edges = relations.map((r) => toEdge(r, report));
  const containers = frames.map((f) => toContainer(f, canonicalPos));
  const labels = (src.labels ?? []).map(toLabel);
  const annotations = (src.annotations ?? []).map((a) => mapAnnotation(a, report));
  report.remaps = Object.fromEntries([
    ...elements.map((e) => [e.id, remapId(e.id)] as const),
    ...relations.map((r) => [r.id, remapId(r.id)] as const),
    ...frames.map((f) => [f.id, remapId(f.id)] as const),
  ]);
  report.applied.push(
    `elements → nodes: ${nodes.length}`,
    `relations → edges: ${edges.length}`,
    `frames → containers: ${containers.length}`,
    `labels: ${labels.length}`,
    `views: ${views.length}`,
    `annotations: ${annotations.length}`,
  );
  return {
    covenant: "0.2",
    id: src.id,
    profile: src.profile,
    ...(src.notation ? { notation: src.notation } : {}),
    meta: src.meta,
    graph: { nodes, edges, containers, labels },
    ...(views.length ? { views } : {}),
    ...(annotations.length ? { annotations } : {}),
    ...(src.links?.length ? { links: src.links } : {}),
    ...(src.constraints?.length ? { constraints: mapConstraints(src.constraints) } : {}),
    ...(src.imports?.length
      ? { imports: src.imports.map((i) => ({ from: i.from, ...(i.select ? { select: remapSelect(i.select) } : {}) })) }
      : {}),
  };
}

function toNode(e: ElementDef, pos: Pos): NodeDef {
  const sem: NodeSemantic = {
    name: e.name,
    ...(e.summary ? { summary: e.summary } : {}),
    ...(e.tech ? { tech: e.tech } : {}),
    ...(e.tags?.length ? { tags: [...e.tags] } : {}),
    ...(e.props ? { props: e.props } : {}),
    ...(e.impl_status ? { impl_status: e.impl_status } : {}),
    ...(e.evidence?.length ? { evidence: e.evidence } : {}),
    ...(e.links?.length ? { links: e.links } : {}),
    ...(e.constraints?.length ? { constraints: e.constraints } : {}),
    ...(e.ports?.length ? { ports: e.ports } : {}),
    ...(e.parent ? { parent: remapId(e.parent) } : {}),
  };
  return { id: remapId(e.id), kind: e.kind, at: { x: pos.x, y: pos.y, w: NODE_W, h: NODE_H }, semantic: sem };
}

function toEdge(r: RelationDef, report: MigrationReport): EdgeDef {
  const shape = r.waypoints?.length ? "polyline" : r.routing === "orthogonal" ? "orthogonal" : undefined;
  if (r.routing === "bezier") {
    report.warnings.push({ code: "migrate/routing", message: `edge ${r.id}.routing=bezier v0.2 不支持，降级为直连（straight）`, id: remapId(r.id) });
  }
  const semantic = {
    summary: r.summary,
    ...(r.representation ? { representation: r.representation } : {}),
    ...(r.role ? { role: r.role } : {}),
    ...(r.props ? { props: r.props } : {}),
    ...(r.constraints?.length ? { constraints: r.constraints } : {}),
    ...(r.impl_status ? { impl_status: r.impl_status } : {}),
    ...(r.evidence?.length ? { evidence: r.evidence } : {}),
  };
  return {
    id: remapId(r.id),
    kind: r.kind,
    from: { kind: "node", id: remapId(r.from) },
    to: { kind: "node", id: remapId(r.to) },
    ...(shape ? { route: { shape } } : {}),
    ...(shape === "polyline" && r.waypoints ? { route: { shape, waypoints: r.waypoints.map((p) => [p[0], p[1]] as [number, number]) } } : {}),
    semantic,
  };
}

function toContainer(f: FrameDef, pos: Map<string, Pos>): ContainerDef {
  const box = bboxOf(f.members, pos);
  const layout =
    f.axis || f.order
      ? { axis: f.axis ?? ("horizontal" as const), ...(f.order?.length ? { order: f.order.map(remapId) } : {}) }
      : undefined;
  return {
    id: remapId(f.id),
    kind: f.kind,
    preset: "region",
    ...(box ? { at: { x: box.x, y: box.y, w: box.w, h: box.h } } : {}),
    members: f.members.map(remapId),
    ...(f.parent ? { parent: remapId(f.parent) } : {}),
    ...(f.overlap?.length ? { overlapWith: f.overlap.map(remapId) } : {}),
    ...(layout ? { layout } : {}),
    semantic: { name: f.name },
  };
}

function toLabel(l: V01Label): LabelDef {
  const attach: LabelAttach | null = l.attach
    ? { kind: VIEW_KIND[l.attach.kind] ?? "node", id: remapId(l.attach.id) }
    : null;
  return {
    id: l.id,
    text: l.text,
    attach,
    ...(l.anchor ? { anchor: l.anchor } : {}),
    ...(l.offset ? { offset: l.offset } : {}),
    ...(l.x !== undefined ? { x: l.x } : {}),
    ...(l.y !== undefined ? { y: l.y } : {}),
  };
}
