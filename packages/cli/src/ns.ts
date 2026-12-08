/**
 * `covenant ns` 命令（list / describe）——评审 E3：命名空间可 inspect。
 *
 * 复用 loader：manifest（use.element/graph）、namespace-files（conventions 发现）、
 * @covenant/profile 的 parseNamespace/mergeNamespaces（六段声明与合并语义）。只读，不写文件。
 *
 * 退出码（沿 exit-codes 惯例）：0 成功；1 声明/引用不合法（ns/*，与 check 的 error 一致）；
 * 3 输入/工具失败（未知子命令、未知 name@major、major 不匹配、找不到项目根）；
 * 2 保留给「仅 warning 且 --strict」，不在此使用。
 */
import type { Finding } from "@covenant/core";
import { mergeNamespaces } from "@covenant/profile";
import type {
  NamespaceDef,
  NamespaceDiagramRelation,
  NamespaceElementDecl,
  NamespaceProjection,
  NamespaceRelationDecl,
} from "@covenant/profile";
import { EXIT } from "./exit-codes";
import { renderFinding } from "./load";
import { readManifest } from "./manifest";
import { discoverDeclarations, findProjectRoot, refName } from "./namespace-files";
import { usage } from "./usage";

const REF_RE = /^[a-z][a-z0-9-]*@[0-9]+$/;

type Domain = "element" | "graph";

interface ListEntry {
  ref: string;
  domain: Domain;
  file: string | null;
  status: "OK" | "ns/use-missing" | "ns/use-version" | "ns/invalid";
}

export interface NsListReport {
  ok: boolean;
  /** 项目是否声明了 use（无则 enabled=false，exit 0） */
  enabled: boolean;
  use: Record<Domain, ListEntry[]>;
  findings: Finding[];
}

export interface NsDeclaration {
  namespace: string;
  version?: string;
  extends?: string;
  title?: string;
  elements: NamespaceElementDecl[];
  relations: NamespaceRelationDecl[];
  requiredProps: Record<string, string[]>;
  propEnums: Record<string, Record<string, string[]>>;
  contact: Record<string, string>;
  projection: NamespaceProjection | null;
  diagramRelations: NamespaceDiagramRelation[];
}

export interface NsDescribeReport {
  ok: boolean;
  namespace?: string;
  file?: string;
  domain?: Domain;
  declaration?: NsDeclaration;
  findings: Finding[];
  error?: { code: string; message: string; hint?: string };
}

const fileName = (p: string): string => p.split(/[\\/]/).pop() ?? p;

function fileOf(files: string[], ref: string, domain: Domain): string | null {
  const expected = `${refName(ref)}.${domain === "element" ? "namespace" : "graph"}.yaml`;
  return files.find((f) => fileName(f) === expected) ?? null;
}

function entryOf(
  ref: string,
  domain: Domain,
  decls: Map<string, { file: string; def: NamespaceDef }>,
  files: string[],
): ListEntry {
  const hit = decls.get(ref);
  if (hit) return { ref, domain, file: hit.file, status: "OK" };
  const sameName = [...decls.values()].find((d) => refName(d.def.namespace) === refName(ref));
  if (sameName) return { ref, domain, file: sameName.file, status: "ns/use-version" };
  const invalid = fileOf(files, ref, domain);
  if (invalid) return { ref, domain, file: invalid, status: "ns/invalid" };
  return { ref, domain, file: null, status: "ns/use-missing" };
}

/** `covenant ns list`：列 use.element/graph 的 name@major + 声明文件 + 合法性。 */
export function listNamespaces(root: string | undefined): NsListReport {
  const empty: NsListReport = { ok: true, enabled: false, use: { element: [], graph: [] }, findings: [] };
  if (!root) return empty;
  const { config, findings } = readManifest(root);
  if (!config) return { ...empty, findings };
  const discovered = discoverDeclarations(root, findings);
  const use = {
    element: config.useElement.map((ref) => entryOf(ref, "element", discovered.elementDecls, discovered.files)),
    graph: config.useGraph.map((ref) => entryOf(ref, "graph", discovered.graphDecls, discovered.files)),
  };
  const entries = [...use.element, ...use.graph];
  const ok = entries.every((e) => e.status === "OK") && !findings.some((f) => f.severity === "error");
  return { ok, enabled: true, use, findings };
}

