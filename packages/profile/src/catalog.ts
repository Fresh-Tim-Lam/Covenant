/**
 * 元素工厂 catalog 投影（P0-4）。
 *
 * 从现有 `ProfileDef`（packages/profile/src/index.ts）投影出元素工厂可消费的
 * `ElementSpecCatalog`：`kind + shape + defaults + required + constraints + layer + projection`
 * （字段定义见 docs/design/element-factory-v0.md §3.1）。
 *
 * 用途：构建期把本 catalog 投影为 viewer 创建表单/工具栏的唯一词表来源，
 * 替换 `elementKindOptions` / `templateForKind` / `ELEM_PALETTE` 三处硬编码（render 侧迁移另接）。
 *
 * 边界：
 * - 只做数据投影；不改 `ProfileDef` 导出，不依赖 render/layout/viewer。
 * - `shape` v0 是语义形状名（工厂目标值），渲染样式仍由 render 的 THEME 决定（element-factory §5）。
 * - `layer`/`projection` v0 为 null：层级属视图（view.x-layer）、projection 段属命名空间（batch B）。
 * - 本文件是纯函数：同输入同输出，便于构建期缓存与单测。
 */
import { getProfile } from "./kernel";
import type { ProfileDef } from "./types";

/** v0 元素形状枚举（工厂目标值；约 10 种，见 atom-model-v0.md §1） */
export const ELEMENT_SHAPES = [
  "box",
  "rounded-box",
  "cylinder",
  "circle",
  "diamond",
  "person",
  "hexagon",
  "stadium",
  "parallelogram",
] as const;

export type ElementShape = (typeof ELEMENT_SHAPES)[number];

/** 元素模具（工厂生产 ElementDef 的声明数据；docs/design/element-factory-v0.md §3.1） */
export interface ElementSpec {
  kind: string;
  shape: ElementShape;
  /** 默认 props（v0 取 propEnums 首个允许值，供表单预填；无枚举的必填项不填充） */
  defaults: Record<string, unknown>;
  /** 必填 props（ProfileDef.requiredProps） */
  required: string[];
  /** 剖面级可校验规则码（v0 从 rules 函数源提取的过渡投影；规则闭集化后改数据字段） */
  constraints: string[];
  /** v0 无 profile 级层级：null，由视图 view.x-layer 继承覆盖 */
  layer: string | null;
  /** v0 projection 段未落地（命名空间 batch B）：null，alignment 只投影内核字段 */
  projection: { intent: string[]; impl: string[] } | null;
}

export interface ElementSpecCatalog {
  /** 该剖面允许的元素 kind（稳定顺序 = ProfileDef.elements） */
  kinds: string[];
  byKind: Record<string, ElementSpec>;
}

/**
 * 语义形状映射（全局默认）。
 * 依据 render 现有几何（packages/render/src/index.ts）：decision→diamond、
 * start/end/initial/final→stadium、io→parallelogram、attribute→stadium、junction→circle；
 * person/cylinder/hexagon 为工厂目标形状（render v0 尚未逐一绘制，迁移时消费）。
 */
const SHAPE_BY_KIND: Record<string, ElementShape> = {
  // C4 家族
  person: "person",
  container: "rounded-box",
  datastore: "cylinder",
  queue: "hexagon",
  "external-system": "box",
  "software-system": "rounded-box",
  component: "rounded-box",
  interface: "hexagon",
  "container-ref": "box",
  // DFD
  "external-entity": "box",
  process: "rounded-box",
  "data-store": "cylinder",
  // ER
  entity: "box",
  attribute: "stadium",
  // 流程图（ISO 5807）
  start: "stadium",
  end: "stadium",
  decision: "diamond",
  io: "parallelogram",
  predefined: "box",
  subprocess: "box",
  // 部署
  node: "hexagon",
  artifact: "box",
  // 依赖图
  module: "box",
  package: "box",
  file: "box",
  function: "box",
  external: "box",
  // 序列图
  actor: "person",
  participant: "box",
  // 状态机
  initial: "circle",
  final: "circle",
  state: "rounded-box",
  choice: "diamond",
  composite: "rounded-box",
};

/** 同名 kind 跨剖面语义冲突时的覆盖（dfd.process 是圆形处理，flowchart.process 是方框处理步骤） */
const SHAPE_BY_PROFILE: Record<string, Record<string, ElementShape>> = {
  "dfd@1": { process: "circle" },
};

/** 取 kind 的工厂形状；未知 kind 回退 box（构建期前向兼容） */
export function shapeForKind(kind: string, profileRef?: string): ElementShape {
  const override = profileRef ? SHAPE_BY_PROFILE[profileRef]?.[kind] : undefined;
  return override ?? SHAPE_BY_KIND[kind] ?? "box";
}

/** v0 默认值：propEnums 首个允许值（确定性，避免空串绕过 required 校验） */
function defaultsFor(profile: ProfileDef, kind: string): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [prop, allowed] of Object.entries(profile.propEnums[kind] ?? {})) {
    const first = allowed[0];
    if (first !== undefined) out[prop] = first;
  }
  return out;
}

const RULE_CODE_RE = /code:\s*"([^"]+)"/g;

/**
 * v0 过渡：剖面规则仍是 TS 函数闭包（ProfileRule），无法静态导出结构化约束；
 * 从函数源提取 `code: "x/y"` 作为规则码投影。规则数据化（闭集）后改为声明字段。
 */
function constraintsFor(profile: ProfileDef): string[] {
  const codes = new Set<string>();
  for (const rule of profile.rules ?? []) {
    for (const match of rule.toString().matchAll(RULE_CODE_RE)) {
      const code = match[1];
      if (code) codes.add(code);
    }
  }
  return [...codes].sort();
}

/**
 * 从剖面注册表生成 catalog；未知剖面返回空 catalog（调用方回退旧逻辑），不抛异常。
 */
export function buildCatalog(profileRef: string): ElementSpecCatalog {
  const profile = getProfile(profileRef);
  if (!profile) return { kinds: [], byKind: {} };

  const kinds = [...profile.elements];
  const constraints = constraintsFor(profile);
  const byKind: Record<string, ElementSpec> = {};
  for (const kind of kinds) {
    byKind[kind] = {
      kind,
      shape: shapeForKind(kind, profileRef),
      defaults: defaultsFor(profile, kind),
      required: [...(profile.requiredProps[kind] ?? [])],
      constraints: [...constraints],
      layer: null,
      projection: null,
    };
  }
  return { kinds, byKind };
}

/** 文档对应剖面的默认元素 kind 列表（viewer 下拉/工具栏用；未知剖面返回空数组） */
export function catalogForDocKinds(profileRef: string): string[] {
  return buildCatalog(profileRef).kinds;
}
