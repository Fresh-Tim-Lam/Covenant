import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

/** 架构边界：运行时代码不得 import node:fs / layout / patch，也不得发外部请求。 */
const pkg = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function sources(dir: string): { path: string; text: string }[] {
  const out: { path: string; text: string }[] = [];
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) out.push(...sources(p));
    else if (e.name.endsWith(".ts") && !e.name.endsWith(".test.ts")) {
      out.push({ path: relative(pkg, p).split("\\").join("/"), text: readFileSync(p, "utf8") });
    }
  }
  return out;
}

const BANNED = /from\s+["'](node:fs|node:path|@covenant\/layout|@covenant\/patch)(["'/])|require\(\s*["'](node:fs|@covenant\/layout|@covenant\/patch)["']\)/;

describe("运行时边界（app/shell）", () => {
  it("浏览器运行时（app/contract/shell 模板）不 import node:fs / layout / patch", () => {
    const files = [
      ...sources(join(pkg, "src/app")),
      ...sources(join(pkg, "src/contract")),
      ...sources(join(pkg, "src/shell")).filter((f) => f.path.endsWith("renderShell.ts")),
    ];
    expect(files.length).toBeGreaterThan(0);
    for (const f of files) {
      expect(f.text, `${f.path} 命中禁用依赖`).not.toMatch(BANNED);
    }
  });

  it("Node 投影（project/load-docs）只复用 layout/render，不改包", () => {
    const project = sources(join(pkg, "src/shell")).filter((f) =>
      /(project|load-docs)\.ts$/.test(f.path),
    );
    expect(project.length).toBe(2);
    expect(project.some((f) => f.text.includes("@covenant/layout"))).toBe(true);
    expect(project.some((f) => f.text.includes("@covenant/render"))).toBe(true);
  });

  it("app 不发外部请求、不引用外部资源", () => {
    for (const f of sources(join(pkg, "src/app"))) {
      expect(f.text, f.path).not.toMatch(/\bfetch\s*\(|XMLHttpRequest|new WebSocket/);
      expect(f.text, f.path).not.toMatch(/https?:\/\/(?!www\.w3\.org)/);
    }
  });
});
