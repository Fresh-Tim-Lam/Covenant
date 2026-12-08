/**
 * 剖面内核/注册表（Tier-1）：公共基线 kernel@1 的可校验约束由 validate L2 提供，
 * 此处集中剖面注册表与"ref → ProfileDef"查询函数。
 * 权威定义见 docs/design/profiles-catalog-v0.md §1/§2。
 */
import type { ProfileDef } from "./types";
import { C4_COMPONENT, C4_CONTAINER, C4_CONTEXT } from "./c4";
import { DFD } from "./dfd";
import { ER } from "./er";
import { FLOWCHART } from "./flowchart";
import { DEPLOYMENT } from "./deployment";
import { GRAPH } from "./graph";
import { SEQUENCE } from "./sequence";
import { STATE } from "./state";
import { MIXED } from "./mixed";

/** 注册顺序 = 公开 `listProfiles()` 顺序（与拆分前完全一致，勿重排） */
const REGISTRY: Record<string, ProfileDef> = {
  [C4_CONTAINER.ref]: C4_CONTAINER,
  [DFD.ref]: DFD,
  [ER.ref]: ER,
  [FLOWCHART.ref]: FLOWCHART,
  [C4_CONTEXT.ref]: C4_CONTEXT,
  [DEPLOYMENT.ref]: DEPLOYMENT,
  [C4_COMPONENT.ref]: C4_COMPONENT,
  [GRAPH.ref]: GRAPH,
  [SEQUENCE.ref]: SEQUENCE,
  [STATE.ref]: STATE,
  [MIXED.ref]: MIXED,
};

/** 通过 "name@major" 取剖面；未知剖面返回 undefined 由调用方报错 */
export function getProfile(ref: string): ProfileDef | undefined {
  return REGISTRY[ref];
}

export function listProfiles(): string[] {
  return Object.keys(REGISTRY);
}

/** 取剖面的主版本（用于文档 profile 与 view profile 的兼容性提示） */
export function majorOf(ref: string): number {
  const at = ref.lastIndexOf("@");
  return at < 0 ? NaN : Number(ref.slice(at + 1));
}
