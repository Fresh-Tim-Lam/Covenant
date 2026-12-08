/**
 * catalog 投影测试（P0-4 / task-36）。
 * 校验：11 个 profile 全覆盖、kind 列表与 ProfileDef 一致、shape 映射合法、
 * 默认值填充、约束码投影、未知 profile/kind 回退、纯函数确定性。
 */
import { describe, expect, it } from "vitest";
import { getProfile, listProfiles } from "./index";
import {
  buildCatalog,
  catalogForDocKinds,
  ELEMENT_SHAPES,
  shapeForKind,
  type ElementSpec,
  type ElementShape,
} from "./catalog";

const SHAPES = new Set<string>(ELEMENT_SHAPES);

function specKeys(spec: ElementSpec): string[] {
  return Object.keys(spec).sort();
}

describe("catalog：11 个 profile 全覆盖", () => {
  it("注册表恰好 11 个 profile", () => {
    expect(listProfiles()).toHaveLength(11);
  });

  it("每个 profile：kinds/byKind 与 ProfileDef 一致，字段完整", () => {
    for (const ref of listProfiles()) {
      const profile = getProfile(ref)!;
      const catalog = buildCatalog(ref);
      expect(catalog.kinds, ref).toEqual(profile.elements);
      expect(Object.keys(catalog.byKind).sort(), ref).toEqual([...profile.elements].sort());
      for (const kind of catalog.kinds) {
        const spec = catalog.byKind[kind]!;
        expect(spec.kind, `${ref}:${kind}`).toBe(kind);
        expect(SHAPES.has(spec.shape), `${ref}:${kind} shape=${spec.shape}`).toBe(true);
        expect(Array.isArray(spec.required)).toBe(true);
        expect(spec.required).toEqual(profile.requiredProps[kind] ?? []);
        expect(Array.isArray(spec.constraints)).toBe(true);
        expect(spec.layer).toBeNull();
        expect(spec.projection).toBeNull();
        expect(specKeys(spec)).toEqual([
          "constraints",
          "defaults",
          "kind",
          "layer",
          "projection",
          "required",
          "shape",
        ]);
      }
    }
  });

  it("关键 profile 的 kind 列表与 profile 定义一致（硬编码防漂移）", () => {
    expect(buildCatalog("c4-container@1").kinds).toEqual([
      "person",
      "container",
      "datastore",
      "queue",
      "external-system",
    ]);
    expect(buildCatalog("dfd@1").kinds).toEqual(["external-entity", "process", "data-store"]);
    expect(buildCatalog("er@1").kinds).toEqual(["entity", "attribute"]);
  });

  it("mixed@1 覆盖全部 11 profile 的 kind 并集", () => {
    const union = new Set<string>();
    for (const ref of listProfiles()) {
      if (ref === "mixed@1") continue;
      for (const kind of getProfile(ref)!.elements) union.add(kind);
    }
    const mixed = buildCatalog("mixed@1");
    expect(mixed.kinds.slice().sort()).toEqual([...union].sort());
    for (const kind of mixed.kinds) {
      expect(SHAPES.has(mixed.byKind[kind]!.shape), kind).toBe(true);
    }
  });
});

describe("catalog：shape 映射", () => {
  it("语义形状映射到现有 render 几何/工厂目标", () => {
    expect(buildCatalog("c4-context@1").byKind["person"]!.shape).toBe("person");
    expect(buildCatalog("c4-container@1").byKind["datastore"]!.shape).toBe("cylinder");
    expect(buildCatalog("c4-container@1").byKind["queue"]!.shape).toBe("hexagon");
    expect(buildCatalog("c4-component@1").byKind["interface"]!.shape).toBe("hexagon");
    expect(buildCatalog("deployment@1").byKind["node"]!.shape).toBe("hexagon");
    expect(buildCatalog("er@1").byKind["entity"]!.shape).toBe("box");
    expect(buildCatalog("er@1").byKind["attribute"]!.shape).toBe("stadium");
  });

  it("流程图形状：decision/start/io 与 render 现有几何一致", () => {
    const flow = buildCatalog("flowchart@1");
    expect(flow.byKind["decision"]!.shape).toBe("diamond");
    expect(flow.byKind["start"]!.shape).toBe("stadium");
    expect(flow.byKind["end"]!.shape).toBe("stadium");
    expect(flow.byKind["io"]!.shape).toBe("parallelogram");
    expect(flow.byKind["process"]!.shape).toBe("rounded-box");
  });

  it("同名 kind 跨剖面冲突由 per-profile 覆盖解决（dfd.process 圆形 ≠ flowchart.process 方框）", () => {
    expect(buildCatalog("dfd@1").byKind["process"]!.shape).toBe("circle");
    expect(buildCatalog("flowchart@1").byKind["process"]!.shape).toBe("rounded-box");
    expect(shapeForKind("process", "dfd@1")).toBe("circle");
  });

  it("未知 kind 回退 box；未知 profile 不影响 kind 级回退", () => {
    expect(shapeForKind("no-such-kind")).toBe<ElementShape>("box");
    expect(shapeForKind("no-such-kind", "c4-container@1")).toBe<ElementShape>("box");
  });
});

