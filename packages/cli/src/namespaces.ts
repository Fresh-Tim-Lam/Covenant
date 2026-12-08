/**
 * 项目级 namespace 文件校验（task-39，v0 最小）。
 *
 * 权威：docs/audits/declaration/namespace-identity.md（身份/路径/use 配置/解析顺序）。
 * 格式：schema/namespace.schema.json；loader：@covenant/profile（parseNamespace / mergeNamespaces / lookupKind）。
 *
 * 约定：
 * - 根 covenant.yaml 不存在或未声明 `use` → 返回空（不加载任何 namespace，行为=现状）；
 * - `conventions/*.namespace.yaml` = element NS，`conventions/*.graph.yaml` = graph NS，均按同一六段 schema 解析；
 * - 文件内 `namespace:` 为权威，路径仅约定（不一致给 ns/path-mismatch warning）；
 * - 声明文件不合法（loader 返回 error）→ 该文件不生效，不参与合并；
 * - 错误码统一 ns/*（level L3），由 `check` 负责输出与退出码。
 */
import { mergeNamespaces, lookupKind } from "@covenant/profile";
import type { MergedNamespace } from "@covenant/profile";
import type { CovenantDoc, Finding } from "@covenant/core";
import { MANIFEST_FILE, readManifest } from "./manifest";
import { discoverDeclarations, finding, refName, resolveUseRefs } from "./namespace-files";

const REF_RE = /^[a-z][a-z0-9-]*@[0-9]+$/;

/** `check` 消费的结果：声明文件清单 + 项目级 findings（path 均为相对项目根） */
export interface NamespaceCheckResult {
  files: string[];
  findings: Finding[];
}

/**
 * 校验项目 namespace 声明：发现 conventions/ 文件 → parseNamespace → use 引用/版本/别名 → merge。
 * @param root 项目根（通常 process.cwd()）
 * @param docs 已加载的契约文档（用于 profile 迁移提示）
 */
export function checkProjectNamespaces(
  root: string,
  docs: { file: string; doc: CovenantDoc }[] = [],
): NamespaceCheckResult {
  const { config, findings } = readManifest(root);
  const files: string[] = [];
  if (!config) return { files, findings };

  // 1) 发现并校验 conventions/ 下的声明文件（路径仅约定，文件内 namespace 为权威）
  const discovered = discoverDeclarations(root, findings);
  files.push(...discovered.files);
  const { elementDecls, graphDecls } = discovered;

  // 2) use 引用必须存在且 major 相等（element/graph 各自域）
  const usedElements = resolveUseRefs(config.useElement, "element", elementDecls, findings);
  resolveUseRefs(config.useGraph, "graph", graphDecls, findings);

  // 3) 项目内同一 name 只允许一个 major 生效（namespace-identity.md §5）
  const majorsByName = new Map<string, Set<string>>();
  for (const ref of [...config.useElement, ...config.useGraph]) {
    const name = refName(ref);
    const majors = majorsByName.get(name) ?? new Set<string>();
    majors.add(ref.slice(ref.indexOf("@") + 1));
    majorsByName.set(name, majors);
  }
  for (const [name, majors] of majorsByName) {
    if (majors.size > 1) {
      findings.push(
        finding(
          "ns/major-conflict",
          `项目内同一 name "${name}" 出现多个 major（${[...majors].join(", ")}）；v0 只允许一个 major 生效`,
          MANIFEST_FILE,
        ),
      );
    }
  }

  // 4) 合并词表：同名 kind/关系冲突、propEnums/contact/projection 冲突由 loader 报告
  const merged = usedElements.length > 0 ? mergeNamespaces(usedElements) : null;
  if (merged) {
    findings.push(...merged.findings.map((f) => ({ ...f, path: MANIFEST_FILE })));
    if (merged.namespace) checkAliases(config.alias, merged.namespace, findings);
  }

  // 5) 文档 profile 与 namespace 声明一致性（v0 最小：仅提示迁移，不改解析）
  for (const { file, doc } of docs) {
    const profile = doc.profile;
    if (typeof profile !== "string" || profile === "") continue;
    if (config.useElement.includes(profile)) continue;
    const declared = elementDecls.get(profile);
    if (declared) {
      findings.push(
        finding(
          "ns/profile-migrate",
          `文档 ${file} 的 profile "${profile}" 已由 ${declared.file} 声明，但未列入 covenant.yaml 的 use.element；建议加入 use.element（v0 仍以 profile: 引用）`,
          file,
          "warning",
        ),
      );
    }
  }

  return { files, findings };
}

