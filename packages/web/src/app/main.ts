/**
 * 浏览器入口（M1a 骨架）。
 *
 * 边界（架构 D1/D7）：运行时零第三方依赖、无外部请求；不 import node:fs、
 * @covenant/layout、@covenant/patch。数据只读 window.__DATA__，写操作留给后续 pending store。
 */
import { isViewerData, VIEWER_DATA_VERSION } from "../contract/viewer-data";

declare global {
  interface Window {
    __DATA__?: unknown;
  }
}

export function bootApp(): void {
  const host = document.getElementById("app-main") ?? document.getElementById("app");
  if (!host) return;
  const data = window.__DATA__;
  host.textContent = "";
  const h1 = document.createElement("h1");
  h1.textContent = "骨架就绪";
  host.appendChild(h1);
  const p = document.createElement("p");
  if (isViewerData(data)) {
    p.textContent = `${VIEWER_DATA_VERSION} · ${data.docs.length} 张图`;
  } else {
    p.textContent = "未注入 viewer-data/v2（骨架模式）";
  }
  host.appendChild(p);
}

if (typeof document !== "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", bootApp, { once: true });
  } else {
    bootApp();
  }
}
