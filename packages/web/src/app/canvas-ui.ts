/** IC-1 画布 UI：比例/复位/适合/自动整理工具条 + CSS。 */
export interface CanvasBar {
  bar: HTMLElement;
  pct: HTMLElement;
  slider: HTMLInputElement;
}

export function ensureCanvasStyle(): void {
  if (document.getElementById("cvn-canvas-style")) return;
  const st = document.createElement("style");
  st.id = "cvn-canvas-style";
  st.textContent =
    "#cvn-selection{position:absolute;border:1.5px solid #2563eb;border-radius:4px;pointer-events:none;z-index:8;box-shadow:0 0 0 1px rgba(37,99,235,.2)}" +
    ".cvn-node-selected{outline:2px solid rgba(37,99,235,.55);outline-offset:2px}" +
    "#cvn-canvas-bar{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);z-index:75;display:flex;gap:6px;align-items:center;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:5px 8px;font:12px system-ui;box-shadow:0 4px 16px rgba(15,23,42,.12)}" +
    "#cvn-canvas-bar button{border:1px solid #cbd5e1;background:#fff;border-radius:5px;padding:3px 7px;cursor:pointer;font:inherit}" +
    "#cvn-canvas-bar .canvas-zoom{width:90px}" +
    "#cvn-canvas-toast{position:fixed;left:50%;bottom:60px;transform:translateX(-50%);z-index:220;background:#0f172a;color:#fff;border-radius:6px;padding:6px 10px;font:12px system-ui}";
  document.head.appendChild(st);
}

export function createCanvasBar(handlers: { reset: () => void; fit: () => void; zoom: (s: number) => void; auto: () => void }): CanvasBar {
  const bar = document.createElement("div");
  bar.id = "cvn-canvas-bar";
  bar.innerHTML =
    '<button type="button" class="canvas-reset" title="Ctrl+0 复位">100%</button>' +
    '<button type="button" class="canvas-fit" title="Ctrl+1 适合内容">适合</button>' +
    '<input class="canvas-zoom" type="range" min="5" max="800" step="1" value="100" aria-label="缩放">' +
    '<span class="canvas-pct">100%</span>' +
    '<button type="button" class="canvas-auto" title="自动整理（IC-2 待实现）">自动整理</button>';
  bar.querySelector(".canvas-reset")!.addEventListener("click", handlers.reset);
  bar.querySelector(".canvas-fit")!.addEventListener("click", handlers.fit);
  bar.querySelector(".canvas-auto")!.addEventListener("click", handlers.auto);
  const slider = bar.querySelector(".canvas-zoom") as HTMLInputElement;
  slider.addEventListener("input", () => handlers.zoom(Number(slider.value) / 100));
  document.body.appendChild(bar);
  return { bar, pct: bar.querySelector(".canvas-pct") as HTMLElement, slider };
}
