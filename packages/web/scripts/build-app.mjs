#!/usr/bin/env node
/**
 * @covenant/web 浏览器 app 构建（M1a）。
 * 产出 packages/web/dist/app.js（IIFE）+ dist/app.css；不触碰 dist/covenant.html。
 */
import { build } from "esbuild";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const pkg = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const dist = join(pkg, "dist");
mkdirSync(dist, { recursive: true });
await build({
  entryPoints: [join(pkg, "src/app/main.ts")],
  bundle: true,
  format: "iife",
  platform: "browser",
  target: ["es2020"],
  charset: "utf8",
  outfile: join(dist, "app.js"),
  logLevel: "silent",
});
writeFileSync(join(dist, "app.css"), readFileSync(join(pkg, "src/app/app.css"), "utf8"), "utf8");
console.log(`web app built: ${join(dist, "app.js")} + app.css`);
