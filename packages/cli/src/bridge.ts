/**
 * covenant bridge chorus <dir> --out <file> —— CDV 0.5.0：把 open 批注桥接为 Chorus 任务候选。
 *
 * 输出 JSONL，schema = chorus/annotation-task/v1。
 * 字段已按 Chorus 正式 schema `chorus/task-record/v1` 适配（见 docs/design/cdv-v0.5.0-plan.md §2）：
 *   - ownerId（不是 ownerAgentId）；来源 annotation 的 x-owner_agent_id 或 links 中 agent:<id>；空 → routing=UNROUTED_ATTENTION
 *   - acceptance 为字符串（多条以换行连接），另给出 acceptance_items 原数组
 *   - writeScopes 输出空数组（Chorus 创建任务时补）
 *   - 不输出任务 id（Chorus 自生成）
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import type { AnnotationDef, CovenantDoc } from "@covenant/core";
import { collectFiles, loadDoc } from "./load";
import { EXIT } from "./exit-codes";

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
}

function ownerOf(a: AnnotationDef): string | undefined {
  const raw = (a as unknown as Record<string, unknown>)["x-owner_agent_id"];
  if (typeof raw === "string" && raw.trim()) return raw.trim();
  for (const l of a.links ?? []) {
    if (typeof l.ref === "string" && l.ref.startsWith("agent:")) return l.ref.slice("agent:".length);
  }
  return undefined;
}

function acceptanceItems(a: AnnotationDef): string[] {
  const items: string[] = [a.title];
  if (a.body) {
    for (const line of a.body.split(/\r?\n+/)) {
      const t = line.trim();
      if (t && !items.includes(t)) items.push(t);
    }
  }
  return items;
}

function toRecord(a: AnnotationDef): BridgeRecord {
  const ownerId = ownerOf(a);
  const items = acceptanceItems(a);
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

  const records: BridgeRecord[] = [];
  for (const doc of docs) {
    for (const a of doc.annotations ?? []) {
      if (a.status !== "open") continue;
      records.push(toRecord(a));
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
