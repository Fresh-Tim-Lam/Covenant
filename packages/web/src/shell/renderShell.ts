/**
 * Node 侧 shell 模板（M1a）：生成最小单文件 HTML 骨架。
 *
 * 边界：不读文件系统、不 import Node 模块；CSS/数据/app bundle 都由参数传入，
 * 便于 CLI（M1b）与测试复用同一模板。
 */

export interface ShellOptions {
  /** esbuild 产出的浏览器 IIFE bundle 源码（内联到最后一个 script） */
  appScript?: string;
  /** 内联 CSS；缺省使用最小骨架样式 */
  appCss?: string;
  title?: string;
}

const DEFAULT_CSS = `:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;font:14px -apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Microsoft YaHei",sans-serif;color:#0f172a;background:#f8fafc}#app{display:grid;grid-template-columns:220px 1fr;min-height:100vh}#views{background:#fff;border-right:1px solid #e2e8f0;padding:12px}#app-main{padding:16px}`;

function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

/** 数据里可能带 title；非 v2 输入也能渲染骨架（CLI 尚未投影时）。 */
function titleOf(data: unknown, fallback: string): string {
  if (data && typeof data === "object") {
    const meta = (data as { meta?: { title?: unknown } }).meta;
    const t = meta && typeof meta.title === "string" ? meta.title : "";
    if (t) return t;
  }
  return fallback;
}

export function renderShell(data: unknown, options: ShellOptions = {}): string {
  const title = options.title ?? titleOf(data, "Covenant");
  const json = safeJson(data);
  const css = options.appCss ?? DEFAULT_CSS;
  const app = options.appScript ?? "";
  return [
    "<!doctype html>",
    '<html lang="zh-CN">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">`,
    `<title>${title.replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]!)}</title>`,
    `<style>${css}</style>`,
    "</head>",
    "<body>",
    '<aside id="views" aria-label="视图列表"></aside>',
    '<div id="app"><div id="app-main"></div></div>',
    `<script id="covenant-data" type="application/json">${json}</script>`,
    `<script>window.__DATA__=JSON.parse(document.getElementById("covenant-data").textContent||"{}");</script>`,
    `<script>${app}</script>`,
    "</body>",
    "</html>",
  ].join("\n");
}
