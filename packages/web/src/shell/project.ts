/**
 * M1b-1 Node 侧投影：DocView 输入 → viewer-data/v2（静态 SVG 复用现有 layout/render）。
 *
 * 边界：只 import @covenant/core|layout|profile|render；不修改这些包，也不读文件系统。
 * 浏览器 bundle 不 import 本文件（app 只消费 shell 内联的 DATA）。
 */
import { COVENANT_VERSION, type CovenantDoc } from "@covenant/core";
import { layout, selectView } from "@covenant/layout";
import { buildCatalog, getProfile } from "@covenant/profile";
import { renderSvg } from "@covenant/render";
import { projectCdvFields, projectCrossings } from "./cdv-projection";
import {
  VIEWER_DATA_VERSION,
  type ViewerData,
  type ViewerDoc,
  type ViewerLegendEntry,
} from "../contract/viewer-data";

export interface ShellDocInput {
  doc: CovenantDoc;
  viewId?: string;
  viewTitle?: string;
  source?: string;
  /** 侧栏分组（由 load-docs 按旧版 docGroup 规则计算） */
  group?: string;
}

function unique<T>(xs: T[]): T[] {
  return [...new Set(xs)];
}

const ELEMENT_DASH: Record<string, string> = {
  datastore: "6 3",
  "data-store": "6 3",
  "external-system": "6 3",
  "external-entity": "6 3",
  "container-ref": "6 3",
  external: "6 3",
};
const STATUS_DASH: Record<string, string> = {
  partial: "7 4",
  planned: "2 3",
  not_connected: "5 5",
  unknown: "2 3",
};

