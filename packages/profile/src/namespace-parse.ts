/**
 * namespace.yaml 解析（段 1–6 手写校验，等价 schema/namespace.schema.json）。
 * 解析口径沿用内核：parseDocument = YAML 1.2 CORE_SCHEMA + 禁锚点（L0 错误码 parse/*）；
 * 命名空间语义错误统一 `ns/*`（level L3）。
 */
import { parseDocument } from "@covenant/core";
import type { Finding } from "@covenant/core";
import { ELEMENT_SHAPES } from "./catalog";
import type {
  NamespaceArrow,
  NamespaceDef,
  NamespaceDiagramRelation,
  NamespaceElementDecl,
  NamespaceLine,
  NamespaceProjection,
  NamespaceRelationDecl,
  NamespaceShape,
} from "./namespace-types";

const REF_RE = /^[a-z][a-z0-9-]*@[0-9]+$/;
const SLUG_RE = /^[a-z][a-z0-9-]{0,62}$/;
const PROP_RE = /^[a-z][a-z0-9_-]*$/;
const FIELD_RE = /^(summary|tech|tags|impl_status|evidence|links|props\.[a-z][a-z0-9_-]*)$/;
const SEMVER_RE = /^[0-9]+\.[0-9]+\.[0-9]+([-+].*)?$/;
const LINES = ["solid", "dashed", "dotted"] as const;
const ARROWS = ["none", "target", "both"] as const;
const CONTACTS = ["adjacent", "overlap", "flush"] as const;
const LAYERS = ["L0", "L1", "L2", "L3", "L4"] as const;
const FIELDS = new Set([
  "namespace", "version", "extends", "title", "elements", "relations",
  "requiredProps", "propEnums", "contact", "projection", "diagramRelations",
]);

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);
const isStrArr = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((x) => typeof x === "string");
const uniq = <T>(xs: T[]): T[] => [...new Set(xs)];
const pick = <T extends string>(list: readonly T[], v: unknown): T | undefined =>
  typeof v === "string" && (list as readonly string[]).includes(v) ? (v as T) : undefined;

