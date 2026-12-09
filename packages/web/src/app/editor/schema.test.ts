import { describe, expect, it } from "vitest";
import { fixtureDoc } from "./fixture";
import { formHtml } from "./form";
import { formSpecFor, valuesFromEntity } from "./schema";
import { validateDraft } from "./validate";

describe("M3a 声明驱动表单", () => {
  it("按 catalog 生成字段：kind/name/requiredProps/propEnums/shape", () => {
    const doc = fixtureDoc();
    const spec = formSpecFor("element", doc, { kind: "datastore" });
    expect(spec.shape).toBe("cylinder");
    const names = spec.fields.map((f) => f.name);
    expect(names).toContain("kind");
    expect(names).toContain("name");
    expect(names).toContain("props.storage_kind");
    const prop = spec.fields.find((f) => f.name === "props.storage_kind")!;
    expect(prop.type).toBe("select");
    expect(prop.required).toBe(true);
    expect(prop.options?.map((o) => o.value)).toEqual(["rdbms", "kv"]);
    const html = formHtml(spec);
    expect(html).toContain('<select name="kind"');
    expect(html).toContain('<option value="datastore" selected>');
    expect(html).toContain('name="props.storage_kind"');
  });

  it("必填/枚举/id 唯一/引用校验", () => {
    const doc = fixtureDoc();
    const base = { id: "e.new", kind: "datastore", name: "N" };
    expect(validateDraft("element", base, doc)["props.storage_kind"]).toContain("必填");
    expect(
      validateDraft("element", { ...base, "props.storage_kind": "sqlite" }, doc)["props.storage_kind"],
    ).toContain("必须是");
    expect(validateDraft("element", { ...base, "props.storage_kind": "kv" }, doc)).toEqual({});
    expect(validateDraft("element", { ...base, id: "e.a", "props.storage_kind": "kv" }, doc).id).toBe("id 已存在");
    expect(
      validateDraft("relation", { id: "r.x", kind: "calls", from: "e.a", to: "e.none" }, doc).to,
    ).toContain("不存在");
  });

  it("编辑值回填", () => {
    const doc = fixtureDoc();
    const values = valuesFromEntity("element", doc.elements![1]!);
    expect(values).toMatchObject({ id: "e.db", kind: "datastore", name: "DB", "props.storage_kind": "rdbms" });
  });
});