/** `covenant ns describe <name@major>`：解析单条声明并汇总六段（含 merge 规范化）。 */
export function describeNamespace(root: string | undefined, ref: string): NsDescribeReport {
  const findings: Finding[] = [];
  if (!REF_RE.test(ref)) {
    return {
      ok: false,
      findings,
      error: { code: "ns/bad-ref", message: `namespace 必须是 name@major（当前 ${JSON.stringify(ref)}）`, hint: "形如 order-team@1" },
    };
  }
  if (!root) {
    return {
      ok: false,
      findings,
      error: { code: "ns/no-project", message: "未找到项目根（缺少 covenant.yaml）", hint: "在项目根运行，或先创建 covenant.yaml" },
    };
  }
  const discovered = discoverDeclarations(root, findings);
  const domain: Domain | undefined = discovered.elementDecls.has(ref)
    ? "element"
    : discovered.graphDecls.has(ref)
      ? "graph"
      : undefined;
  if (!domain) {
    const sameName = [...discovered.elementDecls.values(), ...discovered.graphDecls.values()].find(
      (d) => refName(d.def.namespace) === refName(ref),
    );
    if (sameName) {
      return {
        ok: false,
        findings,
        error: {
          code: "ns/use-version",
          message: `请求 ${ref}，但项目只声明了 ${sameName.def.namespace}（major 必须相等）`,
          hint: `covenant ns describe ${sameName.def.namespace}`,
        },
      };
    }
    const invalid =
      fileOf(discovered.files, ref, "element") ?? fileOf(discovered.files, ref, "graph");
    if (invalid) {
      const related = findings.filter((f) => {
        const p = f.path ?? "";
        return p === invalid || p.startsWith(`${invalid}:`);
      });
      return {
        ok: false,
        file: invalid,
        findings: related.length > 0 ? related : findings,
        error: { code: "ns/invalid", message: `声明文件不合法：${invalid}` },
      };
    }
    return {
      ok: false,
      findings,
      error: {
        code: "ns/not-found",
        message: `未找到命名空间声明 ${ref}`,
        hint: `在 conventions/ 下新增 ${refName(ref)}.namespace.yaml 或 ${refName(ref)}.graph.yaml`,
      },
    };
  }
  const decl = (domain === "element" ? discovered.elementDecls : discovered.graphDecls).get(ref)!.def;
  const merged = mergeNamespaces([decl]);
  findings.push(...merged.findings);
  const namespace = merged.namespace;
  const declaration: NsDeclaration = {
    namespace: decl.namespace,
    ...(decl.version ? { version: decl.version } : {}),
    ...(decl.extends ? { extends: decl.extends } : {}),
    ...(decl.title ? { title: decl.title } : {}),
    elements: decl.elements,
    relations: decl.relations,
    requiredProps: decl.requiredProps,
    propEnums: decl.propEnums,
    contact: namespace?.contact ?? decl.contact ?? {},
    projection: namespace?.projection ?? decl.projection ?? null,
    diagramRelations: namespace?.diagramRelations ?? decl.diagramRelations ?? [],
  };
  const entry = (domain === "element" ? discovered.elementDecls : discovered.graphDecls).get(ref)!;
  return { ok: true, namespace: decl.namespace, file: entry.file, domain, declaration, findings };
}

function printList(report: NsListReport, json: boolean): number {
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return report.ok ? EXIT.OK : EXIT.ERROR;
  }
  console.log("covenant ns list");
  if (!report.enabled) {
    console.log("项目未启用 namespace（covenant.yaml 无 use.element/graph）");
    return EXIT.OK;
  }
  const entries = [...report.use.element, ...report.use.graph];
  if (entries.length === 0) console.log("  （use 未引用任何 namespace）");
  for (const e of entries) {
    console.log(`  ${e.domain.padEnd(7)} ${e.ref.padEnd(24)} ${e.status.padEnd(15)} ${e.file ?? "-"}`);
  }
  for (const f of report.findings) console.log(`  ${renderFinding(f).trimStart()}`);
  return report.ok ? EXIT.OK : EXIT.ERROR;
}

