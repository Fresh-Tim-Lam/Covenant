/**
 * M3a 声明驱动表单：catalog → 字段规格，草稿校验，实体/草稿互转。
 * 纯函数，不触碰 DOM，便于 jsdom 与纯单测复用。
 */
import type {
  ViewerCatalogSpec,
  ViewerDoc,
  ViewerElement,
  ViewerFrame,
  ViewerLabel,
  ViewerRelation,
} from "../../contract/viewer-data";

export type EditKind = "element" | "relation" | "frame" | "label";
export type FormFieldType = "text" | "textarea" | "select" | "readonly" | "tags";
export interface FormOption {
  value: string;
  label: string;
}
export interface FormField {
  name: string;
  label: string;
  type: FormFieldType;
  required?: boolean;
  options?: FormOption[];
  value?: unknown;
  hint?: string;
}
export interface FormSpec {
  kind: EditKind;
  title: string;
  fields: FormField[];
  shape?: string;
}

type Values = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const specOf = (doc: ViewerDoc, kind: string): ViewerCatalogSpec | undefined =>
  doc.catalog?.byKind?.[kind];

export function kindIds(doc: ViewerDoc, kind: EditKind): string[] {
  if (kind === "element") return (doc.elements ?? []).map((e) => e.id);
  if (kind === "relation") return (doc.relations ?? []).map((r) => r.id);
  if (kind === "frame") return (doc.frames ?? []).map((f) => f.id);
  return (doc.labels ?? []).map((l) => l.id);
}

export function relationKinds(doc: ViewerDoc): string[] {
  const fromCatalog = doc.catalog?.relationKinds ?? [];
  const existing = (doc.relations ?? []).map((r) => r.kind);
  return [...new Set([...fromCatalog, ...existing])].sort();
}

export function frameKinds(doc: ViewerDoc): string[] {
  const known = ["region", "swimlane", "system-boundary", "deployment-zone"];
  return [...new Set([...known, ...(doc.frames ?? []).map((f) => f.kind as string)])];
}

function elementProps(spec: ViewerCatalogSpec | undefined): string[] {
  const required = spec?.requiredProps ?? spec?.required ?? [];
  const enums = Object.keys(spec?.propEnums ?? {});
  return [...new Set([...required, ...enums])];
}

function propField(doc: ViewerDoc, kind: string, prop: string, values: Values): FormField {
  const spec = specOf(doc, kind);
  const required = (spec?.requiredProps ?? spec?.required ?? []).includes(prop);
  const enums = spec?.propEnums?.[prop];
  const name = `props.${prop}`;
  const fallback = spec?.defaults?.[prop] ?? (enums && enums.length ? enums[0] : "");
  return {
    name,
    label: prop,
    type: enums ? "select" : "text",
    required,
    options: enums?.map((v) => ({ value: v, label: v })),
    value: values[name] ?? fallback,
    hint: required ? "profile requiredProps" : prop,
  };
}

function selectEl(doc: ViewerDoc, name: string, label: string, value: unknown): FormField {
  return {
    name,
    label,
    type: "select",
    required: true,
    options: (doc.elements ?? []).map((e) => ({ value: e.id, label: e.name || e.id })),
    value,
  };
}

