/**
 * Node 侧 shell 模板（M1b-2）：单文件 HTML 骨架 + 27 图分组侧栏/静态 SVG 切换。
 *
 * 边界：不读文件系统、不 import Node 模块；数据/SVG/CSS/app bundle 均由调用方传入。
 * 侧栏分组/标签/顺序与旧版 `#views` 行为一致；交互只做最小切换，悬浮窗/编辑留给后续里程碑。
 */
import type { ViewerData } from "../contract/viewer-data";
import { groupRank } from "./group";

export interface ShellOptions {
  /** esbuild 产出的浏览器 IIFE bundle 源码（内联到最后一个 script） */
  appScript?: string;
  /** 内联 CSS；缺省使用最小骨架样式 */
  appCss?: string;
  title?: string;
}

const TOKENS = ":root{color-scheme:light;--color-bg-canvas:#f5f6f8;--color-bg-surface:#ffffff;--color-bg-subtle:#eef1f5;--color-bg-selected:#e8efff;--color-text:#0f172a;--color-text-secondary:#475569;--color-text-tertiary:#5f6b7a;--color-border-subtle:#d7dde6;--color-border-control:#7b8798;--color-accent:#2563eb;--color-accent-hover:#1d4ed8;--color-accent-soft:#e8efff;--color-danger:#b91c1c;--color-danger-soft:#fdecec;--color-contact:#7c3aed;--color-focus-ring:0 0 0 3px rgba(37,99,235,.35);--space-1:4px;--space-2:8px;--space-3:16px;--space-4:24px;--space-5:32px;--radius-sm:6px;--radius-md:8px;--radius-lg:12px;--radius-pill:999px;--elev-1:0 1px 2px rgba(15,23,42,.06),0 1px 3px rgba(15,23,42,.1);--elev-2:0 4px 16px rgba(15,23,42,.1);--font-sans:-apple-system,BlinkMacSystemFont,'Segoe UI','PingFang SC','Microsoft YaHei',sans-serif;--text-xs:12px;--text-sm:13px;--text-md:14px;--motion-fast:120ms;--motion-base:150ms;--ease-standard:cubic-bezier(.2,0,0,1);--nav-width:248px;--workbar-height:44px;--hud-height:40px}";
const DEFAULT_CSS = TOKENS + `:root{color-scheme:light}*{box-sizing:border-box}body{margin:0;font:14px var(--font-sans);color:var(--color-text);background:var(--color-bg-canvas)}#app{display:grid;grid-template-columns:var(--nav-width) 1fr;min-height:100vh}#views{background:var(--color-bg-surface);border-right:1px solid var(--color-border-subtle);padding:10px;overflow:auto;max-height:100vh}#views .views-group{margin-bottom:8px}#views .views-group-title{font-size:11px;color:var(--color-text-tertiary);padding:4px 8px;font-weight:600}#views .views-doc{display:block;width:100%;text-align:left;border:1px solid transparent;background:transparent;color:inherit;font:inherit;padding:5px 8px;border-radius:6px;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#views .views-doc.on{background:var(--color-bg-selected);border-color:var(--color-accent)}#app-main{padding:12px;overflow:auto;min-width:0}section.doc[hidden]{display:none}section.doc svg{max-width:none;width:auto;height:auto}#app-status{color:var(--color-text-tertiary);font-size:12px;padding:4px 2px 10px}`;

function esc(s: string): string {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function safeJson(value: unknown): string {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

function titleOf(data: unknown, fallback: string): string {
  if (data && typeof data === "object") {
    const meta = (data as { meta?: { title?: unknown } }).meta;
    const t = meta && typeof meta.title === "string" ? meta.title : "";
    if (t) return t;
  }
  return fallback;
}

interface ShellDoc {
  key: string;
  label: string;
  group: string;
  svg: string;
}

function shellDocs(data: unknown): ShellDoc[] {
  const docs = (data as Partial<ViewerData> | null)?.docs;
  if (!Array.isArray(docs)) return [];
  return docs.map((d) => ({
    key: String(d.key),
    label: String(d.label || d.title || d.key),
    group: String(d.group || "其他"),
    svg: typeof d.svg === "string" ? d.svg : "",
  }));
}

const SWITCH_SCRIPT = `(function(){var btns=document.querySelectorAll("#views .views-doc");var secs=document.querySelectorAll("#app-main section.doc");function show(key){for(var i=0;i<secs.length;i++){secs[i].hidden=secs[i].getAttribute("data-doc")!==key;}for(var j=0;j<btns.length;j++){var ok=btns[j].getAttribute("data-doc")===key;btns[j].classList.toggle("on",ok);if(ok)btns[j].setAttribute("aria-current","true");else btns[j].removeAttribute("aria-current");}}for(var k=0;k<btns.length;k++){btns[k].addEventListener("click",function(){show(this.getAttribute("data-doc"));});}if(btns.length)show(btns[0].getAttribute("data-doc"));})();`;

export function renderShell(data: unknown, options: ShellOptions = {}): string {
  const title = options.title ?? titleOf(data, "Covenant");
  const json = safeJson(data);
  const css = options.appCss ?? DEFAULT_CSS;
  const app = options.appScript ?? "";
  const docs = shellDocs(data);
  const grouped = new Map<string, ShellDoc[]>();
  for (const d of docs) {
    const list = grouped.get(d.group);
    if (list) list.push(d);
    else grouped.set(d.group, [d]);
  }
  const groupNames = [...grouped.keys()].sort((a, b) => groupRank(a) - groupRank(b));
  const firstKey = groupNames.length ? grouped.get(groupNames[0])![0]!.key : (docs[0]?.key ?? "");
  const nav = groupNames
    .map((g) => {
      const buttons = grouped
        .get(g)!
        .map(
          (d) =>
            `<button type="button" class="views-doc" data-doc="${esc(d.key)}" title="${esc(d.label)}">${esc(d.label)}</button>`,
        )
        .join("\n          ");
      return `<div class="views-group" data-group="${esc(g)}"><div class="views-group-title">${esc(g)}</div>\n          ${buttons}\n        </div>`;
    })
    .join("\n        ");
  const sections = docs
    .map(
      (d) =>
        `<section class="doc" data-doc="${esc(d.key)}"${d.key === firstKey ? "" : " hidden"}>${d.svg}</section>`,
    )
    .join("\n");
  return [
    "<!doctype html>",
    '<html lang="zh-CN">',
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    `<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'">`,
    `<title>${esc(title)}</title>`,
    `<style>${css}</style>`,
    "</head>",
    "<body>",
    '<div id="app">',
    `  <aside id="views" aria-label="视图列表">\n        ${nav}\n      </aside>`,
    `  <main id="app-main"><div id="app-status"></div>\n${sections}\n</main>`,
    "</div>",
    `<script id="covenant-data" type="application/json">${json}</script>`,
    `<script>window.__DATA__=JSON.parse(document.getElementById("covenant-data").textContent||"{}");</script>`,
    `<script>${SWITCH_SCRIPT}</script>`,
    `<script>${app}</script>`,
    "</body>",
    "</html>",
  ].join("\n");
}
