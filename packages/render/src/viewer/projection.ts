/**
 * CDV 投影字段（构建期）：把「设计意图 + 实现投影」所需原始字段投影进 HTML 内嵌数据。
 *
 * viewer 运行时按与 validate/alignment.ts 同源的规则计算 alignment（B3 可抽共享）；
 * 视图级 x-layer / x-include-closed 走 schema 的 x-* 扩展位。
 */
import type { CovenantDoc, ViewDef } from "@covenant/core";

export interface CdvNodeFields {
  props?: Record<string, unknown>;
  constraints?: unknown[];
  links?: { kind: string; ref: string }[];
}

export interface CdvViewFields {
  /** 层级（L0 / L0.5 / L1…），来自 view["x-layer"] 或 present["x-layer"] */
  layer: string | null;
  /** 历史视图：true 时显示已关闭（有 closeReason）的关系 */
  includeClosed: boolean;
  elements: Record<string, CdvNodeFields>;
  relations: Record<string, CdvNodeFields>;
}

type Ext = Record<string, unknown>;

function pick(node: {
  props?: Record<string, unknown>;
  constraints?: unknown[];
  links?: { kind: string; ref: string }[];
}): CdvNodeFields {
  const out: CdvNodeFields = {};
  if (node.props && Object.keys(node.props).length) out.props = node.props;
  if (node.constraints && node.constraints.length) out.constraints = node.constraints;
  if (node.links && node.links.length) out.links = node.links;
  return out;
}

export function projectCdvFields(d: CovenantDoc, viewDef?: ViewDef): CdvViewFields {
  const view = (viewDef ?? {}) as Ext;
  const present = (view.present ?? {}) as Ext;
  return {
    layer: (view["x-layer"] as string | undefined) ?? (present["x-layer"] as string | undefined) ?? null,
    includeClosed: !!(view["x-include-closed"] ?? present["x-include-closed"]),
    elements: Object.fromEntries((d.elements ?? []).map((e) => [e.id, pick(e)])),
    relations: Object.fromEntries((d.relations ?? []).map((r) => [r.id, pick(r)])),
  };
}