function printDescribe(report: NsDescribeReport, json: boolean): number {
  const failedCode = report.error?.code === "ns/invalid" ? EXIT.ERROR : EXIT.TOOL_FAILURE;
  if (json) {
    console.log(JSON.stringify(report, null, 2));
    return report.ok ? EXIT.OK : failedCode;
  }
  if (!report.ok) {
    for (const f of report.findings) console.error(renderFinding(f));
    console.error(`${report.error!.code}: ${report.error!.message}`);
    if (report.error!.hint) console.error(`  fix: ${report.error!.hint}`);
    return failedCode;
  }
  const d = report.declaration!;
  console.log(`covenant ns describe ${report.namespace}  (file: ${report.file}, domain: ${report.domain})`);
  if (d.version) console.log(`version: ${d.version}`);
  if (d.extends) console.log(`extends: ${d.extends}`);
  if (d.title) console.log(`title: ${d.title}`);
  console.log(`[1] elements (${d.elements.length})`);
  if (d.elements.length === 0) console.log("  （无）");
  for (const el of d.elements) console.log(`  - ${el.kind}${el.shape ? `  shape=${el.shape}` : ""}`);
  console.log(`[2] relations (${d.relations.length})`);
  if (d.relations.length === 0) console.log("  （无）");
  for (const r of d.relations) {
    const bits: string[] = [];
    if (r.line) bits.push(`line=${r.line}`);
    if (r.arrow) bits.push(`arrow=${r.arrow}`);
    if (r.roles?.length) bits.push(`roles=[${r.roles.join(", ")}]`);
    if (r.from?.length) bits.push(`from=[${r.from.join(", ")}]`);
    if (r.to?.length) bits.push(`to=[${r.to.join(", ")}]`);
    console.log(`  - ${r.kind}${bits.length > 0 ? `  ${bits.join(" ")}` : ""}`);
  }
  console.log("[3] requiredProps / propEnums");
  const reqEntries = Object.entries(d.requiredProps);
  const enumEntries = Object.entries(d.propEnums);
  if (reqEntries.length === 0 && enumEntries.length === 0) console.log("  （无）");
  for (const [kind, props] of reqEntries) console.log(`  requiredProps.${kind}: [${props.join(", ")}]`);
  for (const [kind, enums] of enumEntries) {
    for (const [prop, allowed] of Object.entries(enums)) console.log(`  propEnums.${kind}.${prop}: [${allowed.join(", ")}]`);
  }
  console.log("[4] contact");
  const contactEntries = Object.entries(d.contact);
  if (contactEntries.length === 0) console.log("  （无）");
  for (const [key, text] of contactEntries) console.log(`  ${key}: ${text}`);
  console.log("[5] projection");
  if (!d.projection) console.log("  （无）");
  else {
    console.log(`  intent: [${d.projection.intent.join(", ")}]`);
    console.log(`  impl: [${d.projection.impl.join(", ")}]`);
    const level = Object.entries(d.projection.level ?? {});
    console.log(`  level: ${level.length > 0 ? level.map(([k, v]) => `${k}=${v}`).join(", ") : "（无）"}`);
  }
  console.log(`[6] diagramRelations (${d.diagramRelations.length})`);
  if (d.diagramRelations.length === 0) console.log("  （无）");
  for (const dr of d.diagramRelations) {
    const bits = [dr.symmetric ? "symmetric" : "", dr.description ?? ""].filter(Boolean).join("  ");
    console.log(`  - ${dr.kind}${bits ? `  ${bits}` : ""}`);
  }
  return EXIT.OK;
}

/**
 * `covenant ns <list|describe>` 入口。
 * @param root 项目根（默认从 cwd 向上找 covenant.yaml；可注入以便测试/嵌入）
 */
export function cmdNs(args: string[], json = false, root?: string): number {
  const [sub, ref] = args;
  if (!sub) {
    console.error("ns 需要子命令：list | describe <name@major>\n");
    console.error(usage());
    return EXIT.TOOL_FAILURE;
  }
  const projectRoot = root ?? findProjectRoot(process.cwd());
  if (sub === "list") return printList(listNamespaces(projectRoot), json);
  if (sub === "describe") {
    if (!ref) {
      console.error("describe 需要 <name@major>\n");
      console.error(usage());
      return EXIT.TOOL_FAILURE;
    }
    return printDescribe(describeNamespace(projectRoot, ref), json);
  }
  console.error(`未知 ns 子命令: ${sub}\n`);
  console.error(usage());
  return EXIT.TOOL_FAILURE;
}
