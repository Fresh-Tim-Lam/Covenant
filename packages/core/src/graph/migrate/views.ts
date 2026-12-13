/**
 * v0.1 → v0.2 迁移：视图/批注/约束映射与逐视图几何差异（report.conflicts/overrides）。
 */
import type {
  AnnotationDef as V01Annotation,
  CovenantDoc,
  DocConstraint,
  ViewDef as V01View,
} from "@covenant/core";
import type { AnnotationDef, ViewDef } from "../model";
import { bboxOf, mapSelector, remapId, remapPattern, viewPositions } from "./geometry";
import type { MigrationReport } from "./report";

const OLD_ID_RE = /^[erf]\.[a-z0-9-]+$/;
const VIEW_KIND: Record<string, "node" | "edge" | "container"> = {
  element: "node",
  relation: "edge",
  frame: "container",
};

export function mapViews(src: CovenantDoc, report: MigrationReport): ViewDef[] {
  const srcViews = src.views ?? [];
  const views: ViewDef[] = srcViews.length
    ? srcViews.map((v, i) => mapView(v, i, report))
    : [{ id: "v.default", title: "默认视图" }];
  const elements = src.elements ?? [];
  const frames = src.frames ?? [];
  const anyPins = srcViews.some((v) => Object.keys(v.layout?.pins ?? {}).length > 0);
  if (srcViews.length > 0 && !anyPins) {
    report.warnings.push({ code: "migrate/layout-fallback", message: "v0.1 无 layout.pins：节点坐标用确定性网格近似（多视图共享）" });
  } else if (srcViews.some((v) => Object.keys(v.layout?.pins ?? {}).length === 0)) {
    report.warnings.push({ code: "migrate/layout-partial", message: "部分视图无 layout.pins：缺失节点回退网格坐标" });
  }
  if (srcViews.length > 1) {
    const baseNodes = viewPositions(elements, srcViews[0]);
    for (let i = 1; i < srcViews.length; i += 1) {
      const pos = viewPositions(elements, srcViews[i]);
      const nodes: Record<string, { x: number; y: number }> = {};
      for (const e of elements) {
        const base = baseNodes.get(e.id);
        const cur = pos.get(e.id);
        if (base && cur && (Math.abs(base.x - cur.x) > 0.5 || Math.abs(base.y - cur.y) > 0.5)) {
          nodes[remapId(e.id)] = { x: cur.x, y: cur.y };
          report.conflicts.push({ view: srcViews[i]!.id, id: remapId(e.id), kind: "node", reason: "per-view pins 与首视图不同，写入 geometryOverrides" });
        }
      }
      const containers: Record<string, { x: number; y: number }> = {};
      for (const f of frames) {
        const base = bboxOf(f.members, baseNodes);
        const cur = bboxOf(f.members, pos);
        if (base && cur && (Math.abs(base.x - cur.x) > 0.5 || Math.abs(base.y - cur.y) > 0.5)) {
          containers[remapId(f.id)] = { x: cur.x, y: cur.y };
          report.conflicts.push({ view: srcViews[i]!.id, id: remapId(f.id), kind: "container", reason: "成员包围盒与首视图不同，写入 geometryOverrides" });
        }
      }
      if (Object.keys(nodes).length || Object.keys(containers).length) {
        views[i]!.geometryOverrides = {
          ...(views[i]!.geometryOverrides ?? {}),
          ...(Object.keys(nodes).length ? { nodes } : {}),
          ...(Object.keys(containers).length ? { containers } : {}),
        };
        report.warnings.push({ code: "migrate/pin-missing", message: `view ${srcViews[i]!.id} 存在逐视图几何差异（已写 geometryOverrides 并记 conflicts）` });
      }
    }
  }
  return views;
}

function mapView(v: V01View, index: number, report: MigrationReport): ViewDef {
  if (v.layout?.engine) report.skipped.push({ path: `views[${index}].layout.engine`, reason: "自动布局是 L3 动作，不落盘" });
  if (v.layout?.direction) report.skipped.push({ path: `views[${index}].layout.direction`, reason: "自动布局是 L3 动作，不落盘" });
  if (v.layout?.spacing) report.skipped.push({ path: `views[${index}].layout.spacing`, reason: "自动布局是 L3 动作，不落盘" });
  const include = mapSelector(v.include);
  const exclude = mapSelector(v.exclude);
  const present = v.present
    ? {
        ...(v.present.notation ? { notation: v.present.notation } : {}),
        ...(v.present.theme ? { theme: v.present.theme } : {}),
        ...(v.present.show_frame_labels !== undefined ? { showContainerLabels: v.present.show_frame_labels } : {}),
        ...(v.present.node_style ? { nodeStyle: v.present.node_style } : {}),
        ...(v.present.annotations ? { annotations: v.present.annotations } : {}),
      }
    : undefined;
  const view: ViewDef = {
    id: v.id,
    title: v.title,
    ...(v.profile ? { profile: v.profile } : {}),
    ...(include ? { include } : {}),
    ...(exclude ? { exclude } : {}),
    ...(present && Object.keys(present).length ? { present } : {}),
  };
  const canvas = v.canvas as Record<string, unknown> | undefined;
  if (canvas) {
    if (canvas["viewport"] !== undefined) view.canvas = { viewport: canvas["viewport"] as NonNullable<ViewDef["canvas"]>["viewport"] };
    const others = Object.keys(canvas).filter((k) => k !== "viewport");
    if (others.length) report.skipped.push({ path: `views[${index}].canvas.${others[0]}`, reason: "视图 canvas 非 viewport 键无 v0.2 映射" });
  }
  return view;
}

export function mapAnnotation(a: V01Annotation, report: MigrationReport): AnnotationDef {
  const t = a.target;
  let target: AnnotationDef["target"];
  if (t.kind === "region") {
    target = { kind: "region", view: t.view, rect: t.rect, ...(t.quote ? { quote: t.quote } : {}) };
  } else {
    const segment = "segment" in t ? t.segment : undefined;
    target = {
      kind: VIEW_KIND[t.kind] ?? (t.kind as "view" | "document"),
      id: remapId(t.id),
      ...(t.aspect ? { aspect: t.aspect } : {}),
      ...(segment !== undefined ? { segment } : {}),
    };
    if (segment !== undefined) {
      report.conflicts.push({ view: "-", id: a.id, kind: "annotation", reason: "旧 target.segment 保留兼容；推荐改写为 u" });
    }
  }
  const { target: _old, ...rest } = a;
  return { ...rest, target } as AnnotationDef;
}

export function mapConstraints(list: DocConstraint[]): DocConstraint[] {
  const remapValue = (v: unknown): unknown => {
    if (typeof v === "string") return OLD_ID_RE.test(v) ? remapId(v) : v;
    if (Array.isArray(v)) return v.map(remapValue);
    if (v !== null && typeof v === "object") {
      return Object.fromEntries(Object.entries(v as Record<string, unknown>).map(([k, x]) => [k, remapValue(x)]));
    }
    return v;
  };
  return list.map((c) => remapValue(c) as DocConstraint);
}

/** v0.1 imports 的 select 前缀 remap（供 v01.ts 使用） */
export const remapSelect = (select: string[]): string[] => select.map(remapPattern);
