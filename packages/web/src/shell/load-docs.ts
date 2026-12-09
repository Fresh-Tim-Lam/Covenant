/**
 * M1b-1 文档加载器（Node 侧 build 脚本用）：examples/arch → DocView 输入 → viewer-data/v2。
 *
 * 基线：当前根 dist 是 26 张图（最后一次 build:html 早于 atom-swimlane 新增）；
 * M1b-1 按该基线接入，新增示例留到 Lead 重新构建 dist 后的 M1b-2。不修改任何文档。
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseDocument } from "@covenant/core";
import { projectShellData, type ShellDocInput } from "./project";
import type { ViewerData } from "../contract/viewer-data";

export const M1B1_BASELINE_EXCLUDED_IDS = new Set(["atom/swimlane"]);

function collect(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const p = join(dir, entry.name);
    if (entry.isDirectory()) collect(p, out);
    else if (entry.name.endsWith(".cvn.yaml") || entry.name.endsWith(".cvn")) out.push(p);
  }
  return out;
}

function sourceDirs(root: string): string[] {
  return ["arch", "examples"]
    .map((name) => join(root, name))
    .filter((dir) => {
      try {
        return statSync(dir).isDirectory();
      } catch {
        return false;
      }
    });
}

export function loadShellInputs(root = process.cwd()): ShellDocInput[] {
  const files = sourceDirs(root)
    .flatMap((dir) => collect(dir))
    .sort();
  const inputs: ShellDocInput[] = [];
  for (const file of files) {
    const text = readFileSync(file, "utf8");
    const parsed = parseDocument(text, file);
    if (!parsed.doc || M1B1_BASELINE_EXCLUDED_IDS.has(parsed.doc.id)) continue;
    const views = parsed.doc.views ?? [];
    const source = relative(root, file).split("\\").join("/");
    if (views.length === 0) {
      inputs.push({ doc: parsed.doc, source });
    } else {
      for (const view of views) {
        inputs.push({ doc: parsed.doc, viewId: view.id, viewTitle: view.title, source });
      }
    }
  }
  return inputs;
}

export function loadShellData(root = resolve("."), title = "Covenant"): ViewerData {
  return projectShellData(loadShellInputs(root), title);
}
