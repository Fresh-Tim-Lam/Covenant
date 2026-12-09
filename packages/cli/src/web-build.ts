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
import type { CovenantDoc } from "@covenant/core";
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

/**
 * 侧栏分组（task-67）：与旧 `renderHtml` 的 `docGroup` 在**未传 source** 时完全一致
 * （旧 build 路径不传 source，因此按 doc.id 命名空间回退），保证 --web 侧栏与旧版同组。
 * 单一事实源候选：`packages/web/src/shell/group.ts` 的 `docGroup`（含 source 分支）；
 * 如需合并三处实现，应由 Lead 协调 web/render 导出（CLI 写域不能改这两包）。
 */
function groupOfDoc(doc: CovenantDoc): string {
  const declared = (doc.meta as unknown as Record<string, unknown> | undefined)?.group;
  if (typeof declared === "string" && declared.trim()) return declared.trim();
  const id = doc.id;
  if (id === "covenant/self-architecture") return "自身架构";
  if (id === "covenant/self") return "系统契约";
  if (id === "covenant/package-graph") return "示例演示";
  if (/^templates?\//.test(id)) return "模板";
  if (/^(example|examples|order|orders|payments|topology|quickstart)\//.test(id)) return "示例演示";
  return "其他";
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
 * @param sources 与 views 对齐的来源路径（相对构建 cwd；可选，仅写入 sourcePath 元数据）
 */
export function buildWebHtml(views: DocView[], title?: string, sources?: string[]): WebBuildResult {
  const inputs = views.map((v, i) => ({
    doc: v.doc,
    viewId: v.viewId,
    viewTitle: v.viewTitle,
    group: groupOfDoc(v.doc),
    ...(sources?.[i] ? { source: sources[i] } : {}),
  }));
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
