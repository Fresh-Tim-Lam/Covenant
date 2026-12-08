/**
 * covenant bridge chorus <dir> --out <file> —— CDV 0.5.0：把 open 批注桥接为 Chorus 任务候选。
 *
 * 输出 JSONL，schema = chorus/annotation-task/v1；字段按 Chorus `chorus/task-record/v1` 适配
 * （见 docs/design/cdv-v0.5.0-plan.md §2）：
 *   - ownerId（不是 ownerAgentId）；来源 annotation 的 x-owner_agent_id 或 links 中 agent:<id>；空 → routing=UNROUTED_ATTENTION
 *   - acceptance 为字符串（多条以换行连接），另给出 acceptance_items 原数组
 *   - writeScopes 输出空数组（Chorus 创建任务时补）；不输出任务 id（Chorus 自生成）
 *
 * namespace 身份（评审 E2：见 docs/design/namespace-model-v0.md；身份/全限定名见
 * docs/audits/declaration/namespace-identity.md §4）：
 *   - 项目启用 namespace 时（covenant.yaml `use.element` 命中 conventions/*.namespace.yaml 声明），
 *     记录带可选 `x-namespace`（文档 `profile:`，即 v0 元素命名空间引用 name@major），acceptance
 *     增加目标元素/关系类型名：`name@major::kind` 全限定；namespace 无法确定时保持裸 kind。
 *   - 项目未启用 namespace 时，记录与历史完全一致（无 x-namespace、acceptance 不变）——
 *     旧消费方与 `chorus/task-record/v1` 不受影响（新增字段为可选 x- 扩展）。
 */
