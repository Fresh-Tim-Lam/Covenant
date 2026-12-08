/**
 * namespace 声明文件发现与 use 引用解析（只读加载层，E2 复用）。
 *
 * 路径约定：`conventions/<name>.namespace.yaml`（element NS）/ `<name>.graph.yaml`（graph NS）；
 * 文件内 `namespace:` 为权威，路径仅约定（不一致给 ns/path-mismatch warning）。
 * 解析口径：@covenant/profile `parseNamespace`（六段 schema；错误码 ns/*）。
 * 消费方：namespaces.ts（`check` 校验）与 bridge.ts（E2 记录命名空间身份）。
 */
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import type { Dirent } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { parseNamespace } from "@covenant/profile";
import type { Finding } from "@covenant/core";
import type { NamespaceDef } from "@covenant/profile";
import { MANIFEST_FILE, readManifest } from "./manifest";

/** 声明文件目录（相对项目根） */
export const CONVENTIONS_DIR = "conventions";

const ELEMENT_FILE_RE = /^(.+)\.namespace\.yaml$/;
const GRAPH_FILE_RE = /^(.+)\.graph\.yaml$/;

export interface DeclaredFile {
  file: string;
  def: NamespaceDef;
}

export interface DiscoveredDeclarations {
  /** conventions/ 下声明文件（相对 root，供 check 报告列 OK 行） */
  files: string[];
  elementDecls: Map<string, DeclaredFile>;
  graphDecls: Map<string, DeclaredFile>;
}

export const refName = (ref: string): string => ref.split("@")[0] ?? ref;

export function finding(
  code: string,
  message: string,
  path: string,
  severity: "error" | "warning" = "error",
  fixHint?: string,
): Finding {
  return { code, level: "L3", severity, message, path, ...(fixHint ? { fixHint } : {}) };
}

/** 目录不存在/不可读时视为空（conventions/ 是可选目录）。 */
function readdirSafe(dir: string): Dirent[] {
  try {
    return readdirSync(dir, { withFileTypes: true });
  } catch {
    return [];
  }
}

/** 从目标（文件/目录）向上找项目根（以 covenant.yaml 为锚点）；找不到返回 undefined。 */
export function findProjectRoot(target: string): string | undefined {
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

/**
 * 发现并解析 conventions/ 下的声明文件（路径仅约定，文件内 `namespace:` 为权威）。
 * parseNamespace findings 并入调用方的 findings；声明不合法的文件不生效。
 */
export function discoverDeclarations(root: string, findings: Finding[]): DiscoveredDeclarations {
  const files: string[] = [];
  const elementDecls = new Map<string, DeclaredFile>();
  const graphDecls = new Map<string, DeclaredFile>();
  const convDir = join(root, CONVENTIONS_DIR);
  for (const entry of existsSync(convDir) ? readdirSafe(convDir) : []) {
    if (!entry.isFile()) continue;
    const elementMatch = ELEMENT_FILE_RE.exec(entry.name);
    const graphMatch = elementMatch ? null : GRAPH_FILE_RE.exec(entry.name);
    if (!elementMatch && !graphMatch) continue;
    const abs = join(convDir, entry.name);
    const display = relative(root, abs);
    files.push(display);
    const parsed = parseNamespace(readFileSync(abs, "utf8"), display);
    findings.push(...parsed.findings);
    if (!parsed.namespace) continue; // 声明不合法 → 该文件不生效
    const declared = parsed.namespace.namespace;
    const expected = (elementMatch ?? graphMatch)![1]!;
    if (refName(declared) !== expected) {
      findings.push(
        finding(
          "ns/path-mismatch",
          `文件 ${display} 声明 ${declared}，但约定文件名应为 ${refName(declared)}.${elementMatch ? "namespace" : "graph"}.yaml`,
          display,
          "warning",
        ),
      );
    }
    const target = elementMatch ? elementDecls : graphDecls;
    const prev = target.get(declared);
    if (prev) {
      findings.push(
        finding("ns/duplicate-namespace", `namespace ${declared} 重复声明（${prev.file} 与 ${display}）`, display),
      );
    } else {
      target.set(declared, { file: display, def: parsed.namespace });
    }
  }
  return { files, elementDecls, graphDecls };
}

/** 按 use 引用解析声明文件；缺失/版本不符给 ns/use-missing、ns/use-version。 */
export function resolveUseRefs(
  refs: string[],
  field: "element" | "graph",
  decls: Map<string, DeclaredFile>,
  findings: Finding[],
): NamespaceDef[] {
  const used: NamespaceDef[] = [];
  for (const ref of refs) {
    const hit = decls.get(ref);
    if (hit) {
      used.push(hit.def);
      continue;
    }
    const sameName = [...decls.values()].filter((d) => refName(d.def.namespace) === refName(ref));
    if (sameName.length > 0) {
      findings.push(
        finding(
          "ns/use-version",
          `use.${field} 引用 ${ref}，但 ${CONVENTIONS_DIR}/ 只声明了 ${sameName.map((d) => d.def.namespace).join(", ")}（major 必须相等）`,
          MANIFEST_FILE,
          "error",
          `改用已声明的 major，或提供 ${ref} 的声明文件`,
        ),
      );
    } else {
      findings.push(
        finding(
          "ns/use-missing",
          `use.${field} 引用 ${ref}，但 ${CONVENTIONS_DIR}/ 下没有对应声明文件`,
          MANIFEST_FILE,
          "error",
          `新增 ${CONVENTIONS_DIR}/<name>.${field === "element" ? "namespace" : "graph"}.yaml（namespace: ${ref}）`,
        ),
      );
    }
  }
  return used;
}

/**
 * 只读加载：项目内实际生效的 element namespace refs（`use.element` 命中且声明文件合法）。
 * 供 bridge（E2）判断文档 profile / kind 的命名空间身份；无 `use` 时为空白集合。
 */
export function declaredElementNamespaces(root: string): Set<string> {
  const { config, findings } = readManifest(root);
  if (!config) return new Set();
  const { elementDecls } = discoverDeclarations(root, findings);
  const used = resolveUseRefs(config.useElement, "element", elementDecls, findings);
  return new Set(used.map((def) => def.namespace));
}
