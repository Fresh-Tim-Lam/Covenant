/** M3a 草稿轻量校验：必填/枚举/id 唯一/引用存在。 */
import type { ViewerCatalogSpec, ViewerDoc } from "../../contract/viewer-data";
import { kindIds, type EditKind } from "./schema";

type Values = Record<string, unknown>;
const str = (v: unknown): string => (typeof v === "string" ? v : v == null ? "" : String(v));
const specOf = (doc: ViewerDoc, kind: string): ViewerCatalogSpec | undefined => doc.catalog?.byKind?.[kind];
const ID_PATTERN: Record<EditKind, RegExp> = {
  element: /^e\.[A-Za-z0-9_-]+$/,
  relation: /^r\.[A-Za-z0-9_-]+$/,
  frame: /^f\.[A-Za-z0-9_-]+$/,
  label: /^l\.[A-Za-z0-9_-]+$/,
};

export function validateDraft(
  kind: EditKind,
  values: Values,
  doc: ViewerDoc,
  editingId?: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  const id = str(values.id);
  if (!id) errors.id = "id 必填";
  else if (!ID_PATTERN[kind].test(id)) errors.id = `id 需匹配 ${ID_PATTERN[kind]}`;
  else if (id !== editingId && kindIds(doc, kind).includes(id)) errors.id = "id 已存在";

  if (kind === "element") {
    const kindValue = str(values.kind);
    if (!kindValue) errors.kind = "kind 必填";
    else if (!(doc.catalog?.kinds ?? []).includes(kindValue)) errors.kind = "kind 不在 catalog";
    if (!str(values.name)) errors.name = "name 必填";
    const spec = specOf(doc, kindValue);
    for (const p of spec?.requiredProps ?? spec?.required ?? []) {
      if (!str(values[`props.${p}`])) errors[`props.${p}`] = `${p} 为必填 props`;
    }
    for (const [p, allowed] of Object.entries(spec?.propEnums ?? {})) {
      const v = str(values[`props.${p}`]);
      if (v && !allowed.includes(v)) errors[`props.${p}`] = `${p} 必须是 ${allowed.join(" / ")}`;
    }
  } else if (kind === "relation") {
    if (!str(values.kind)) errors.kind = "kind 必填";
    if (!str(values.from)) errors.from = "from 必填";
    if (!str(values.to)) errors.to = "to 必填";
    if (str(values.from) && !kindIds(doc, "element").includes(str(values.from))) errors.from = "from 元素不存在";
    if (str(values.to) && !kindIds(doc, "element").includes(str(values.to))) errors.to = "to 元素不存在";
  } else if (kind === "frame") {
    if (!str(values.kind)) errors.kind = "kind 必填";
    if (!str(values.name)) errors.name = "name 必填";
    const members = str(values.members).split(",").map((s) => s.trim()).filter(Boolean);
    if (members.some((m) => !kindIds(doc, "element").includes(m))) errors.members = "members 含不存在元素";
  } else {
    if (!str(values.text)) errors.text = "text 必填";
    const k = str(values.attachKind);
    const aid = str(values.attachId);
    if (!k) errors.attachKind = "attach.kind 必填";
    if (!aid) errors.attachId = "attach.id 必填";
    else if (!(k === "element" ? kindIds(doc, "element") : k === "relation" ? kindIds(doc, "relation") : kindIds(doc, "frame")).includes(aid)) {
      errors.attachId = "attach 目标不存在";
    }
  }
  return errors;
}
