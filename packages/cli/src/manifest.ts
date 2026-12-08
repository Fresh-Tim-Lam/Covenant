/**
 * 项目清单（covenant.yaml）读取：只取 namespace 相关配置（`use` / `alias` + 旧 `profiles`）。
 *
 * 权威：docs/audits/declaration/namespace-identity.md §2–§3。
 * 兼容：旧 `profiles:` 保留；无 `use` 时返回空 config（调用方短路，行为=现状）。
 * 解析口径：复用内核 parseDocument（YAML 1.2 CORE_SCHEMA + 禁锚点/别名）。
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { parseDocument } from "@covenant/core";
import type { Finding } from "@covenant/core";

/** 项目清单文件名（相对项目根） */
export const MANIFEST_FILE = "covenant.yaml";

const REF_RE = /^[a-z][a-z0-9-]*@[0-9]+$/;

/** 清单中的 namespace 配置（只读投影） */
export interface ManifestConfig {
  useElement: string[];
  useGraph: string[];
  alias: Record<string, string>;
  profiles: string[];
  /** use.element 是否显式出现（用于 use ↔ profiles 冲突判定） */
  hasUseElement: boolean;
}

const isObj = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

function finding(
  code: string,
  message: string,
  severity: "error" | "warning" = "error",
  fixHint?: string,
): Finding {
  return { code, level: "L3", severity, message, path: MANIFEST_FILE, ...(fixHint ? { fixHint } : {}) };
}

function readRefList(list: unknown, field: "element" | "graph", findings: Finding[]): string[] {
  if (list === undefined) return [];
  if (!Array.isArray(list)) {
    findings.push(finding("ns/use-shape", `use.${field} 必须是 name@major 数组`));
    return [];
  }
  const out: string[] = [];
  for (const item of list) {
    if (typeof item !== "string" || !REF_RE.test(item)) {
      findings.push(finding("ns/use-ref", `use.${field} 含非法引用 ${JSON.stringify(item)}（应为 name@major）`));
      continue;
    }
    if (out.includes(item)) {
      findings.push(finding("ns/use-duplicate", `use.${field} 重复引用 ${item}`, "warning"));
      continue;
    }
    out.push(item);
  }
  return out;
}

function sameList(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/**
 * 读取项目根 covenant.yaml 的 namespace 配置。
 * 返回 `config` 仅当清单存在且声明了 `use`；否则 `config` 为 undefined（不加载 namespace）。
 */
export function readManifest(root: string): { config?: ManifestConfig; findings: Finding[] } {
  const findings: Finding[] = [];
  const abs = join(root, MANIFEST_FILE);
  if (!existsSync(abs)) return { findings };
  const parsed = parseDocument(readFileSync(abs, "utf8"), MANIFEST_FILE);
  // 清单不可解析：v0 不改变 check 现状（清单整体格式由后续批次单独校验）
  if (!parsed.doc) return { findings };
  const raw = parsed.doc as unknown as Record<string, unknown>;
  const use = raw["use"];
  if (use === undefined || use === null) return { findings };

  const config: ManifestConfig = {
    useElement: [],
    useGraph: [],
    alias: {},
    profiles: [],
    hasUseElement: false,
  };

  if (!isObj(use)) {
    findings.push(
      finding(
        "ns/use-shape",
        "use 必须是对象 { element?: name@major[], graph?: name@major[] }",
        "error",
        "示例：use: { element: [order-team@1], graph: [order-project@1] }",
      ),
    );
  } else {
    config.hasUseElement = use["element"] !== undefined;
    config.useElement = readRefList(use["element"], "element", findings);
    config.useGraph = readRefList(use["graph"], "graph", findings);
    if (use["element"] === undefined && use["graph"] === undefined) {
      findings.push(finding("ns/use-empty", "use 未声明 element/graph 引用", "warning"));
    }
  }

  const aliasRaw = raw["alias"];
  if (aliasRaw !== undefined) {
    if (!isObj(aliasRaw)) {
      findings.push(finding("ns/alias-shape", "alias 必须是 { 名称: ns::kind } 映射"));
    } else {
      for (const [key, val] of Object.entries(aliasRaw)) {
        if (key.trim() === "" || typeof val !== "string" || val.trim() === "") {
          findings.push(finding("ns/alias-shape", `alias "${key}" 的目标必须是非空字符串`));
        } else {
          config.alias[key] = val;
        }
      }
    }
  }

  const profilesRaw = raw["profiles"];
  if (Array.isArray(profilesRaw)) {
    config.profiles = profilesRaw.filter((x): x is string => typeof x === "string");
  }
  if (config.hasUseElement && config.profiles.length > 0 && !sameList(config.profiles, config.useElement)) {
    findings.push(
      finding(
        "ns/use-conflict",
        "use.element 与旧 profiles 不一致；v0 二者必须等价（无双事实源）",
        "error",
        "保持两份列表一致，或删除旧 profiles",
      ),
    );
  }
  return { config, findings };
}
