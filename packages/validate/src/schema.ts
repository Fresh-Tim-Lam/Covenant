import { join } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";
import { findRepoRoot, readTextFile } from "@covenant/core";
import type { CovenantDoc, Finding } from "@covenant/core";

/* eslint-disable @typescript-eslint/no-explicit-any */
let cachedValidator: any = null;

function getValidator(): any {
  if (cachedValidator) return cachedValidator;
  const ajv = new Ajv2020({ allErrors: true, strict: false });
  addFormats(ajv);
  const schemaPath = join(findRepoRoot(), "schema", "kernel.schema.json");
  const schema = JSON.parse(readTextFile(schemaPath));
  cachedValidator = ajv.compile(schema);
  return cachedValidator;
}

/** 从 JSON Pointer 里尽量还原出元素 id，便于 finding 可定位 */
function idAtPath(doc: CovenantDoc, instancePath: string): string | undefined {
  const segs = instancePath.split("/").filter(Boolean);
  if (segs.length < 2) return undefined;
  const [coll, indexStr] = segs;
  const index = Number(indexStr);
  if (!Number.isInteger(index)) return undefined;
  const lists: Record<string, any[] | undefined> = {
    elements: doc.elements,
    relations: doc.relations,
    frames: doc.frames,
    labels: doc.labels,
    views: doc.views,
    annotations: doc.annotations,
    constraints: doc.constraints,
  };
  const list = lists[coll ?? ""];
  const item = list?.[index];
  return typeof item?.id === "string" ? item.id : undefined;
}

function hintFor(err: { keyword?: string; params?: any; instancePath?: string }): string {
  switch (err.keyword) {
    case "required":
      return `补上必填字段 ${String(err.params?.missingProperty ?? "")}`;
    case "additionalProperties":
      return `删除未知字段 "${String(err.params?.additionalProperty ?? "")}"，自定义字段请用 x- 前缀`;
    case "enum":
      return `取值必须是：${String((err.params?.allowedValues ?? []).join(" | "))}`;
    case "pattern":
      return "检查 ID / 版本号格式（见 schema/README.md）";
    case "const":
      return `字段值必须为 ${String(err.params?.allowedValue ?? "")}`;
    case "type":
      return `类型应为 ${String(err.params?.type ?? "")}`;
    default:
      return "按 schema/kernel.schema.json 修正";
  }
}

/** L1：结构 schema */
export function validateL1(doc: CovenantDoc, file: string): Finding[] {
  const validate = getValidator();
  if (validate(doc)) return [];
  return (validate.errors ?? []).map((err: any) => ({
    code: `schema/${String(err.keyword)}`,
    level: "L1" as const,
    severity: "error" as const,
    message: `${err.instancePath || "/"} ${err.message ?? ""}`.trim(),
    elementId: idAtPath(doc, err.instancePath ?? ""),
    path: file,
    fixHint: hintFor(err),
  }));
}
