/**
 * graph v0.2 fast 校验 L1 下半：containers（preset 载体/table/sequence/tree）+ labels +
 * canvas（viewport/ink/embeds）+ views（geometryOverrides warning）+ annotations 目标枚举。
 */
import type { ContainerDef, GraphDoc, LabelDef } from "./model";
import {
  ANCHORS,
  CONTAINER_PRESETS,
  FIELDS,
  ID_RE,
  LIFELINE_TYPES,
  TREE_LINES,
  TREE_LAYOUTS,
  isArr,
  isNum,
  isPos,
  isStr,
  obj,
  type Ctx,
  type Obj,
} from "./validate-common";

export interface StructureOptions {
  /** 迁移产物：允许 geometryOverrides 而不报 graph/geometry-override */
  allowGeometryOverrides?: boolean;
}

export function checkStructure(doc: GraphDoc, ctx: Ctx, opts: StructureOptions = {}): void {
  const add = ctx.add;
  const root = doc as unknown as Obj;
  const body = root["graph"] as Obj;
  const containers = isArr(body?.["containers"]) ? (body!["containers"] as ContainerDef[]) : [];
  const labels = isArr(body?.["labels"]) ? (body!["labels"] as LabelDef[]) : [];

  // ---------- containers ----------
  const carrier = (c: ContainerDef, key: "table" | "sequence" | "tree", required: boolean): void => {
    const has = c[key] !== undefined;
    if (required && !has) add("graph/preset-carrier", "L1", "error", `container ${c.id} preset=${c.preset} 缺少 ${key}`, c.id);
    if (!required && has) add("graph/preset-carrier", "L1", "error", `container ${c.id} preset=${c.preset} 不应携带 ${key}`, c.id);
  };
  for (const c of containers) {
    const o = obj(c);
    if (!o) { add("graph/invalid-type", "L1", "error", "container 必须是对象"); continue; }
    const id = o["id"] as string | undefined;
    if (!isStr(o["id"]) || !ID_RE.test(o["id"]) || !o["id"].startsWith("c.")) add("graph/pattern", "L1", "error", "container id 必须是 c.<slug>", id);
    if (!isStr(o["kind"]) || o["kind"].trim() === "") add("graph/missing-field", "L1", "error", `container ${String(id)} 缺少 kind`, id);
    if (o["preset"] === undefined || !CONTAINER_PRESETS.has(o["preset"] as string)) {
      add("graph/enum", "L1", "error", `container ${String(id)}.preset 必须 ∈ ${[...CONTAINER_PRESETS].join("|")}`, id);
    }
    if (o["membership"] !== undefined && o["membership"] !== "exclusive" && o["membership"] !== "overlap") add("graph/enum", "L1", "error", `container ${String(id)}.membership 非法`, id);
    const preset = o["preset"] as string;
    if (preset === "table" || preset === "fragment") {
      carrier(c, "table", true);
      const t = obj(o["table"]);
      if (t) {
        const rows = isArr(t["rowSizes"]) ? (t["rowSizes"] as unknown[]) : [];
        const cols = isArr(t["colSizes"]) ? (t["colSizes"] as unknown[]) : [];
        if (!rows.every(isPos) || rows.length === 0) add("graph/table-size", "L1", "error", `container ${String(id)}.table.rowSizes 必须是正数数组`, id);
        if (!cols.every(isPos) || cols.length === 0) add("graph/table-size", "L1", "error", `container ${String(id)}.table.colSizes 必须是正数数组`, id);
        const seen = new Set<string>();
        for (const cell of isArr(t["cells"]) ? (t["cells"] as Obj[]) : []) {
          const co = obj(cell);
          const row = co?.["row"] as number | undefined;
          const col = co?.["col"] as number | undefined;
          if (!Number.isInteger(row) || !Number.isInteger(col) || (row as number) < 1 || (row as number) > rows.length || (col as number) < 1 || (col as number) > cols.length) {
            add("graph/table-cell", "L1", "error", `container ${String(id)}.table.cells 坐标 1-based 越界`, id);
            continue;
          }
          const key = `${row}:${col}`;
          if (seen.has(key)) add("graph/table-cell", "L1", "error", `container ${String(id)}.table.cells 坐标重复 ${key}`, id);
          seen.add(key);
          for (const span of ["rowSpan", "colSpan"] as const) {
            const v = co?.[span];
            if (v !== undefined && (!Number.isInteger(v) || (v as number) < 1)) add("graph/table-cell", "L1", "error", `container ${String(id)}.table.cells.${span} 必须 ≥ 1`, id);
          }
        }
        const at = obj(o["at"]);
        if (at && isPos(at["w"]) && isPos(at["h"])) {
          const sumCols = cols.reduce<number>((s, v) => s + (isPos(v) ? v : 0), 0);
          const sumRows = rows.reduce<number>((s, v) => s + (isPos(v) ? v : 0), 0);
          if (Math.abs(sumCols - at["w"]) > 0.5) add("graph/table-size", "L1", "warning", `container ${String(id)}.table.colSizes 之和 ${sumCols} ≠ at.w ${at["w"]}`, id);
          if (Math.abs(sumRows - at["h"]) > 0.5) add("graph/table-size", "L1", "warning", `container ${String(id)}.table.rowSizes 之和 ${sumRows} ≠ at.h ${at["h"]}`, id);
        }
      }
    } else carrier(c, "table", false);
    if (preset === "lifeline") {
      carrier(c, "sequence", true);
      const sq = obj(o["sequence"]);
      if (sq && !LIFELINE_TYPES.has(sq["type"] as string)) add("graph/sequence-type", "L1", "error", `container ${String(id)}.sequence.type 非法`, id);
      if (sq && !isPos(sq["size"])) add("graph/sequence-size", "L1", "error", `container ${String(id)}.sequence.size 必须 > 0`, id);
    } else carrier(c, "sequence", false);
    if (preset === "tree") {
      carrier(c, "tree", true);
      const tr = obj(o["tree"]);
      if (tr) {
        if (!isStr(tr["root"])) add("graph/mindmap-root", "L1", "error", `container ${String(id)}.tree.root 必须是节点 id`, id);
        if (!TREE_LAYOUTS.has(tr["layout"] as string)) add("graph/mindmap-layout", "L1", "error", `container ${String(id)}.tree.layout 非法`, id);
        if (tr["lineStyle"] !== undefined && !TREE_LINES.has(tr["lineStyle"] as string)) add("graph/mindmap-linestyle", "L1", "error", `container ${String(id)}.tree.lineStyle 非法`, id);
      }
    } else carrier(c, "tree", false);
    const layout = obj(o["layout"]);
    if (layout && layout["axis"] !== "horizontal" && layout["axis"] !== "vertical") add("graph/enum", "L1", "error", `container ${String(id)}.layout.axis 非法`, id);
    for (const key of Object.keys(o)) {
      if (!key.startsWith("x-") && !FIELDS.container.has(key as never)) add("graph/unknown-field", "L1", "error", `container 未知字段 "${key}"`, id);
    }
  }

  // ---------- labels ----------
  for (const l of labels) {
    const o = obj(l);
    if (!o) { add("graph/invalid-type", "L1", "error", "label 必须是对象"); continue; }
    const id = o["id"] as string | undefined;
    if (!isStr(o["id"]) || !ID_RE.test(o["id"]) || !o["id"].startsWith("l.")) add("graph/pattern", "L1", "error", "label id 必须是 l.<slug>", id);
    const text = o["text"];
    if (!isStr(text) || text.length < 1 || text.length > 2048) add("graph/invalid-type", "L1", "error", `label ${String(id)}.text 必须 1–2048 字符`, id);
    const attach = o["attach"];
    if (attach === null) {
      if (!isNum(o["x"]) || !isNum(o["y"])) add("graph/missing-field", "L1", "error", `独立 label ${String(id)} 需要 x/y`, id);
    } else {
      const a = obj(attach);
      if (!a || !new Set(["node", "edge", "container"]).has(a["kind"] as string)) add("label/attach", "L1", "error", `label ${String(id)}.attach.kind 非法`, id);
      else if (!isStr(a["id"]) || !ID_RE.test(a["id"])) add("label/attach", "L1", "error", `label ${String(id)}.attach.id 非法`, id);
    }
    if (o["anchor"] !== undefined && !ANCHORS.has(o["anchor"] as string)) add("label/anchor", "L1", "error", `label ${String(id)}.anchor 非法`, id);
    for (const key of Object.keys(o)) {
      if (!key.startsWith("x-") && !FIELDS.label.has(key as never)) add("graph/unknown-field", "L1", "error", `label 未知字段 "${key}"`, id);
    }
  }

  // ---------- canvas ----------
  const canvas = obj(root["canvas"]);
  if (canvas) {
    const vp = obj(canvas["viewport"]);
    if (vp && (!isNum(vp["x"]) || !isNum(vp["y"]) || !isPos(vp["zoom"]))) add("graph/invalid-type", "L1", "error", "canvas.viewport 需要 x/y/zoom>0");
    for (const em of isArr(canvas["embeds"]) ? (canvas["embeds"] as Obj[]) : []) {
      const e = obj(em);
      if (!e) { add("graph/invalid-type", "L1", "error", "embed 必须是对象"); continue; }
      const id = e["id"];
      const src = obj(e["src"]);
      if (!isStr(id) || !ID_RE.test(id) || !id.startsWith("em.")) add("graph/pattern", "L1", "error", "embed id 必须是 em.<slug>");
      if (e["kind"] !== "image" && e["kind"] !== "svg") add("graph/embed-kind", "L1", "error", `embed ${String(id)}.kind 非法`);
      if (!src || (src["type"] !== "data" && src["type"] !== "url") || !isStr(src["value"])) {
        add("graph/embed-src", "L1", "error", `embed ${String(id)}.src 非法`);
      } else if (src["type"] === "data" && (src["value"] as string).length > 2_000_000) {
        add("graph/embed-limit", "L1", "error", `embed ${String(id)} data 超过 2MB`);
      } else if (src["type"] === "url") {
        add("graph/embed-network", "L1", "warning", `embed ${String(id)} 引用网络 URL（v0 默认离线，需 profile 允许）`);
      }
      const natural = obj(e["natural"]);
      if (!natural || !isPos(natural["w"]) || !isPos(natural["h"])) add("graph/embed-natural", "L1", "error", `embed ${String(id)}.natural 非法`);
      if (e["fit"] !== undefined && !new Set(["contain", "cover", "fill", "none"]).has(e["fit"] as string)) add("graph/embed-fit", "L1", "error", `embed ${String(id)}.fit 非法`);
    }
  }

  // ---------- views ----------
  for (const view of isArr(root["views"]) ? (root["views"] as Obj[]) : []) {
    const v = obj(view);
    if (!v) { add("graph/invalid-type", "L1", "error", "view 必须是对象"); continue; }
    if (!isStr(v["id"]) || !ID_RE.test(v["id"]) || !v["id"].startsWith("v.")) add("graph/pattern", "L1", "error", "view id 必须是 v.<slug>");
    if (!isStr(v["title"])) add("graph/missing-field", "L1", "error", `view ${String(v["id"])} 缺少 title`, v["id"] as string);
    if (v["geometryOverrides"] !== undefined && !opts.allowGeometryOverrides) {
      add("graph/geometry-override", "L1", "warning", `view ${String(v["id"])} 使用 geometryOverrides（仅迁移期；P4 后 error）`, v["id"] as string);
    }
  }

  // ---------- annotations（目标枚举；引用存在性在 L2） ----------
  for (const an of isArr(root["annotations"]) ? (root["annotations"] as Obj[]) : []) {
    const a = obj(an);
    if (!a) { add("graph/invalid-type", "L1", "error", "annotation 必须是对象"); continue; }
    if (!isStr(a["id"]) || !ID_RE.test(a["id"]) || !a["id"].startsWith("a.")) add("graph/pattern", "L1", "error", "annotation id 必须是 a.<slug>");
    const target = obj(a["target"]);
    if (!target || !new Set(["node", "edge", "container", "label", "view", "document", "region"]).has(target["kind"] as string)) {
      add("annotation/target", "L1", "error", `annotation ${String(a["id"])}.target.kind 非法`, a["id"] as string);
    }
  }
}