describe("catalog：默认值与必填", () => {
  it("propEnums 首个允许值作为 defaults（确定性预填）", () => {
    expect(buildCatalog("c4-container@1").byKind["datastore"]!.defaults).toEqual({
      storage_kind: "rdbms",
    });
    expect(buildCatalog("dfd@1").byKind["data-store"]!.defaults).toEqual({ storage_kind: "rdbms" });
    expect(buildCatalog("deployment@1").byKind["node"]!.defaults).toEqual({ env: "dev" });
    expect(buildCatalog("c4-context@1").byKind["software-system"]!.defaults).toEqual({
      scope: "in",
    });
  });

  it("无枚举的 kind defaults 为空对象（不填充空串绕过 required）", () => {
    expect(buildCatalog("c4-container@1").byKind["container"]!.defaults).toEqual({});
    expect(buildCatalog("er@1").byKind["entity"]!.defaults).toEqual({});
    expect(buildCatalog("sequence@1").byKind["actor"]!.defaults).toEqual({});
  });

  it("required 来自 requiredProps", () => {
    const c4 = buildCatalog("c4-container@1");
    expect(c4.byKind["container"]!.required).toEqual(["tech"]);
    expect(c4.byKind["datastore"]!.required).toEqual(["tech", "storage_kind"]);
    expect(buildCatalog("er@1").byKind["attribute"]!.required).toEqual(["parent", "type"]);
    expect(buildCatalog("sequence@1").byKind["actor"]!.required).toEqual([]);
  });
});

describe("catalog：constraints 投影（v0 过渡）", () => {
  it("有剖面规则的 profile 投影出稳定规则码", () => {
    expect(buildCatalog("er@1").byKind["entity"]!.constraints).toContain("er/attribute-parent");
    expect(buildCatalog("flowchart@1").byKind["decision"]!.constraints).toContain(
      "flow/decision-branches",
    );
    expect(buildCatalog("state@1").byKind["state"]!.constraints).toContain(
      "state/transition-conflict",
    );
    expect(buildCatalog("sequence@1").byKind["participant"]!.constraints).toContain("seq/order");
  });

  it("无剖面规则的 profile 约束为空（c4-container/dfd/mixed）", () => {
    expect(buildCatalog("c4-container@1").byKind["container"]!.constraints).toEqual([]);
    expect(buildCatalog("dfd@1").byKind["process"]!.constraints).toEqual([]);
    expect(buildCatalog("mixed@1").byKind["module"]!.constraints).toEqual([]);
  });
});

describe("catalog：回退与纯函数", () => {
  it("未知 profile：空 catalog / 空 kinds（调用方回退旧逻辑，不抛异常）", () => {
    expect(buildCatalog("no-such-profile@9")).toEqual({ kinds: [], byKind: {} });
    expect(catalogForDocKinds("no-such-profile@9")).toEqual([]);
  });

  it("catalogForDocKinds = buildCatalog().kinds", () => {
    for (const ref of listProfiles()) {
      expect(catalogForDocKinds(ref), ref).toEqual(buildCatalog(ref).kinds);
    }
  });

  it("纯函数：两次构建深相等，且返回值可安全修改", () => {
    const a = buildCatalog("c4-container@1");
    const b = buildCatalog("c4-container@1");
    expect(a).toEqual(b);
    a.kinds.push("mutated");
    a.byKind["container"]!.required.push("mutated");
    const c = buildCatalog("c4-container@1");
    expect(c.kinds).not.toContain("mutated");
    expect(c.byKind["container"]!.required).not.toContain("mutated");
  });
});
