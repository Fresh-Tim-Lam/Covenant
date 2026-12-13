/**
 * graph v0.2 fast 校验入口：L1（字段/枚举/preset 载体）+ L2（引用/唯一/环/容差）。
 *
 * 不做（上层 L3/P2）：profile 词表与关系矩阵、requiredProps、role 闭集、
 * table T1–T8 / sequence L1–L7 / mindmap T1–T7 全量不变量。纯函数、无 IO、无 profile 依赖。
 */
import type { Finding } from "@covenant/core";
import type { Endpoint, GraphDoc, LabelAttach } from "./model";
import { checkRootAndFields } from "./validate-fields";
import { checkStructure, type StructureOptions } from "./validate-structure";
import {
  ENDPOINT_KINDS,
  ID_RE,
  U_TOL,
  isArr,
  isNum,
  isStr,
  makeCtx,
  obj,
  quantized,
  type GraphBody,
  type Obj,
} from "./validate-common";

export interface ValidateFastOptions extends StructureOptions {
  file?: string;
}

const isEmptyStr = (v: unknown): boolean => typeof v === "string" && v.trim() === "";

export function validateGraphFast(doc: GraphDoc, opts: ValidateFastOptions = {}): Finding[] {
  const ctx = makeCtx(opts.file ?? "<graph>");
  const add = ctx.add;
  const body = checkRootAndFields(doc, ctx);
  checkStructure(doc, ctx, opts);
  const root = doc as unknown as Obj;

  // ---------- 全局 id 唯一 ----------
  const nodeById = new Map<string, (typeof body.nodes)[number]>();
  const edgeById = new Map<string, (typeof body.edges)[number]>();
  const containerById = new Map<string, (typeof body.containers)[number]>();
  const labelById = new Map<string, (typeof body.labels)[number]>();
  const counts = new Map<string, number>();
  const collect = (items: { id?: string }[], map?: Map<string, unknown>): void => {
    for (const item of items) {
      const id = obj(item)?.["id"];
      if (!isStr(id)) continue;
      counts.set(id, (counts.get(id) ?? 0) + 1);
      map?.set(id, item);
    }
  };
  collect(body.nodes, nodeById as Map<string, unknown>);
  collect(body.edges, edgeById as Map<string, unknown>);
  collect(body.containers, containerById as Map<string, unknown>);
  collect(body.labels, labelById as Map<string, unknown>);
  for (const [id, count] of counts) if (count > 1) add("graph/duplicate-id", "L2", "error", `id 重复：${id}`, id);

  // ---------- 端点校验器（结构 + 引用 + u 容差） ----------
  const checkEndpoint = (ep: unknown, where: string, owner: string): Endpoint | undefined => {
    const e = obj(ep);
    if (!e || !ENDPOINT_KINDS.has(e["kind"] as string)) {
      add("graph/dangling-ref", "L2", "error", `${where} 端点非法`, owner);
      return undefined;
    }
    const kind = e["kind"] as string;
    if (kind === "free") {
      add("graph/free-endpoint", "L2", "warning", `${where} 自由端点（junction 派生；不阻断）`, owner);
      if (!isNum(e["x"]) || !isNum(e["y"])) add("graph/dangling-ref", "L2", "error", `${where} 自由端点需要 x/y`, owner);
      return ep as Endpoint;
    }
    if (!isStr(e["id"]) || !ID_RE.test(e["id"])) {
      add("graph/dangling-ref", "L2", "error", `${where}.id 非法`, owner);
      return undefined;
    }
    if (kind === "node" && !nodeById.has(e["id"])) add("graph/dangling-ref", "L2", "error", `${where} 引用不存在的 node：${e["id"]}`, owner);
    if (kind === "container" && !containerById.has(e["id"])) add("graph/dangling-ref", "L2", "error", `${where} 引用不存在的 container：${e["id"]}`, owner);
    if (kind === "edge") {
      const u = e["u"];
      if (!isNum(u) || u < 0 || u > 1 || !quantized(u)) add("graph/segref-u", "L2", "error", `${where}.u 必须 0≤u≤1 且 1e-6 量化`, owner);
      if (!edgeById.has(e["id"])) add("graph/dangling-ref", "L2", "error", `${where} 宿主 edge 不存在：${e["id"]}`, owner);
    }
    return ep as Endpoint;
  };

  const hostOf = new Map<string, string[]>();
  for (const e of body.edges) {
    const owner = e.id;
    for (const [where, epRaw] of [["from", e.from], ["to", e.to]] as const) {
      const ep = checkEndpoint(epRaw, `edge ${owner}.${where}`, owner);
      if (ep?.kind === "edge") {
        hostOf.set(owner, [...(hostOf.get(owner) ?? []), ep.id]);
        if (ep.id === owner) add("graph/segref-cycle", "L2", "error", `edge ${owner} 自引用为宿主`, owner);
      }
      if (e.semantic?.representation === "contact" && ep && ep.kind !== "node" && ep.kind !== "container") {
        add("graph/contact-endpoint", "L2", "error", `contact 边 ${owner} 端点只能是 node/container`, owner);
      }
    }
  }

  // ---------- nodes：semantic.parent / slot / attach / content ----------
  const embedIds = new Set<string>();
  for (const em of isArr((root["canvas"] as Obj | undefined)?.["embeds"]) ? ((root["canvas"] as Obj)["embeds"] as Obj[]) : []) {
    const id = obj(em)?.["id"];
    if (isStr(id)) embedIds.add(id);
  }
  for (const n of body.nodes) {
    const o = obj(n) ?? {};
    const id = n.id;
    const sem = obj(o["semantic"]) ?? {};
    if (isStr(sem["parent"]) && !nodeById.has(sem["parent"])) add("graph/dangling-ref", "L2", "error", `node ${id}.semantic.parent 不存在：${sem["parent"]}`, id);
    const slot = obj(o["slot"]);
    if (slot) {
      const c = containerById.get(slot["container"] as string);
      if (!c) add("graph/dangling-ref", "L2", "error", `node ${id}.slot.container 不存在`, id);
      else if (c.preset !== "table" && c.preset !== "fragment") add("graph/preset-carrier", "L2", "error", `node ${id}.slot 指向的容器不是 table/fragment`, id);
      else if (c.table) {
        const row = slot["row"] as number | undefined;
        const col = slot["col"] as number | undefined;
        if (!Number.isInteger(row) || !Number.isInteger(col) || (row as number) < 1 || (row as number) > c.table.rowSizes.length || (col as number) < 1 || (col as number) > c.table.colSizes.length) {
          add("graph/table-cell", "L2", "error", `node ${id}.slot 坐标越界（1-based）`, id);
        }
      }
    }
    const attach = obj(o["attach"]);
    if (attach) {
      const k = attach["kind"] as string;
      const target = attach["id"] as string;
      const map = k === "node" ? nodeById : k === "container" ? containerById : k === "edge" ? edgeById : undefined;
      if (!map || !map.has(target)) add("graph/dangling-ref", "L2", "error", `node ${id}.attach 引用不存在：${target}`, id);
      if (k === "edge" && isNum(attach["u"]) && (attach["u"] < 0 || attach["u"] > 1 || !quantized(attach["u"]))) {
        add("graph/segref-u", "L2", "error", `node ${id}.attach.u 必须 0≤u≤1 且 1e-6 量化`, id);
      }
    }
    const content = obj(o["content"]);
    if (content) {
      if (!isStr(content["embed"]) || !embedIds.has(content["embed"])) add("graph/dangling-ref", "L2", "error", `node ${id}.content.embed 不存在：${String(content["embed"])}`, id);
    }
  }

  // ---------- containers：成员 / 父级 / 环 / 多归属 / tree.root ----------
  const exclusiveOwners = new Map<string, string[]>();
  for (const c of body.containers) {
    const id = c.id;
    const seen = new Set<string>();
    for (const m of c.members ?? []) {
      if (seen.has(m)) add("graph/member-invalid", "L2", "error", `container ${id}.members 重复：${m}`, id);
      seen.add(m);
      if (!nodeById.has(m) && !containerById.has(m)) add("graph/member-invalid", "L2", "error", `container ${id}.members 引用不存在：${m}`, id);
      if (m === id) add("graph/member-invalid", "L2", "error", `container ${id} 不能包含自身`, id);
      if ((c.membership ?? "exclusive") === "exclusive") {
        const owners = exclusiveOwners.get(m) ?? [];
        owners.push(id);
        exclusiveOwners.set(m, owners);
      }
    }
    if (c.parent) {
      const parent = containerById.get(c.parent);
      if (!parent) add("graph/dangling-ref", "L2", "error", `container ${id}.parent 不存在：${c.parent}`, id);
      else if (!(parent.members ?? []).includes(id)) add("graph/member-invalid", "L2", "error", `container ${id}.parent 未在父 members 中列出`, id);
      const chain = new Set<string>([id]);
      let cur: string | undefined = c.parent;
      let depth = 1;
      while (cur) {
        if (chain.has(cur)) { add("graph/container-cycle", "L2", "error", `container ${id} 嵌套环`, id); break; }
        chain.add(cur);
        depth += 1;
        if (depth > 5) { add("graph/container-cycle", "L2", "error", `container ${id} 嵌套深度 > 5`, id); break; }
        cur = containerById.get(cur)?.parent;
      }
    }
    if (c.tree && !nodeById.has(c.tree.root)) add("graph/mindmap-root", "L2", "error", `container ${id}.tree.root 不存在：${c.tree.root}`, id);
  }
  for (const [memberId, owners] of exclusiveOwners) {
    if (owners.length > 1) add("graph/member-multi", "L2", "error", `成员 ${memberId} 被多个 exclusive 容器声明：${owners.join(", ")}`, memberId);
  }

  // ---------- seg_ref 成环（宿主绑定图，无深度上限） ----------
  const visiting = new Set<string>();
  const done = new Set<string>();
  const dfs = (cur: string): boolean => {
    if (visiting.has(cur)) return true;
    if (done.has(cur)) return false;
    visiting.add(cur);
    for (const next of hostOf.get(cur) ?? []) if (dfs(next)) return true;
    visiting.delete(cur);
    done.add(cur);
    return false;
  };
  for (const id of hostOf.keys()) if (dfs(id)) add("graph/segref-cycle", "L2", "error", `seg_ref 成环：${id}`, id);

  // ---------- labels 引用 + u 容差 ----------
  for (const l of body.labels) {
    if (!l.attach) continue;
    const a: LabelAttach = l.attach;
    const map = a.kind === "node" ? nodeById : a.kind === "edge" ? edgeById : containerById;
    if (!map.has(a.id)) add("label/attach", "L2", "error", `label ${l.id}.attach 引用不存在：${a.id}`, l.id);
    if (a.kind === "edge" && a.u !== undefined && (a.u < 0 || a.u > 1 || !quantized(a.u))) add("label/attach", "L2", "error", `label ${l.id}.attach.u 非法`, l.id);
  }

  // ---------- 视图 selector / geometryOverrides 引用 ----------
  for (const view of isArr(root["views"]) ? (root["views"] as Obj[]) : []) {
    const v = obj(view);
    if (!v) continue;
    for (const selKey of ["include", "exclude"] as const) {
      const sel = obj(v[selKey]);
      if (!sel) continue;
      const checks: [string, ReadonlyMap<string, unknown>][] = [
        ["nodeIds", nodeById], ["edgeIds", edgeById], ["containerIds", containerById], ["labelIds", labelById],
      ];
      for (const [key, map] of checks) {
        for (const ref of isArr(sel[key]) ? (sel[key] as string[]) : []) {
          if (ref.includes("*")) continue; // 选择器模式（如 n.*）不是字面 id
          if (!map.has(ref)) add("graph/dangling-ref", "L2", "error", `view ${String(v["id"])}.${selKey}.${key} 引用不存在：${ref}`);
        }
      }
    }
    const overrides = obj(v["geometryOverrides"]);
    for (const group of ["nodes", "containers"] as const) {
      const map = obj(overrides?.[group]);
      if (!map) continue;
      const checkMap = group === "nodes" ? nodeById : containerById;
      for (const [ref, pos] of Object.entries(map)) {
        if (!checkMap.has(ref)) add("graph/dangling-ref", "L2", "error", `view geometryOverrides 引用不存在：${ref}`);
        if (!isNum(obj(pos)?.["x"]) || !isNum(obj(pos)?.["y"])) add("graph/invalid-type", "L2", "error", `view geometryOverrides.${group}.${ref} 需要 x/y`);
      }
    }
  }

  // ---------- annotation target 引用 ----------
  for (const an of isArr(root["annotations"]) ? (root["annotations"] as Obj[]) : []) {
    const a = obj(an);
    const target = obj(a?.["target"]);
    if (!target) continue;
    const k = target["kind"] as string;
    const id = target["id"] as string | undefined;
    if (k === "region") continue;
    const map = k === "node" ? nodeById : k === "edge" ? edgeById : k === "container" ? containerById : k === "label" ? labelById : undefined;
    if (map && isStr(id) && !map.has(id)) add("annotation/target", "L2", "error", `annotation ${String(a?.["id"])} 目标不存在：${id}`, String(a?.["id"]));
  }

  return ctx.findings;
}
