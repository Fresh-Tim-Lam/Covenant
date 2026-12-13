/**
 * graph v0.2：model → YAML（确定性序列化，L2 纯函数）。
 *
 * 确定性约定：对象键按字典序（js-yaml sortKeys）、数组保持作者序、剔除 undefined、
 * 无时间戳/随机；`parse(serialize(doc))` 再序列化应得到相同字节（幂等）。
 * 不保留注释（C1：不引入 yaml@2；注释丢失由迁移报告承接）。
 */
import yaml from "js-yaml";
import type { GraphDoc } from "./model";

/** 剔除 undefined（含嵌套对象/数组），并拒绝无法序列化的值（NaN/Infinity 由校验拦截） */
function clean(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(clean);
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v === undefined) continue;
      out[k] = clean(v);
    }
    return out;
  }
  return value;
}

export interface SerializeOptions {
  /** 行宽；默认 -1（不折行，便于 diff） */
  lineWidth?: number;
}

/** 序列化为确定性 YAML 文本（以单个换行结尾）。 */
export function serializeGraph(doc: GraphDoc, opts: SerializeOptions = {}): string {
  const text = yaml.dump(clean(doc), {
    schema: yaml.CORE_SCHEMA,
    sortKeys: true,
    noRefs: true,
    lineWidth: opts.lineWidth ?? -1,
    quotingType: '"',
    forceQuotes: false,
  });
  return text.endsWith("\n") ? text : `${text}\n`;
}
