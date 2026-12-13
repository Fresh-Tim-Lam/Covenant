#!/usr/bin/env node
/** 把 board-reference 的 index.html + style.css + 5 个脚本内联为单文件 dist/board.html。
 * 无第三方依赖；只写 board-reference/dist/。用法：node board-reference/build-single.mjs */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
const here = dirname(fileURLToPath(import.meta.url));
let html = readFileSync(join(here, "index.html"), "utf8");
const css = readFileSync(join(here, "style.css"), "utf8");
html = html.replace(/<link rel="stylesheet" href="\.\/style\.css">/, `<style>\n${css}\n</style>`);
for (const name of ["icons.js", "data.js", "shapes.js", "table.js", "sequence.js", "mindmap.js", "payload.js", "anchor.js", "route.js", "preview.js", "segment-text.js", "render.js", "canvas.js", "connector-tool.js", "section-tool.js", "context.js", "ui.js", "app.js"]) {
  const js = readFileSync(join(here, name), "utf8");
  html = html.replace(`<script src="./${name}"></script>`, `<script>\n${js}\n</script>`);
}
if (/<(?:link|script)[^>]+(?:href|src)=/.test(html)) throw new Error("仍有外部引用未内联");
mkdirSync(join(here, "dist"), { recursive: true });
const out = join(here, "dist", "board.html");
writeFileSync(out, html, "utf8");
console.log(`single-file board: ${out} (${(html.length / 1024).toFixed(0)} KB)`);
