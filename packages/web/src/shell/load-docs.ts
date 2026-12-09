/**
 * M1b-2 文档加载器（Node 侧 build 脚本用）：examples/arch → DocView 输入 → viewer-data/v2。
 * 基线：与 CLI `build:html` 一致，按目录实际 27 个 DocView 投影（M1b-2 移除 atom/swimlane 排除）。
 * 不修改任何文档。
 */
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import { parseDocument } from "@covenant/core";
import { docGroup } from "./group";
import { projectShellData, type ShellDocInput } from "./project";
import type { ViewerData } from "../contract/viewer-data";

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
    if (!parsed.doc) continue;
    const views = parsed.doc.views ?? [];
    const source = relative(root, file).split("\\").join("/");
    const group = docGroup(parsed.doc, source);
    if (views.length === 0) {
      inputs.push({ doc: parsed.doc, source, group });
    } else {
      for (const view of views) {
        inputs.push({ doc: parsed.doc, viewId: view.id, viewTitle: view.title, source, group });
      }
    }
  }
  return inputs;
}

export function loadShellData(root = resolve("."), title = "Covenant"): ViewerData {
  return projectShellData(loadShellInputs(root), title);
}
