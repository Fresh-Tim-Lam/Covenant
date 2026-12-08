/**
 * namespace 合并 / kind 查询 / 项目级别名解析（B 批起步，纯函数）。
 * 冲突以 findings 报告（ns/*）；命名空间身份/解析规则见
 * docs/audits/declaration/namespace-identity.md §4。
 */
import type { Finding } from "@covenant/core";
import type {
  KindLookup,
  MergedNamespace,
  NamespaceDef,
  NamespaceDiagramRelation,
  NamespaceKindEntry,
  NamespaceProjection,
} from "./namespace-types";

const uniq = <T>(xs: T[]): T[] => [...new Set(xs)];

/**
 * 合并项目级多个 namespace（用户/agent 视角的"图里可用的词表"）。
 * 同名 kind 由多 namespace 声明 → ns/kind-conflict（裸名歧义，不自动合并，N5）。
 * `namespace` 始终返回（便于别名消歧/诊断）；无输入时报 ns/no-namespaces。
 */
export function mergeNamespaces(decls: NamespaceDef[]): {
  namespace?: MergedNamespace;
  findings: Finding[];
} {
  const findings: Finding[] = [];
  const err = (code: string, message: string): void => {
    findings.push({ code, level: "L3", severity: "error", message, path: "<merge>" });
  };
  if (decls.length === 0) {
    err("ns/no-namespaces", "没有可合并的 namespace 声明");
    return { findings };
  }

  const elements: Record<string, NamespaceKindEntry> = {};
  const relations: Record<string, NamespaceKindEntry> = {};
  const elementIndex: Record<string, string[]> = {};
  const relationIndex: Record<string, string[]> = {};
  const requiredProps: Record<string, string[]> = {};
  const propEnums: Record<string, Record<string, string[]>> = {};
  const contact: Record<string, string> = {};
  const projections: NamespaceProjection[] = [];
  const diagramRelations: NamespaceDiagramRelation[] = [];
  const diagramKinds = new Set<string>();

  for (const decl of decls) {
    const ns = decl.namespace;
    for (const el of decl.elements) {
      const key = `${ns}::${el.kind}`;
      if (elements[key]) continue;
      elements[key] = { namespace: ns, element: el };
      (elementIndex[el.kind] ??= []).push(ns);
    }
    for (const rel of decl.relations) {
      const key = `${ns}::${rel.kind}`;
      if (relations[key]) continue;
      relations[key] = { namespace: ns, relation: rel };
      (relationIndex[rel.kind] ??= []).push(ns);
    }
    for (const [kind, props] of Object.entries(decl.requiredProps)) {
      requiredProps[kind] = uniq([...(requiredProps[kind] ?? []), ...props]);
    }
    for (const [kind, enums] of Object.entries(decl.propEnums)) {
      propEnums[kind] ??= {};
      for (const [prop, allowed] of Object.entries(enums)) {
        const prev = propEnums[kind]![prop];
        if (prev && prev.join("\u0000") !== allowed.join("\u0000")) {
          err("ns/prop-conflict", `propEnums.${kind}.${prop} 在多个 namespace 中取值不同`);
        } else if (!prev) {
          propEnums[kind]![prop] = [...allowed];
        }
      }
    }
    for (const [key, val] of Object.entries(decl.contact ?? {})) {
      if (contact[key] && contact[key] !== val) {
        err("ns/contact-conflict", `contact."${key}" 在多个 namespace 中语义不同`);
      } else {
        contact[key] = val;
      }
    }
    if (decl.projection) projections.push(decl.projection);
    for (const dr of decl.diagramRelations ?? []) {
      if (diagramKinds.has(dr.kind)) {
        err("ns/diagram-relation-conflict", `图间关系 "${dr.kind}" 重复声明`);
      } else {
        diagramKinds.add(dr.kind);
        diagramRelations.push(dr);
      }
    }
  }

  for (const [kind, names] of Object.entries(elementIndex)) {
    if (names.length > 1) {
      err("ns/kind-conflict", `元素 kind "${kind}" 由 ${names.join(", ")} 同时声明（裸名歧义，请用 ns::kind 或 alias）`);
    }
  }
  for (const [kind, names] of Object.entries(relationIndex)) {
    if (names.length > 1) {
      err("ns/relation-conflict", `关系 kind "${kind}" 由 ${names.join(", ")} 同时声明（裸名歧义）`);
    }
  }

  let projection: NamespaceProjection | null = null;
  if (projections.length > 0) {
    const intent = uniq(projections.flatMap((p) => p.intent));
    const impl = uniq(projections.flatMap((p) => p.impl));
    const overlap = intent.filter((f) => impl.includes(f));
    if (overlap.length > 0) err("ns/projection-conflict", `合并后 intent/impl 重叠：${overlap.join(" | ")}`);
    const level: Record<string, string> = {};
    for (const p of projections) Object.assign(level, p.level ?? {});
    projection = { intent, impl, ...(Object.keys(level).length ? { level } : {}) };
  }

  return {
    namespace: {
      refs: decls.map((d) => d.namespace),
      elements,
      relations,
      elementIndex,
      relationIndex,
      requiredProps,
      propEnums,
      contact,
      projection,
      diagramRelations,
    },
    findings,
  };
}

/** 项目级 alias 解析：命中则返回全限定名（ns::kind），否则原样返回（支持别名透传）。 */
export function resolveAlias(aliases: Record<string, string>, name: string): string {
  return aliases[name] ?? name;
}

/**
 * 在合并后的词表中查 kind：支持裸名 / 全限定 `ns::kind` / 项目别名。
 * 返回 null=不存在；`candidates` 非空=裸名歧义（列出全限定候选）。
 */
export function lookupKind(
  merged: MergedNamespace,
  kind: string,
  aliases: Record<string, string> = {},
): KindLookup | null {
  const resolved = resolveAlias(aliases, kind);
  if (resolved.includes("::")) {
    const entry = merged.elements[resolved] ?? merged.relations[resolved];
    return entry
      ? { namespace: entry.namespace, element: entry.element, relation: entry.relation }
      : null;
  }
  const namespaces = uniq([
    ...(merged.elementIndex[resolved] ?? []),
    ...(merged.relationIndex[resolved] ?? []),
  ]);
  if (namespaces.length === 0) return null;
  if (namespaces.length > 1) {
    return { candidates: namespaces.map((ns) => `${ns}::${resolved}`) };
  }
  const key = `${namespaces[0]}::${resolved}`;
  const entry = merged.elements[key] ?? merged.relations[key];
  return entry
    ? { namespace: entry.namespace, element: entry.element, relation: entry.relation }
    : null;
}

/**
 * contact 语义只读辅助（供 validate/alignment、bridge 消费）。
 * 接受单个 namespace 声明或 `mergeNamespaces` 结果；无声明返回空对象。
 * 语义键 = 空间关系机制闭集 adjacent/overlap/flush，值 = 声明文本。
 */
export function contactSemantics(
  namespace?: NamespaceDef | MergedNamespace | null,
): Record<string, string> {
  if (!namespace) return {};
  return { ...(namespace.contact ?? {}) };
}