/** alias 校验：目标必须可解析；遮蔽同名裸 kind 时给 warning（alias 优先，N4）。 */
function checkAliases(alias: Record<string, string>, merged: MergedNamespace, findings: Finding[]): void {
  for (const [key, target] of Object.entries(alias)) {
    const canonical = canonicalAliasTarget(merged, target, key, findings);
    if (!canonical) continue;
    const bare = lookupKind(merged, key);
    if (bare && !bare.candidates && bare.namespace) {
      const shadowed = `${bare.namespace}::${key}`;
      if (shadowed !== canonical) {
        findings.push(
          finding(
            "ns/alias-shadow",
            `alias "${key}" 遮蔽同名 kind ${shadowed}（裸名解析优先 alias）`,
            MANIFEST_FILE,
            "warning",
          ),
        );
      }
    }
  }
}

/** 归一化 alias 目标为全限定 `ns::kind`；无 `::` 时按裸名唯一解析；失败返回 undefined 并记 finding。 */
function canonicalAliasTarget(
  merged: MergedNamespace,
  target: string,
  key: string,
  findings: Finding[],
): string | undefined {
  if (target.includes("::")) {
    const parts = target.split("::");
    const nsPart = parts[0];
    const kind = parts[1];
    if (parts.length !== 2 || !nsPart || !kind) {
      findings.push(finding("ns/alias-shape", `alias "${key}" 的目标 ${target} 必须形如 ns::kind`, MANIFEST_FILE));
      return undefined;
    }
    let ns = nsPart;
    if (!REF_RE.test(nsPart)) {
      // 允许省略 major（namespace-identity.md §4 示例 `order-team::order`）
      const hits = merged.refs.filter((ref) => refName(ref) === nsPart);
      if (hits.length !== 1) {
        findings.push(
          finding("ns/alias-unknown", `alias "${key}" 目标 ${target} 的 namespace 无法唯一确定`, MANIFEST_FILE),
        );
        return undefined;
      }
      ns = hits[0]!;
    }
    const full = `${ns}::${kind}`;
    if (!lookupKind(merged, full)) {
      findings.push(finding("ns/alias-unknown", `alias "${key}" 目标 ${full} 不在已加载词表中`, MANIFEST_FILE));
      return undefined;
    }
    return full;
  }

  const hit = lookupKind(merged, target);
  if (!hit) {
    findings.push(finding("ns/alias-unknown", `alias "${key}" 目标 "${target}" 不在已加载词表中`, MANIFEST_FILE));
    return undefined;
  }
  if (hit.candidates) {
    findings.push(
      finding(
        "ns/alias-ambiguous",
        `alias "${key}" 的目标裸名 "${target}" 有歧义（${hit.candidates.join(", ")}），请写全限定名`,
        MANIFEST_FILE,
      ),
    );
    return undefined;
  }
  return hit.namespace ? `${hit.namespace}::${target}` : undefined;
}

/** render 侧 projection 规格（与 @covenant/render `SiteOptions.projections` 结构兼容；该类型未从 render barrel 导出）。 */
export interface ProjectionSpec {
  intent?: string[];
  impl?: string[];
  level?: Record<string, string>;
}

export interface NamespaceProjectionResult {
  /** 按元素/关系 kind 汇总的 projection；无 use / 无声明 / 无 projection 段时为 undefined */
  projections?: Record<string, ProjectionSpec>;
  /** 不阻塞 build 的 namespace findings（projection 冲突等） */
  warnings: Finding[];
}

/**
 * 汇总项目 namespace 的 `projection` 段，供 `build` 传给 renderHtml（task-44）。
 * 无 `use`、无合法声明、或声明未含 projection → `projections` 为 undefined（调用方不传 → 产物字节级不变）。
 */
export function loadNamespaceProjections(root: string): NamespaceProjectionResult {
  const { config, findings } = readManifest(root);
  if (!config) return { warnings: [] };
  const { elementDecls } = discoverDeclarations(root, findings);
  const used = resolveUseRefs(config.useElement, "element", elementDecls, findings);
  if (used.length === 0) return { warnings: [] };
  const merged = mergeNamespaces(used);
  // projection 冲突（intent/impl 重叠等）由 loader 报 finding；build 只提示、不失败
  const warnings = merged.findings.filter((f) => f.code.startsWith("ns/projection"));
  const namespace = merged.namespace;
  const projection = namespace?.projection;
  if (!namespace || !projection) return { warnings };

  const kinds = new Set<string>();
  for (const key of [...Object.keys(namespace.elements), ...Object.keys(namespace.relations)]) {
    const sep = key.indexOf("::");
    if (sep >= 0) kinds.add(key.slice(sep + 2));
  }
  if (kinds.size === 0) return { warnings };

  const spec: ProjectionSpec = {};
  if (projection.intent.length > 0) spec.intent = [...projection.intent];
  if (projection.impl.length > 0) spec.impl = [...projection.impl];
  if (projection.level && Object.keys(projection.level).length > 0) spec.level = { ...projection.level };
  if (!spec.intent && !spec.impl && !spec.level) return { warnings };

  const projections: Record<string, ProjectionSpec> = {};
  for (const kind of kinds) {
    projections[kind] = { ...spec, ...(spec.level ? { level: { ...spec.level } } : {}) };
  }
  return { projections, warnings };
}