/** 解析 namespace.yaml 文本；有 error finding 时不返回声明（与 parseDocument 风格一致）。 */
export function parseNamespace(
  text: string,
  file = "<namespace>",
): { namespace?: NamespaceDef; findings: Finding[] } {
  const findings: Finding[] = [];
  const err = (code: string, message: string, fixHint?: string): void => {
    findings.push({ code, level: "L3", severity: "error", message, path: file, fixHint });
  };
  const parsed = parseDocument(text, file);
  findings.push(...parsed.findings);
  if (!parsed.doc) return { findings };
  const raw = parsed.doc as unknown as Record<string, unknown>;

  for (const key of Object.keys(raw)) {
    if (!key.startsWith("x-") && !FIELDS.has(key)) {
      err("ns/unknown-field", `未知字段 "${key}"（自定义字段请用 x- 前缀）`);
    }
  }
  const nsRef = raw["namespace"];
  if (typeof nsRef !== "string" || !REF_RE.test(nsRef)) {
    err("ns/namespace-ref", `namespace 必须是 name@major（当前 ${JSON.stringify(nsRef)}）`, "形如 order-team@1");
  }
  const optStr = (key: string, pattern: RegExp, code: string, hint?: string): string | undefined => {
    const v = raw[key];
    if (v === undefined) return undefined;
    if (typeof v !== "string" || !pattern.test(v)) {
      err(code, `${key} "${String(v)}" 格式不合法`, hint);
      return undefined;
    }
    return v;
  };
  const version = optStr("version", SEMVER_RE, "ns/version", "形如 1.0.0");
  const extendsRef = optStr("extends", REF_RE, "ns/extends-ref", "形如 kernel@1");
  const title = optStr("title", /^.{1,120}$/s, "ns/title");

  // 段 1：elements（kind + shape）
  const elements: NamespaceElementDecl[] = [];
  const elementKinds = new Set<string>();
  const rawElements = raw["elements"];
  if (!Array.isArray(rawElements)) err("ns/elements", "缺少 elements 段（至少声明 1 个元素 kind）");
  else {
    rawElements.forEach((item, i) => {
      if (!isObj(item)) return void err("ns/element", `elements[${i}] 必须是对象`);
      const kind = item["kind"];
      if (typeof kind !== "string" || !SLUG_RE.test(kind)) {
        return void err("ns/element-kind", `elements[${i}].kind 必须是 slug`);
      }
      if (elementKinds.has(kind)) err("ns/duplicate-kind", `元素 kind "${kind}" 重复声明`);
      elementKinds.add(kind);
      let shape: NamespaceShape | undefined;
      if (item["shape"] !== undefined) {
        shape = pick(ELEMENT_SHAPES, item["shape"]);
        if (!shape) err("ns/unknown-shape", `未知 shape "${String(item["shape"])}"`, `可用：${ELEMENT_SHAPES.join(" | ")}`);
      }
      elements.push(shape ? { kind, shape } : { kind });
    });
  }
  if (elements.length === 0) err("ns/elements", "elements 段至少声明 1 个元素 kind");

  // 段 2：relations + roles（from/to 必须是本文件已声明的元素 kind）
  const relations: NamespaceRelationDecl[] = [];
  const relationKinds = new Set<string>();
  const rawRelations = raw["relations"];
  if (rawRelations !== undefined && !Array.isArray(rawRelations)) err("ns/relations", "relations 必须是数组");
  else {
    (rawRelations as unknown[] | undefined)?.forEach((item, i) => {
      if (!isObj(item)) return void err("ns/relation", `relations[${i}] 必须是对象`);
      const kind = item["kind"];
      if (typeof kind !== "string" || !SLUG_RE.test(kind)) {
        return void err("ns/relation-kind", `relations[${i}].kind 必须是 slug`);
      }
      if (relationKinds.has(kind)) err("ns/duplicate-relation-kind", `关系 kind "${kind}" 重复声明`);
      relationKinds.add(kind);
      const rel: NamespaceRelationDecl = { kind };
      if (item["line"] !== undefined) {
        const line: NamespaceLine | undefined = pick(LINES, item["line"]);
        if (!line) err("ns/unknown-line", `relation "${kind}".line 必须是 ${LINES.join(" | ")}`);
        else rel.line = line;
      }
      if (item["arrow"] !== undefined) {
        const arrow: NamespaceArrow | undefined = pick(ARROWS, item["arrow"]);
        if (!arrow) err("ns/unknown-arrow", `relation "${kind}".arrow 必须是 ${ARROWS.join(" | ")}`);
        else rel.arrow = arrow;
      }
      const roles = item["roles"];
      if (roles !== undefined) {
        if (!isStrArr(roles) || !roles.every((r) => SLUG_RE.test(r))) {
          err("ns/role", `relation "${kind}".roles 必须是 slug 数组`);
        } else {
          rel.roles = uniq(roles);
        }
      }
      for (const side of ["from", "to"] as const) {
        const arr = item[side];
        if (arr === undefined) continue;
        if (!isStrArr(arr)) {
          err("ns/relation-endpoint", `relation "${kind}".${side} 必须是元素 kind 数组`);
          continue;
        }
        for (const target of arr) {
          if (!elementKinds.has(target)) {
            err("ns/relation-endpoint", `relation "${kind}".${side} 引用未声明的元素 kind "${target}"`);
          }
        }
        const normalized = uniq(arr);
        if (side === "from") rel.from = normalized;
        else rel.to = normalized;
      }
      relations.push(rel);
    });
  }

  // 段 3：requiredProps / propEnums（kind 必须已在 elements 声明）
  const requiredProps: Record<string, string[]> = {};
  const rawRequired = raw["requiredProps"];
  if (rawRequired !== undefined && !isObj(rawRequired)) err("ns/required-props", "requiredProps 必须是对象");
  else {
    for (const [kind, props] of Object.entries(rawRequired ?? {})) {
      if (!elementKinds.has(kind)) err("ns/required-unknown-kind", `requiredProps."${kind}" 未在 elements 声明`);
      else if (!isStrArr(props) || !props.every((p) => PROP_RE.test(p))) err("ns/required-prop", `requiredProps."${kind}" 必须是属性名数组`);
      else requiredProps[kind] = uniq(props);
    }
  }
  const propEnums: Record<string, Record<string, string[]>> = {};
  const rawEnums = raw["propEnums"];
  if (rawEnums !== undefined && !isObj(rawEnums)) err("ns/prop-enums", "propEnums 必须是对象");
  else {
    for (const [kind, enums] of Object.entries(rawEnums ?? {})) {
      if (!elementKinds.has(kind)) {
        err("ns/prop-enum-kind", `propEnums."${kind}" 未在 elements 声明`);
        continue;
      }
      if (!isObj(enums)) {
        err("ns/prop-enum", `propEnums."${kind}" 必须是对象`);
        continue;
      }
      const out: Record<string, string[]> = {};
      for (const [prop, allowed] of Object.entries(enums)) {
        if (!PROP_RE.test(prop)) err("ns/prop-enum", `propEnums."${kind}" 的属性名 "${prop}" 不合法`);
        else if (!isStrArr(allowed) || allowed.length === 0) err("ns/prop-enum", `propEnums."${kind}.${prop}" 必须是非空字符串数组`);
        else out[prop] = uniq(allowed);
      }
      propEnums[kind] = out;
    }
  }

  // 段 4：contact（键=机制闭集，值=语义文本）
  const contact: Record<string, string> = {};
  const rawContact = raw["contact"];
  if (rawContact !== undefined && !isObj(rawContact)) err("ns/contact", "contact 必须是对象");
  else {
    for (const [key, val] of Object.entries(rawContact ?? {})) {
      if (!pick(CONTACTS, key)) err("ns/unknown-contact", `未知 contact 键 "${key}"`, `可用：${CONTACTS.join(" | ")}`);
      else if (typeof val !== "string" || val.trim() === "") err("ns/unknown-contact", `contact."${key}" 必须是非空语义文本`);
      else contact[key] = val;
    }
  }

  // 段 5：projection（intent/impl 字段分类 + 可选 L0–L4）
  let projection: NamespaceProjection | undefined;
  const rawProjection = raw["projection"];
  if (rawProjection !== undefined && !isObj(rawProjection)) err("ns/projection", "projection 必须是对象");
  else if (isObj(rawProjection)) {
    const { intent, impl, level: rawLevel } = rawProjection;
    const badFields = (v: unknown): boolean => !isStrArr(v) || !v.every((f) => FIELD_RE.test(f));
    if (badFields(intent)) err("ns/projection-unknown-field", "projection.intent 必须是内核字段/已声明 props 路径");
    if (badFields(impl)) err("ns/projection-unknown-field", "projection.impl 必须是内核字段/已声明 props 路径");
    if (isStrArr(intent) && isStrArr(impl)) {
      const overlap = intent.filter((f) => impl.includes(f));
      if (overlap.length > 0) err("ns/projection-conflict", `intent/impl 重叠：${overlap.join(" | ")}`);
      let level: Record<string, string> | undefined;
      if (rawLevel !== undefined) {
        if (!isObj(rawLevel)) err("ns/projection-level", "projection.level 必须是对象");
        else {
          level = {};
          for (const [kind, lv] of Object.entries(rawLevel)) {
            const layer = pick(LAYERS, lv);
            if (!elementKinds.has(kind)) err("ns/projection-level", `projection.level 的 kind "${kind}" 未声明`);
            else if (!layer) err("ns/projection-level", `"${kind}" 的层级必须是 ${LAYERS.join(" | ")}`);
            else level[kind] = layer;
          }
        }
      }
      projection = { intent: uniq(intent), impl: uniq(impl), ...(level ? { level } : {}) };
    }
  }

  // 段 6：diagramRelations（图命名空间；v0 只记录方向/对称）
  const diagramRelations: NamespaceDiagramRelation[] = [];
  const diagramKinds = new Set<string>();
  const rawDiagram = raw["diagramRelations"];
  if (rawDiagram !== undefined && !Array.isArray(rawDiagram)) err("ns/diagram-relations", "diagramRelations 必须是数组");
  else {
    (rawDiagram as unknown[] | undefined)?.forEach((item, i) => {
      if (!isObj(item)) return void err("ns/diagram-relation", `diagramRelations[${i}] 必须是对象`);
      const kind = item["kind"];
      if (typeof kind !== "string" || !SLUG_RE.test(kind)) {
        return void err("ns/diagram-relation", `diagramRelations[${i}].kind 必须是 slug`);
      }
      if (diagramKinds.has(kind)) err("ns/duplicate-diagram-relation", `图间关系 "${kind}" 重复声明`);
      diagramKinds.add(kind);
      const dr: NamespaceDiagramRelation = { kind };
      if (item["symmetric"] !== undefined) {
        if (typeof item["symmetric"] !== "boolean") err("ns/diagram-relation", `"${kind}".symmetric 必须是布尔`);
        else dr.symmetric = item["symmetric"];
      }
      if (item["description"] !== undefined) {
        if (typeof item["description"] !== "string" || item["description"].trim() === "") {
          err("ns/diagram-relation-description", `"${kind}".description 必须是非空文本`);
        } else dr.description = item["description"];
      }
      diagramRelations.push(dr);
    });
  }

  if (findings.some((f) => f.severity === "error")) return { findings };
  const decl: NamespaceDef = {
    namespace: nsRef as string,
    elements,
    relations,
    requiredProps,
    propEnums,
    ...(version ? { version } : {}),
    ...(extendsRef ? { extends: extendsRef } : {}),
    ...(title ? { title } : {}),
    ...(Object.keys(contact).length ? { contact } : {}),
    ...(projection ? { projection } : {}),
    ...(diagramRelations.length ? { diagramRelations } : {}),
  };
  return { namespace: decl, findings };
}