import { existsSync, mkdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import type { AnnotationDef, CovenantDoc } from "@covenant/core";
import { collectFiles, loadDoc } from "./load";
import { EXIT } from "./exit-codes";
import { MANIFEST_FILE } from "./manifest";
import { declaredElementNamespaces } from "./namespace-files";

const SCHEMA = "chorus/annotation-task/v1";

interface BridgeRecord {
  schema: string;
  annotation_id: string;
  target: { kind: string; id?: string };
  title: string;
  body: string;
  ai_hint: string;
  ownerId?: string;
  routing: "ROUTED" | "UNROUTED_ATTENTION";
  acceptance: string;
  acceptance_items: string[];
  writeScopes: string[];
  /** E2：目标类型的命名空间身份（`name@major`）；项目未启用 namespace 时省略（可选 x- 扩展） */
  "x-namespace"?: string;
}

/** 记录的 namespace 上下文（E2）：命名空间身份 + acceptance 类型名。 */
interface RecordContext {
  /** 文档 profile 命中项目已声明 namespace 时的身份（name@major） */
  namespace?: string;
  /** acceptance 类型名：全限定 `ns::kind` 或裸 kind；项目未启用 namespace 时不加（保持现状） */
  typeLabel?: string;
}

/** 从 bridge 目标向上找项目根（以 covenant.yaml 为锚点）；找不到返回 undefined。 */
function findProjectRoot(target: string): string | undefined {
  let dir = resolve(target);
  try {
    if (statSync(dir).isFile()) dir = dirname(dir);
  } catch {
    return undefined;
  }
  for (;;) {
    if (existsSync(join(dir, MANIFEST_FILE))) return dir;
    const parent = dirname(dir);
    if (parent === dir) return undefined;
    dir = parent;
  }
}

/** 文档 `profile:` 命中项目已声明 element namespace 时的命名空间身份（v0: name@major）。 */
function namespaceOf(doc: CovenantDoc, declared: ReadonlySet<string>): string | undefined {
  const profile = doc.profile;
  return typeof profile === "string" && declared.has(profile) ? profile : undefined;
}

/** 注解目标元素/关系的 kind；region/frame/view/document 或目标不存在时缺省。 */
function targetKind(doc: CovenantDoc, a: AnnotationDef): string | undefined {
  const target = a.target;
  if (target.kind === "element") {
    const id = target.id;
    return (doc.elements ?? []).find((e) => e.id === id)?.kind;
  }
  if (target.kind === "relation") {
    const id = target.id;
    return (doc.relations ?? []).find((r) => r.id === id)?.kind;
  }
  return undefined;
}

function ownerOf(a: AnnotationDef): string | undefined {
  const raw = (a as unknown as Record<string, unknown>)["x-owner_agent_id"];
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  for (const l of a.links ?? []) {
    if (typeof l.ref === "string" && l.ref.startsWith("agent:")) return l.ref.slice("agent:".length);
  }
  return undefined;
}

function acceptanceItems(a: AnnotationDef, typeLabel?: string): string[] {
  const items: string[] = [a.title];
  if (a.body) {
    for (const line of a.body.split(/\r?\n+/)) {
      const t = line.trim();
      if (t && !items.includes(t)) items.push(t);
    }
  }
  if (typeLabel) {
    const item = `目标类型：${typeLabel}`;
    if (!items.includes(item)) items.push(item);
  }
  return items;
}

function toRecord(a: AnnotationDef, context: RecordContext): BridgeRecord {
  const ownerId = ownerOf(a);
  const items = acceptanceItems(a, context.typeLabel);
  const target =
    a.target.kind === "region"
      ? { kind: "region", id: a.target.view }
      : { kind: a.target.kind, id: "id" in a.target ? a.target.id : undefined };
  const rec: BridgeRecord = {
    schema: SCHEMA,
    annotation_id: a.id,
    target,
    title: a.title,
    body: a.body ?? "",
    ai_hint: a.ai_hint ?? "",
    routing: ownerId ? "ROUTED" : "UNROUTED_ATTENTION",
    acceptance: items.join("\n"),
    acceptance_items: items,
    writeScopes: [],
  };
  if (ownerId) rec.ownerId = ownerId;
  if (context.namespace) rec["x-namespace"] = context.namespace;
  return rec;
}

export function cmdBridge(args: string[], out?: string, json?: boolean): number {
  const [sub, target] = args;
  if (sub !== "chorus" || !target) {
    console.error("用法: covenant bridge chorus <dir> --out <file>");
    return EXIT.TOOL_FAILURE;
  }
  let files: string[];
  try {
    files = [...new Set(collectFiles(target))].sort();
  } catch (e) {
    console.error(`无法读取目标: ${(e as Error).message}`);
    return EXIT.TOOL_FAILURE;
  }
  if (files.length === 0) {
    console.error("bridge: 扫描到 0 个 .cvn.yaml 文件");
    return EXIT.GATE_FAILURE;
  }

  const docs: CovenantDoc[] = [];
  for (const file of files) {
    try {
      const { doc } = loadDoc(file);
      if (doc) docs.push(doc);
    } catch (e) {
      console.error(`读取失败 ${file}: ${(e as Error).message}`);
      return EXIT.TOOL_FAILURE;
    }
  }

  // E2：项目命名空间身份（读 project root 的 covenant.yaml + conventions/ 声明）；未启用时为空
  const projectRoot = findProjectRoot(target);
  const declared = projectRoot ? declaredElementNamespaces(projectRoot) : new Set<string>();
  const namespaceEnabled = declared.size > 0;

  const records: BridgeRecord[] = [];
  for (const doc of docs) {
    const namespace = namespaceOf(doc, declared);
    for (const a of doc.annotations ?? []) {
      if (a.status !== "open") continue;
      const kind = targetKind(doc, a);
      const typeLabel = namespaceEnabled
        ? namespace && kind
          ? `${namespace}::${kind}`
          : kind
        : undefined;
      records.push(toRecord(a, { namespace, typeLabel }));
    }
  }
  records.sort((x, y) => (x.annotation_id < y.annotation_id ? -1 : x.annotation_id > y.annotation_id ? 1 : 0));
  const lines = records.map((r) => JSON.stringify(r)).join("\n") + (records.length ? "\n" : "");

  const outPath = resolve(out ?? `dist/${(docs[0]?.id ?? "anonymous").replace(/\//g, "-")}-chorus-tasks.jsonl`);
  mkdirSync(dirname(outPath), { recursive: true });
  writeFileSync(outPath, lines, "utf8");

  const unrouted = records.filter((r) => r.routing === "UNROUTED_ATTENTION").length;
  if (json) {
    console.log(JSON.stringify({ schema: SCHEMA, out: relative(process.cwd(), outPath), total: records.length, unrouted }, null, 2));
  } else {
    console.log(
      `bridged ${records.length} annotation(s) → ${relative(process.cwd(), outPath)}  (unrouted: ${unrouted})`,
    );
  }
  return EXIT.OK;
}
