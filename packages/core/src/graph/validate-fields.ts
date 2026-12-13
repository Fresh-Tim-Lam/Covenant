/**
 * graph v0.2 fast 校验 L1 上半：根结构 + nodes + edges（字段/类型/必填/枚举/pattern）。
 */
import type { ContainerDef, EdgeDef, GraphDoc, LabelDef, NodeDef } from "./model";
import {
  ARROWS,
  FIELDS,
  ID_RE,
  IMPL_STATUSES,
  NODE_PRESETS,
  REPRESENTATIONS,
  isArr,
  isNum,
  isPos,
  isStr,
  obj,
  quantized,
  type Ctx,
  type GraphBody,
  type Obj,
} from "./validate-common";

const ROOT_FIELDS = new Set([
  "covenant", "id", "profile", "notation", "meta", "graph", "canvas", "views", "annotations", "links", "constraints", "imports",
]);
const BODY_FIELDS = new Set(["nodes", "edges", "containers", "labels"]);

export function checkRootAndFields(doc: GraphDoc, ctx: Ctx): GraphBody {
  const add = ctx.add;
  const root = doc as unknown as Obj;

  // ---------- 根结构 ----------
  if (root["covenant"] !== "0.2") add("graph/version", "L1", "error", 'covenant 必须是 "0.2"');
  if (!isStr(root["id"]) || root["id"].trim() === "") add("graph/missing-field", "L1", "error", "缺少 id");
  if (!isStr(root["profile"]) || root["profile"].trim() === "") add("graph/missing-field", "L1", "error", "缺少 profile");
  const meta = obj(root["meta"]);
  if (!meta) add("graph/missing-field", "L1", "error", "缺少 meta");
  else {
    if (!isStr(meta["title"])) add("graph/missing-field", "L1", "error", "缺少 meta.title");
    if (!isStr(meta["purpose"])) add("graph/missing-field", "L1", "error", "缺少 meta.purpose");
    if (!isArr(meta["non_goals"])) add("graph/missing-field", "L1", "error", "缺少 meta.non_goals");
    const rev = meta["rev"];
    if (rev !== undefined && (!Number.isInteger(rev) || (rev as number) < 0)) add("graph/invalid-type", "L1", "error", "meta.rev 必须是非负整数");
  }
  for (const key of Object.keys(root)) {
    if (!key.startsWith("x-") && !ROOT_FIELDS.has(key)) add("graph/unknown-field", "L1", "error", `未知根字段 "${key}"`);
  }
  const graph = obj(root["graph"]);
  const body: GraphBody = { nodes: [], edges: [], containers: [], labels: [] };
  if (!graph) {
    add("graph/missing-field", "L1", "error", "缺少 graph 段");
    return body;
  }
  for (const key of Object.keys(graph)) {
    if (!key.startsWith("x-") && !BODY_FIELDS.has(key)) add("graph/unknown-field", "L1", "error", `graph 段未知字段 "${key}"`);
  }
  body.nodes = isArr(graph["nodes"]) ? (graph["nodes"] as NodeDef[]) : [];
  body.edges = isArr(graph["edges"]) ? (graph["edges"] as EdgeDef[]) : [];
  body.containers = isArr(graph["containers"]) ? (graph["containers"] as ContainerDef[]) : [];
  body.labels = isArr(graph["labels"]) ? (graph["labels"] as LabelDef[]) : [];
  if (!isArr(graph["nodes"])) add("graph/missing-field", "L1", "error", "graph.nodes 必须是数组");
  if (!isArr(graph["edges"])) add("graph/missing-field", "L1", "error", "graph.edges 必须是数组");
  if (graph["containers"] !== undefined && !isArr(graph["containers"])) add("graph/invalid-type", "L1", "error", "graph.containers 必须是数组");
  if (graph["labels"] !== undefined && !isArr(graph["labels"])) add("graph/invalid-type", "L1", "error", "graph.labels 必须是数组");

  // ---------- nodes ----------
  for (const n of body.nodes) {
    const o = obj(n);
    if (!o) { add("graph/invalid-type", "L1", "error", "node 必须是对象"); continue; }
    const id = o["id"] as string | undefined;
    if (!isStr(o["id"]) || !ID_RE.test(o["id"]) || !o["id"].startsWith("n.")) {
      add("graph/pattern", "L1", "error", `node id 必须是 n.<slug>（当前 ${JSON.stringify(o["id"])}）`);
    } else if (!isStr(o["kind"]) || o["kind"].trim() === "") {
      add("graph/missing-field", "L1", "error", `node ${o["id"]} 缺少 kind`, o["id"]);
    }
    const at = obj(o["at"]);
    if (!at) add("graph/missing-field", "L1", "error", `node ${String(id)} 缺少 at`, id);
    else if (!isNum(at["x"]) || !isNum(at["y"]) || !isPos(at["w"]) || !isPos(at["h"])) {
      add("graph/invalid-type", "L1", "error", `node ${String(id)}.at 需要 x/y 数值且 w/h ≥ 1`, id);
    }
    if (o["preset"] !== undefined && !NODE_PRESETS.has(o["preset"] as string)) add("graph/enum", "L1", "error", `node ${String(id)}.preset 非法`, id);
    const sem = obj(o["semantic"]);
    if (!sem || !isStr(sem["name"]) || sem["name"].trim() === "") add("graph/missing-field", "L1", "error", `node ${String(id)} 缺少 semantic.name`, id);
    else if (sem["impl_status"] !== undefined && !IMPL_STATUSES.has(sem["impl_status"] as string)) add("graph/enum", "L1", "error", `node ${String(id)}.semantic.impl_status 非法`, id);
    for (const key of Object.keys(o)) {
      if (!key.startsWith("x-") && !FIELDS.node.has(key as never)) add("graph/unknown-field", "L1", "error", `node 未知字段 "${key}"`, id);
    }
  }

  // ---------- edges ----------
  for (const e of body.edges) {
    const o = obj(e);
    if (!o) { add("graph/invalid-type", "L1", "error", "edge 必须是对象"); continue; }
    const id = o["id"] as string | undefined;
    if (!isStr(o["id"]) || !ID_RE.test(o["id"]) || !o["id"].startsWith("ed.")) {
      add("graph/pattern", "L1", "error", `edge id 必须是 ed.<slug>（当前 ${JSON.stringify(o["id"])}）`);
    } else if (!isStr(o["kind"]) || o["kind"].trim() === "") {
      add("graph/missing-field", "L1", "error", `edge ${o["id"]} 缺少 kind`, o["id"]);
    }
    if (o["from"] === undefined) add("graph/missing-field", "L1", "error", `edge ${String(id)} 缺少 from`, id);
    if (o["to"] === undefined) add("graph/missing-field", "L1", "error", `edge ${String(id)} 缺少 to`, id);
    const sem = obj(o["semantic"]);
    if (!sem || !isStr(sem["summary"]) || sem["summary"].trim() === "") add("graph/missing-field", "L1", "error", `edge ${String(id)} 缺少 semantic.summary`, id);
    else if (sem["representation"] !== undefined && !REPRESENTATIONS.has(sem["representation"] as string)) add("graph/enum", "L1", "error", `edge ${String(id)}.semantic.representation 非法`, id);
    const arrow = obj(o["arrow"]);
    for (const side of ["start", "end"] as const) {
      const a = arrow?.[side];
      if (a !== undefined && !ARROWS.has(a as string)) add("graph/enum", "L1", "error", `edge ${String(id)}.arrow.${side} 非法`, id);
    }
    if (o["segmentTexts"] !== undefined) {
      const segs = isArr(o["segmentTexts"]) ? (o["segmentTexts"] as Obj[]) : [];
      let last = -1;
      for (const s of segs) {
        const so = obj(s);
        const u = so?.["u"];
        if (!so || !isNum(u) || u < 0 || u >= 1 || !quantized(u) || !isStr(so["text"])) {
          add("graph/segref-u", "L1", "error", `edge ${String(id)}.segmentTexts 需要 0≤u<1（1e-6 量化）且 text 字符串`, id);
        } else {
          if (u <= last) add("graph/segref-u", "L1", "error", `edge ${String(id)}.segmentTexts u 必须升序唯一`, id);
          last = u;
        }
      }
    }
    for (const key of Object.keys(o)) {
      if (!key.startsWith("x-") && !FIELDS.edge.has(key as never)) add("graph/unknown-field", "L1", "error", `edge 未知字段 "${key}"`, id);
    }
  }

  return body;
}
