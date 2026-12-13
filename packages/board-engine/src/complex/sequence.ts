/** Sequence 容器骨架：8 种生命线/activation/fragment 的类型只定义，行为 P3。 */
export const LIFELINE_TYPES = ["boundary", "control", "entity", "data_base", "queue", "collection", "actor_lifeline", "object_lifeline"] as const;
export type LifelineType = (typeof LIFELINE_TYPES)[number];
export const FRAGMENT_OPERATORS = ["alt", "opt", "loop", "par", "break", "critical", "neg", "assert", "ignore", "consider"] as const;
export interface LifelineSpec { type: LifelineType; size: number }
export interface ActivationSpec { parentId: string; y: number; height: number }
export interface SequenceStub {
  kind: "sequence";
  lifeline: LifelineType;
  size: number;
  activations: number;
  operators: string[];
}
export function sequenceStub(lifeline: LifelineSpec, activations: readonly ActivationSpec[], operators: readonly string[] = []): SequenceStub {
  return { kind: "sequence", lifeline: lifeline.type, size: lifeline.size, activations: activations.length, operators: [...operators] };
}
