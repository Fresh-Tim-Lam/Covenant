/** M4c 构建期投影辅助：cdv 字段 + line 关系 × frame 边界 crossings（Node 侧）。 */
import type { CovenantDoc, ViewDef } from "@covenant/core";
import type { ViewerCdv, ViewerCdvFields, ViewerCrossing } from "../contract/viewer-data";

type Rect = { x: number; y: number; w: number; h: number };
type Ext = Record<string, unknown>;

function pick(node: {
  props?: Record<string, unknown>;
  constraints?: unknown[];
  links?: { kind: string; ref: string }[];
  representation?: "line" | "contact";
}): ViewerCdvFields {
  const out: ViewerCdvFields = {};
  if (node.props && Object.keys(node.props).length) out.props = node.props;
  if (node.constraints && node.constraints.length) out.constraints = node.constraints;
  if (node.links && node.links.length) out.links = node.links;
  if (node.representation) out.representation = node.representation;
  return out;
}

export function projectCdvFields(d: CovenantDoc, view?: ViewDef): ViewerCdv {
  const v = (view ?? {}) as Ext;
  const present = (v.present ?? {}) as Ext;
  return {
    layer: (v["x-layer"] as string | undefined) ?? (present["x-layer"] as string | undefined) ?? null,
    includeClosed: !!(v["x-include-closed"] ?? present["x-include-closed"]),
    elements: Object.fromEntries((d.elements ?? []).map((e) => [e.id, pick(e)])),
    relations: Object.fromEntries((d.relations ?? []).map((r) => [r.id, pick(r)])),
  };
}

const cross = (ax: number, ay: number, bx: number, by: number): number => ax * by - ay * bx;

function segmentsCross(
  ax: number, ay: number, bx: number, by: number,
  cx: number, cy: number, dx: number, dy: number,
): boolean {
  const d1 = cross(bx - ax, by - ay, cx - ax, cy - ay);
  const d2 = cross(bx - ax, by - ay, dx - ax, dy - ay);
  const d3 = cross(dx - cx, dy - cy, ax - cx, ay - cy);
  const d4 = cross(dx - cx, dy - cy, bx - cx, by - cy);
  return ((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0));
}

function hitsFrame(a: [number, number], b: [number, number], f: Rect): boolean {
  const x2 = f.x + f.w;
  const y2 = f.y + f.h;
  return (
    segmentsCross(a[0], a[1], b[0], b[1], f.x, f.y, x2, f.y) ||
    segmentsCross(a[0], a[1], b[0], b[1], x2, f.y, x2, y2) ||
    segmentsCross(a[0], a[1], b[0], b[1], x2, y2, f.x, y2) ||
    segmentsCross(a[0], a[1], b[0], b[1], f.x, y2, f.x, f.y)
  );
}

export function projectCrossings(
  d: CovenantDoc,
  segments: Record<string, { points: [number, number][] }>,
  frames: Record<string, { rect: Rect }>,
): ViewerCrossing[] | undefined {
  const frameIds = Object.keys(frames).sort();
  if (!frameIds.length) return undefined;
  const contact = new Set((d.relations ?? []).filter((r) => r.representation === "contact").map((r) => r.id));
  const out: ViewerCrossing[] = [];
  for (const rel of d.relations ?? []) {
    if (contact.has(rel.id)) continue;
    const pts = segments[rel.id]?.points;
    if (!pts || pts.length < 2) continue;
    for (const fid of frameIds) {
      const rect = frames[fid]!.rect;
      let hit = false;
      for (let k = 0; k + 1 < pts.length && !hit; k++) hit = hitsFrame(pts[k]!, pts[k + 1]!, rect);
      if (hit) out.push({ relation: rel.id, frame: fid });
    }
  }
  out.sort((a, b) =>
    a.relation < b.relation ? -1 : a.relation > b.relation ? 1 : a.frame < b.frame ? -1 : a.frame > b.frame ? 1 : 0,
  );
  return out.length ? out : undefined;
}
