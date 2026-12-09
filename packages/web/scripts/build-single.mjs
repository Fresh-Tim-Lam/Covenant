#!/usr/bin/env node
/**
 * shell + app 内联单文件构建（M1a）：产出仓库根 .tmp/web-single.html 供测试/预览。
 * shell 通过 esbuild 临时打包为 ESM data URL 复用（不复制模板、不读 CLI 产物）。
 */
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pkg = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(pkg, "..", "..");
const tmp = join(root, ".tmp");
const data = {
  version: "covenant/viewer-data/v2",
  generator: { name: "covenant", version: "0.5.0" },
  meta: { title: "Covenant 骨架", docs: 0, annotations: 0 },
  docs: [],
};

const appBuild = await build({
  entryPoints: [join(pkg, "src/app/main.ts")],
  bundle: true,
  write: false,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  charset: "utf8",
  logLevel: "silent",
});
const shellBuild = await build({
  entryPoints: [join(pkg, "src/shell/renderShell.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  target: ["node20"],
  logLevel: "silent",
});
const shellMod = await import(
  `data:text/javascript;base64,${Buffer.from(shellBuild.outputFiles[0].text).toString("base64")}`
);
const html = shellMod.renderShell(data, {
  appScript: appBuild.outputFiles[0].text,
  appCss: readFileSync(join(pkg, "src/app/app.css"), "utf8"),
});
mkdirSync(tmp, { recursive: true });
const out = join(tmp, "web-single.html");
writeFileSync(out, html, "utf8");
console.log(`web single html: ${out}`);