export function projectShellData(inputs: ShellDocInput[], title = "Covenant"): ViewerData {
  const docs: ViewerDoc[] = inputs.map((input) => {
    const d = input.doc;
    const view = input.viewId
      ? (d.views ?? []).find((v) => v.id === input.viewId)
      : (d.views && d.views.length ? d.views[0] : undefined);
    const selection = selectView(d, view);
    const result = layout(d, {
      direction: view?.layout?.direction,
      rankGap: view?.layout?.spacing?.rank,
      nodeGap: view?.layout?.spacing?.node,
      pins: view?.layout?.pins,
      includeIds: selection.elementIds,
      includeRelationIds: selection.relationIds,
    });
    const svg = renderSvg(d, result, {
      title: view?.title ?? d.meta?.title,
      view,
      showBadges: false,
    });
    const key = view?.id ? `${d.id}#${view.id}` : d.id;
    const docTitle = d.meta?.title ?? d.id;
    const label = view?.title ? `${docTitle} · ${view.title}` : docTitle;
    const elementKinds = unique((d.elements ?? []).map((e) => e.kind)).sort();
    const relationKinds = unique((d.relations ?? []).map((r) => r.kind)).sort();
    const profileDef = getProfile(d.profile);
    const built = buildCatalog(d.profile);
    const legend: ViewerLegendEntry[] = [];
    if ((d.elements ?? []).length > 0) {
      const known = built.kinds.length > 0;
      for (const kind of elementKinds) {
        legend.push({
          kind,
          type: "element",
          label: kind,
          ...(known ? { shape: built.byKind[kind]?.shape } : {}),
          ...(known && ELEMENT_DASH[kind] ? { dash: ELEMENT_DASH[kind] } : {}),
        });
      }
      for (const kind of relationKinds) {
        const group = (d.relations ?? []).filter((r) => r.kind === kind);
        const allContact = group.every((r) => r.representation === "contact");
        let dash = "";
        if (known && allContact) dash = "contact";
        else if (known) {
          const status = group.find((r) => (r.impl_status ?? "implemented") !== "implemented")?.impl_status;
          dash = (status && STATUS_DASH[status]) || "";
        }
        legend.push({ kind, type: "relation", label: kind, dash });
      }
    }
    const catalogKinds = built.kinds.length > 0 ? built.kinds : elementKinds;
    const byKind = Object.fromEntries(
      catalogKinds.map((kind) => {
        const spec = built.byKind[kind];
        const propEnums = profileDef?.propEnums[kind] ?? {};
        return [
          kind,
          {
            shape: spec?.shape ?? "box",
            required: spec?.required ?? [],
            requiredProps: spec?.required ?? [],
            propEnums,
            enums: propEnums,
            defaults: spec?.defaults ?? {},
            constraints: spec?.constraints ?? [],
            layer: spec?.layer ?? null,
            projection: spec?.projection ?? null,
          },
        ];
      }),
    );
    const catalogRelationKinds = profileDef
      ? Object.keys(profileDef.relations).sort()
      : relationKinds;
    const segments = Object.fromEntries(
      result.edges.map((e) => [
        e.id,
        { points: e.points.map((p) => [p.x, p.y] as [number, number]), segmentCount: e.segmentCount },
      ]),
    );
    const centers = Object.fromEntries(
      Object.entries(result.nodes).map(([id, r]) => [id, { x: r.x + r.w / 2, y: r.y + r.h / 2 }]),
    );
    const anchors = {
      elements: Object.fromEntries(
        Object.entries(result.nodes).map(([id, r]) => [id, { x: r.x + r.w - 12, y: r.y + 12 }]),
      ),
      relations: Object.fromEntries(
        result.edges.map((e) => {
          const p = e.points;
          const mid = p.length === 4 ? { x: (p[1]!.x + p[2]!.x) / 2, y: (p[1]!.y + p[2]!.y) / 2 } : (p[0] ?? { x: 0, y: 0 });
          return [e.id, { x: mid.x + 18, y: mid.y - 8 }];
        }),
      ),
    };
    const frames = Object.fromEntries(
      (d.frames ?? []).flatMap((frame) => {
        const rects = (frame.members ?? [])
          .map((m) => result.nodes[m])
          .filter((r): r is NonNullable<typeof r> => Boolean(r));
        if (!rects.length) return [];
        const pad = 18;
        const x = Math.min(...rects.map((r) => r.x)) - pad;
        const y = Math.min(...rects.map((r) => r.y)) - pad - 14;
        const x2 = Math.max(...rects.map((r) => r.x + r.w)) + pad;
        const y2 = Math.max(...rects.map((r) => r.y + r.h)) + pad;
        return [[frame.id, { rect: { x, y, w: x2 - x, h: y2 - y } }]];
      }),
    );
    const annotationCounts: Record<string, number> = {};
    const cdv = projectCdvFields(d, view);
    const crossings = projectCrossings(d, segments, frames);
    const projection = (d as unknown as { projection?: Record<string, { intent?: string[]; impl?: string[] }> })
      .projection;
    for (const a of d.annotations ?? []) {
      if (a.status !== "open" && a.status !== "ack") continue;
      const t = a.target;
      if (t.kind === "document") {
        annotationCounts["document|"] = (annotationCounts["document|"] ?? 0) + 1;
        continue;
      }
      if (t.kind === "region") {
        annotationCounts["region|"] = (annotationCounts["region|"] ?? 0) + 1;
        continue;
      }
      if (!t.id || (t.kind !== "element" && t.kind !== "relation" && t.kind !== "frame")) continue;
      const seg = t.kind === "relation" && t.segment != null ? String(t.segment) : "";
      const key = `${t.kind}|${t.id}|${seg}`;
      annotationCounts[key] = (annotationCounts[key] ?? 0) + 1;
    }
    return {
      key,
      docId: d.id,
      viewId: view?.id ?? null,
      title: view?.title ?? d.meta?.title ?? d.id,
      label,
      group: input.group,
      purpose: d.meta?.purpose,
      nonGoals: d.meta?.non_goals,
      rev: d.meta?.rev,
      profile: d.profile,
      sourcePath: input.source,
      capabilities: ["static-svg", "legend"],
      legend,
      svg,
      view: {
        size: { width: result.width, height: result.height },
        layout: { nodes: result.nodes },
        positions: Object.fromEntries(Object.entries(result.nodes).map(([id, r]) => [id, [r.x, r.y]])),
        pins: view?.layout?.pins ?? {},
        contentBounds: { x: 0, y: 0, w: result.width, h: result.height },
        viewport: { x: 0, y: 0, zoom: 1 },
        canvasMode: "free",
        anchors,
        centers: { elements: centers, relations: {} },
        segments,
        frames,
        crossings: crossings ?? [],
        legend,
        labels: {},
      },
      elements: (d.elements ?? []).map((e) => ({
        id: e.id,
        kind: e.kind,
        name: e.name,
        summary: e.summary,
        tech: e.tech,
        tags: e.tags,
        props: e.props,
        implStatus: e.impl_status,
        evidence: e.evidence?.map((ev) => ({ kind: ev.kind, path: ev.path, lines: ev.lines })),
        parent: e.parent ?? null,
      })),
      relations: (d.relations ?? []).map((r) => ({
        id: r.id,
        kind: r.kind,
        from: r.from,
        to: r.to,
        summary: r.summary,
        representation: r.representation,
        role: r.role,
        implStatus: r.impl_status,
        evidence: r.evidence?.map((ev) => ({ kind: ev.kind, path: ev.path, lines: ev.lines })),
      })),
      frames: (d.frames ?? []).map((f) => ({
        id: f.id,
        kind: f.kind,
        name: f.name,
        members: f.members,
        parent: f.parent ?? null,
        overlap: f.overlap,
        axis: f.axis,
        order: f.order,
      })),
      labels: (d.labels ?? []).map((l) => ({
        id: l.id,
        text: l.text,
        attach: l.attach ?? null,
        anchor: l.anchor,
        x: l.x,
        y: l.y,
      })),
      annotations: (d.annotations ?? []).map((a) => ({
        id: a.id,
        target: a.target,
        type: a.type,
        severity: a.severity,
        title: a.title,
        body: a.body,
        status: a.status,
        author: a.author,
        at: a.created,
      })),
      annotationCounts,
      cdv,
      ...(crossings ? { crossings } : {}),
      ...(projection ? { projection } : {}),
      catalog: {
        profileRef: d.profile,
        kinds: catalogKinds,
        relationKinds: catalogRelationKinds,
        byKind,
      },
    };
  });
  return {
    version: VIEWER_DATA_VERSION,
    generator: { name: "covenant", version: COVENANT_VERSION },
    meta: {
      title,
      docs: docs.length,
      annotations: docs.reduce((n, d) => n + (d.annotations?.length ?? 0), 0),
    },
    docs,
  };
}
