/**
 * v0.1 → v0.2 迁移的几何/选择器辅助（纯函数，无 IO）。
 *
 * L2 不能 import layout 包：坐标来源 = `views[].layout.pins`（旧布局产物）；
 * 无 pins 时用**确定性网格回退**（同输入同坐标），并记 warning。
 */
import type { ElementDef, Selector, ViewDef as V01View } from "@covenant/core";
import type { Selector as V02Selector } from "../model";

export const NODE_W = 180;
export const NODE_H = 80;
const ORIGIN_X = 80;
const ORIGIN_Y = 80;
const COL_W = 260;
const ROW_H = 160;
const COLS = 4;
export const CONTAINER_PAD = 24;

export interface Pos {
  x: number;
  y: number;
}
export interface Box extends Pos {
  w: number;
  h: number;
}

/** 确定性网格位置（索引即文档序） */
export function gridPosition(index: number): Pos {
  return {
    x: ORIGIN_X + (index % COLS) * COL_W,
    y: ORIGIN_Y + Math.floor(index / COLS) * ROW_H,
  };
}

/** 某视图下所有元素的坐标：pins 优先，缺失则网格回退 */
export function viewPositions(elements: ElementDef[], view: V01View | undefined): Map<string, Pos> {
  const pins = view?.layout?.pins;
  const out = new Map<string, Pos>();
  elements.forEach((e, i) => {
    const pin = pins?.[e.id];
    out.set(e.id, pin ? { x: pin[0], y: pin[1] } : gridPosition(i));
  });
  return out;
}

/** 成员包围盒（世界坐标）；无成员返回 undefined */
export function bboxOf(memberIds: string[], pos: Map<string, Pos>): Box | undefined {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let any = false;
  for (const id of memberIds) {
    const p = pos.get(id);
    if (!p) continue;
    any = true;
    minX = Math.min(minX, p.x);
    minY = Math.min(minY, p.y);
    maxX = Math.max(maxX, p.x + NODE_W);
    maxY = Math.max(maxY, p.y + NODE_H);
  }
  if (!any) return undefined;
  return {
    x: minX - CONTAINER_PAD,
    y: minY - CONTAINER_PAD,
    w: maxX - minX + CONTAINER_PAD * 2,
    h: maxY - minY + CONTAINER_PAD * 2,
  };
}

const OLD_ID_RE = /^[erf]\.[a-z0-9-]+$/;

/** v0.1 id → v0.2 id（e./r./f. 前缀；l./v./a./k. 保留） */
export function remapId(id: string): string {
  if (id.startsWith("e.")) return `n.${id.slice(2)}`;
  if (id.startsWith("r.")) return `ed.${id.slice(2)}`;
  if (id.startsWith("f.")) return `c.${id.slice(2)}`;
  return id;
}

/** 选择器中的 id/模式 remap（支持 `e.*` 与 tag: 前缀） */
export function remapPattern(pattern: string): string {
  if (pattern === "e.*") return "n.*";
  if (pattern === "r.*") return "ed.*";
  if (pattern === "f.*") return "c.*";
  return OLD_ID_RE.test(pattern) ? remapId(pattern) : pattern;
}

/** 按 include/exclude + tag 模式计算视图可见元素（v0.1 selector 语义的 PoC 子集） */
export function visibleElementIds(elements: ElementDef[], view: V01View): string[] {
  const tags = new Map(elements.map((e) => [e.id, e.tags ?? []]));
  const matches = (id: string, pattern: string): boolean => {
    if (pattern === id) return true;
    if (pattern === "e.*") return id.startsWith("e.");
    if (pattern.startsWith("tag:")) return tags.get(id)?.includes(pattern.slice(4)) ?? false;
    return false;
  };
  const sel = (s: Selector | undefined): string[] | undefined =>
    s?.elements && s.elements.length > 0 ? s.elements : undefined;
  const include = sel(view.include);
  const exclude = sel(view.exclude) ?? [];
  let ids = elements.map((e) => e.id);
  if (include) ids = ids.filter((id) => include.some((p) => matches(id, p)));
  ids = ids.filter((id) => !exclude.some((p) => matches(id, p)));
  return ids;
}

/** v0.1 Selector → v0.2 Selector（键映射；`tag:` 模式归入 tags） */
export function mapSelector(sel: Selector | undefined): V02Selector | undefined {
  if (!sel) return undefined;
  const out: V02Selector = {};
  const tags: string[] = [];
  const split = (patterns: string[] | undefined): string[] => {
    const ids: string[] = [];
    for (const p of patterns ?? []) {
      if (p.startsWith("tag:")) tags.push(p.slice(4));
      else ids.push(remapPattern(p));
    }
    return ids;
  };
  const nodeIds = split(sel.elements);
  const edgeIds = split(sel.relations);
  const containerIds = split(sel.frames);
  if (nodeIds.length) out.nodeIds = nodeIds;
  if (edgeIds.length) out.edgeIds = edgeIds;
  if (containerIds.length) out.containerIds = containerIds;
  for (const t of sel.tags ?? []) tags.push(t);
  if (tags.length) out.tags = [...new Set(tags)];
  return Object.keys(out).length > 0 ? out : undefined;
}
