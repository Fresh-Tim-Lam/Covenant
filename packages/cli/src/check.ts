/**
 * `covenant check` 命令（从 index.ts 移出，并接入项目 namespace 文件校验，task-39）。
 *
 * 职责：扫描 .cvn.yaml → 校验（L0–L3）→ 汇总 findings/evidence → 输出与退出码。
 * namespace 校验只读复用 @covenant/profile loader；无 `use` 时不加载，输出与历史一致。
 */
import { relative } from "node:path";
import { COVENANT_VERSION } from "@covenant/core";
import type { CovenantDoc, Finding } from "@covenant/core";
import { computeAlignment } from "@covenant/validate/alignment";
import { collectFiles, loadDoc, renderFinding } from "./load";
import { EXIT } from "./exit-codes";
import { MANIFEST_FILE } from "./manifest";
import { checkProjectNamespaces } from "./namespaces";

const VERSION = COVENANT_VERSION;
const PATH_LINE_SUFFIX = /:\d+$/;

/** 把项目级 namespace findings 归入 report：声明文件逐个列出（含 OK 行），其余按 path 归组。 */
function appendNamespaceReport(
  report: { file: string; findings: Finding[] }[],
  namespaceCheck: ReturnType<typeof checkProjectNamespaces>,
): void {
  const grouped = new Map<string, Finding[]>();
  for (const f of namespaceCheck.findings) {
    const key = (f.path ?? MANIFEST_FILE).replace(PATH_LINE_SUFFIX, "");
    const bucket = grouped.get(key);
    if (bucket) bucket.push(f);
    else grouped.set(key, [f]);
  }
  for (const file of [...namespaceCheck.files].sort()) {
    report.push({ file, findings: grouped.get(file) ?? [] });
  }
  for (const [file, findings] of grouped) {
    if (!namespaceCheck.files.includes(file)) report.push({ file, findings });
  }
}

export function cmdCheck(args: string[], flags: { strict: boolean; json: boolean }): number {
  let files: string[];
  try {
    files = [...new Set(args.flatMap(collectFiles))].sort();
  } catch (e) {
    console.error(`无法读取目标: ${(e as Error).message}`);
    return EXIT.TOOL_FAILURE;
  }

  // A1 防假通过：扫描 0 个文件视为门禁配置异常
  if (files.length === 0) {
    console.error("gate/config: 扫描到 0 个 .cvn.yaml 文件（路径错误或门禁配置异常）");
    return EXIT.GATE_FAILURE;
  }

  let errors = 0;
  let warnings = 0;
  const report: { file: string; findings: Finding[] }[] = [];
  const docsForAlign: CovenantDoc[] = [];
  const docsWithFile: { file: string; doc: CovenantDoc }[] = [];
  // evidence 覆盖统计（impl_status/evidence 是可选字段，不校验路径存在性）
  const evidence = { elements: 0, elementTotal: 0, relations: 0, relationTotal: 0, docs: 0 };

  for (const file of files) {
    const display = relative(process.cwd(), file) || file;
    let loaded: { doc?: CovenantDoc; findings: Finding[] };
    try {
      loaded = loadDoc(file);
    } catch (e) {
      console.error(`读取失败 ${display}: ${(e as Error).message}`);
      return EXIT.TOOL_FAILURE;
    }
    const findings = loaded.findings;
    report.push({ file: display, findings });
    if (loaded.doc) {
      docsForAlign.push(loaded.doc);
      docsWithFile.push({ file: display, doc: loaded.doc });
      const els = loaded.doc.elements ?? [];
      const rels = loaded.doc.relations ?? [];
      const elWithEvidence = els.filter((el) => (el.evidence ?? []).length > 0).length;
      const relWithEvidence = rels.filter((rel) => (rel.evidence ?? []).length > 0).length;
      evidence.elements += elWithEvidence;
      evidence.elementTotal += els.length;
      evidence.relations += relWithEvidence;
      evidence.relationTotal += rels.length;
      if (elWithEvidence + relWithEvidence > 0) evidence.docs += 1;
    }
    for (const f of findings) {
      if (f.severity === "error") errors++;
      else if (f.severity === "warning") warnings++;
    }
  }

  // 项目 namespace 校验：仅当根 covenant.yaml 声明 use 时生效（无 use → 无 finding/无新增行）
  let namespaceCheck: ReturnType<typeof checkProjectNamespaces>;
  try {
    namespaceCheck = checkProjectNamespaces(process.cwd(), docsWithFile);
  } catch (e) {
    console.error(`namespace 校验失败: ${(e as Error).message}`);
    return EXIT.TOOL_FAILURE;
  }
  for (const f of namespaceCheck.findings) {
    if (f.severity === "error") errors++;
    else if (f.severity === "warning") warnings++;
  }
  appendNamespaceReport(report, namespaceCheck);

  if (flags.json) {
    console.log(
      JSON.stringify(
        {
          version: VERSION,
          scanned: files.length,
          errors,
          warnings,
          evidence,
          report,
          ...(flags.strict ? { alignment: computeAlignment(docsForAlign) } : {}),
        },
        null,
        2,
      ),
    );
  } else {
    console.log(`covenant check v${VERSION}`);
    console.log(`scanned: ${files.length} file${files.length === 1 ? "" : "s"}`);
    for (const { file, findings } of report) {
      if (findings.length === 0) {
        console.log(`  OK    ${file}`);
        continue;
      }
      console.log(`  ${file}`);
      for (const f of findings) console.log(renderFinding(f));
    }
    console.log(`result: ${errors} error${errors === 1 ? "" : "s"}, ${warnings} warning${warnings === 1 ? "" : "s"}`);
    console.log(
      `evidence: ${evidence.elements}/${evidence.elementTotal} elements, ${evidence.relations}/${evidence.relationTotal} relations (docs: ${evidence.docs})`,
    );
    if (flags.strict) {
      const al = computeAlignment(docsForAlign);
      const n = (s: string) => String(al.counts[s as keyof typeof al.counts] ?? 0);
      console.log(
        `alignment: aligned ${n("aligned")} / drifted ${n("drifted")} / planned ${n("planned")} / not_connected ${n("not_connected")} / unknown ${n("unknown")}`,
      );
    }
  }

  if (errors > 0) return EXIT.ERROR;
  if (warnings > 0 && flags.strict) return EXIT.WARNING_STRICT;
  return EXIT.OK;
}
