#!/usr/bin/env node
/**
 * shell + app 内联单文件构建（M1b-2）：读取 examples/arch → viewer-data/v2 →
 * 27 张图分组侧栏 + section + 最小切换（.tmp/web-single.html）。
 * 不触碰根 dist；不调用 CLI。
 */
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pkg = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const root = resolve(pkg, "..", "..");
const tmp = join(root, ".tmp");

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
const loaderBuild = await build({
  entryPoints: [join(pkg, "src/shell/load-docs.ts")],
  bundle: true,
  write: false,
  format: "esm",
  platform: "node",
  target: ["node20"],
  logLevel: "silent",
});
const load = async (b) =>
  import(`data:text/javascript;base64,${Buffer.from(b.outputFiles[0].text).toString("base64")}`);
const shellMod = await load(shellBuild);
const loaderMod = await load(loaderBuild);
const data = loaderMod.loadShellData(root, "Covenant");
const html = shellMod.renderShell(data, {
  appScript: appBuild.outputFiles[0].text,
  appCss: readFileSync(join(pkg, "src/app/app.css"), "utf8"),
});
mkdirSync(tmp, { recursive: true });
const out = join(tmp, "web-single.html");
writeFileSync(out, html, "utf8");
console.log(`web single html: ${out} (${data.docs.length} docs, ${(html.length / 1024).toFixed(0)} KB)`);