export function formSpecFor(kind: EditKind, doc: ViewerDoc, values: Values = {}): FormSpec {
  const base: FormField[] = [{ name: "id", label: "id", type: "text", required: true, value: values.id ?? "" }];
  if (kind === "element") {
    const spec = specOf(doc, values.kind as string);
    return {
      kind,
      title: values.id ? "编辑元素" : "新建元素",
      shape: spec?.shape,
      fields: [
        ...base,
        {
          name: "kind",
          label: "kind",
          type: "select",
          required: true,
          options: (doc.catalog?.kinds ?? []).map((k) => ({ value: k, label: k })),
          value: values.kind ?? doc.catalog?.kinds?.[0] ?? "",
        },
        { name: "name", label: "name", type: "text", required: true, value: values.name ?? "" },
        { name: "summary", label: "summary", type: "textarea", value: values.summary ?? "" },
        { name: "tech", label: "tech", type: "text", value: values.tech ?? "" },
        ...elementProps(specOf(doc, values.kind as string)).map((p) =>
          propField(doc, values.kind as string, p, values),
        ),
      ],
    };
  }
  if (kind === "relation") {
    const kinds = relationKinds(doc);
    return {
      kind,
      title: values.id ? "编辑关系" : "新建关系",
      fields: [
        ...base,
        {
          name: "kind",
          label: "kind",
          type: "select",
          required: true,
          options: kinds.map((k) => ({ value: k, label: k })),
          value: values.kind ?? kinds[0] ?? "calls",
        },
        selectEl(doc, "from", "from", values.from ?? ""),
        selectEl(doc, "to", "to", values.to ?? ""),
        { name: "summary", label: "summary", type: "textarea", value: values.summary ?? "" },
        {
          name: "representation",
          label: "representation",
          type: "select",
          options: ["solid", "dashed", "dotted", "contact"].map((v) => ({ value: v, label: v })),
          value: values.representation ?? "solid",
        },
        { name: "role", label: "role", type: "text", value: values.role ?? "" },
      ],
    };
  }
  if (kind === "frame") {
    return {
      kind,
      title: values.id ? "编辑区域" : "新建区域",
      fields: [
        ...base,
        {
          name: "kind",
          label: "kind",
          type: "select",
          required: true,
          options: frameKinds(doc).map((k) => ({ value: k, label: k })),
          value: values.kind ?? "region",
        },
        { name: "name", label: "name", type: "text", required: true, value: values.name ?? "" },
        { name: "members", label: "members（逗号分隔）", type: "tags", value: values.members ?? "" },
        {
          name: "axis",
          label: "axis",
          type: "select",
          options: ["", "horizontal", "vertical"].map((v) => ({ value: v, label: v || "（无）" })),
          value: values.axis ?? "",
        },
      ],
    };
  }
  const frames = (doc.frames ?? []).map((f) => f.id);
  return {
    kind,
    title: values.id ? "编辑标签" : "新建标签",
    fields: [
      ...base,
      { name: "text", label: "text", type: "text", required: true, value: values.text ?? "" },
      {
        name: "attachKind",
        label: "attach.kind",
        type: "select",
        required: true,
        options: ["element", "relation", "frame"].map((v) => ({ value: v, label: v })),
        value: values.attachKind ?? "element",
      },
      {
        name: "attachId",
        label: "attach.id",
        type: "select",
        required: true,
        options: [
          ...(doc.elements ?? []).map((e) => ({ value: e.id, label: e.id })),
          ...(doc.relations ?? []).map((r) => ({ value: r.id, label: r.id })),
          ...frames.map((id) => ({ value: id, label: id })),
        ],
        value: values.attachId ?? "",
      },
      {
        name: "anchor",
        label: "anchor",
        type: "select",
        options: ["inside-top", "inside-bottom", "outside-top", "outside-bottom", "mid", "title-bar", "left", "right", "center"].map((v) => ({ value: v, label: v })),
        value: values.anchor ?? "inside-top",
      },
    ],
  };
}

export function valuesFromEntity(
  kind: EditKind,
  entity: ViewerElement | ViewerRelation | ViewerFrame | ViewerLabel,
): Values {
  const v: Values = { id: entity.id };
  if (kind === "element") {
    const e = entity as ViewerElement;
    v.kind = e.kind;
    v.name = e.name;
    v.summary = e.summary;
    v.tech = e.tech;
    for (const [k, val] of Object.entries(e.props ?? {})) v[`props.${k}`] = val;
  } else if (kind === "relation") {
    const r = entity as ViewerRelation;
    v.kind = r.kind;
    v.from = r.from;
    v.to = r.to;
    v.summary = r.summary;
    v.representation = r.representation;
    v.role = r.role;
  } else if (kind === "frame") {
    const f = entity as ViewerFrame;
    v.kind = f.kind;
    v.name = f.name;
    v.members = (f.members ?? []).join(",");
    v.axis = f.axis ?? "";
  } else {
    const l = entity as ViewerLabel;
    v.text = l.text;
    v.attachKind = l.attach?.kind;
    v.attachId = l.attach?.id;
    v.anchor = l.anchor;
  }
  return v;
}

export function entityFromDraft(kind: EditKind, values: Values): Record<string, unknown> {
  const out: Record<string, unknown> = { id: str(values.id) };
  if (kind === "element") {
    out.kind = str(values.kind);
    out.name = str(values.name);
    if (str(values.summary)) out.summary = str(values.summary);
    if (str(values.tech)) out.tech = str(values.tech);
    const props: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(values)) if (k.startsWith("props.") && str(v)) props[k.slice(6)] = v;
    if (Object.keys(props).length) out.props = props;
  } else if (kind === "relation") {
    out.kind = str(values.kind);
    out.from = str(values.from);
    out.to = str(values.to);
    if (str(values.summary)) out.summary = str(values.summary);
    if (str(values.representation)) out.representation = str(values.representation);
    if (str(values.role)) out.role = str(values.role);
  } else if (kind === "frame") {
    out.kind = str(values.kind);
    out.name = str(values.name);
    out.members = str(values.members).split(",").map((s) => s.trim()).filter(Boolean);
    if (str(values.axis)) out.axis = str(values.axis);
  } else {
    out.text = str(values.text);
    out.attach = { kind: str(values.attachKind), id: str(values.attachId) };
    if (str(values.anchor)) out.anchor = str(values.anchor);
  }
  return out;
}
