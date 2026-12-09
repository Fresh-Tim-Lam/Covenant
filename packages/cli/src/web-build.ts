/**
 * `covenant build --web`：用新前端 @covenant/web 生成单文件 HTML（M1b-3）。
 *
 * 数据：`projectShellData`（DocView → `covenant/viewer-data/v2`）；模板：`renderShell`。
 * 浏览器 app bundle/CSS 从 @covenant/web 包内读取（dist/app.js 是 esbuild 产物且被 gitignore；
 * 缺失时回退静态 shell 并在 stderr 提示，不失败）。产物自包含：无外部请求。
 * 默认 build（无 --web）不经过本模块 → 旧 renderHtml 产物字节级不变。
 */
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { projectShellData } from "@covenant/web/project";
import { renderShell } from "@covenant/web/shell";
import type { DocView } from "@covenant/render";

export interface WebBuildResult {
  html: string;
  /** viewer-data 中的图数量（应与 views 数一致） */
  docs: number;
  /** 是否内联了浏览器 app bundle（dist/app.js 存在） */
  appInlined: boolean;
  warning?: string;
}

/** 解析 @covenant/web 包根（按 package exports 解析，不硬编码 node_modules 布局）。 */
function webPackageRoot(): string | undefined {
  try {
    const entry = import.meta.resolve("@covenant/web/project"); // .../packages/web/src/shell/project.ts
    return join(dirname(fileURLToPath(entry)), "..", "..");
  } catch {
    return undefined;
  }
}

function readOptional(path: string): string | undefined {
  try {
    return readFileSync(path, "utf8");
  } catch {
    return undefined;
  }
}

/**
 * 生成新前端单文件 HTML（viewer-data/v2 + 侧栏 + 内联 SVG/数据，可选内联 app）。
 * @param views 与旧 build 相同的 DocView 列表（每视图一项）
 * @param title 页面/数据标题（缺省取首个文档 meta.title）
 */
export function buildWebHtml(views: DocView[], title?: string): WebBuildResult {
  const inputs = views.map((v) => ({ doc: v.doc, viewId: v.viewId, viewTitle: v.viewTitle }));
  const data = projectShellData(inputs, title ?? views[0]?.doc.meta?.title ?? "Covenant");
  const pkg = webPackageRoot();
  const appScript = pkg ? readOptional(join(pkg, "dist", "app.js")) : undefined;
  const appCss = pkg ? readOptional(join(pkg, "src", "app", "app.css")) : undefined;
  const html = renderShell(data, {
    ...(title ? { title } : {}),
    ...(appScript ? { appScript } : {}),
    ...(appCss ? { appCss } : {}),
  });
  const warning = appScript
    ? undefined
    : "未找到 @covenant/web/dist/app.js（先运行 pnpm --filter @covenant/web build）；已输出静态 shell。";
  return {
    html,
    docs: data.docs.length,
    appInlined: Boolean(appScript),
    ...(warning ? { warning } : {}),
  };
}
