/**
 * 侧栏分组规则（M1b-2）：与旧版 `render/html.ts` 的 docGroup 一致。
 * 优先 doc.meta.group → 来源路径 → doc.id 命名空间；分组顺序固定。
 */
import type { CovenantDoc } from "@covenant/core";

export const GROUP_ORDER = ["自身架构", "系统契约", "示例演示", "模板", "其他"];

export function groupRank(name: string): number {
  const i = GROUP_ORDER.indexOf(name);
  return i < 0 ? GROUP_ORDER.length : i;
}

function groupFromId(id: string): string {
  if (id === "covenant/self-architecture") return "自身架构";
  if (id === "covenant/self") return "系统契约";
  if (id === "covenant/package-graph") return "示例演示";
  if (/^templates?\//.test(id)) return "模板";
  if (/^(example|examples|order|orders|payments|topology|quickstart)\//.test(id)) return "示例演示";
  return "其他";
}

export function docGroup(doc: CovenantDoc, source?: string): string {
  const declared = (doc.meta as unknown as Record<string, unknown> | undefined)?.group;
  if (typeof declared === "string" && declared.trim()) return declared.trim();
  const src = (source ?? "").replace(/\\/g, "/");
  if (src) {
    if (/(^|\/)arch\//.test(src)) return "系统契约";
    if (/examples\/covenant-self[^/]*$/.test(src)) return "自身架构";
    if (/(^|\/)examples\//.test(src)) return "示例演示";
    if (/(^|\/)templates\//.test(src)) return "模板";
  }
  return groupFromId(doc.id);
}
