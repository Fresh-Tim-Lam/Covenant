/**
 * M2 窗口 DOM/坐标辅助：SVG→根坐标、引导线、拖拽、窗口内事件绑定。
 * 从 manager.ts 拆出，保持单文件粒度；不依赖 layout/node。
 */
import { type Point, type Rect } from "./geometry";
import { nearestEdgePoint, overlaps, placeAvoiding } from "./geometry";
import { updateGuide } from "./view";

export interface GuideWin {
  el: HTMLElement;
  line: SVGLineElement;
  anchor: Point;
}

export interface WinHandlers {
  close: () => void;
  togglePin: () => void;
  cancelClose: () => void;
  scheduleClose: () => void;
  bringFront: () => void;
  setPanning: (active: boolean) => void;
  /** P1-3：段窗「整条关系」入口。 */
  openWholeEdge?: () => void;
  /** 增强②：拖窗过程中若遮住锚定元素则轻推让位（不钳制普通拖拽）。 */
  onMove?: () => void;
}

export function screenOf(svg: SVGSVGElement, root: HTMLElement, p: Point): Point {
  const ctm = svg.getScreenCTM?.();
  if (ctm && svg.createSVGPoint) {
    const rootRect = root.getBoundingClientRect();
    const pt = svg.createSVGPoint();
    pt.x = p.x;
    pt.y = p.y;
    const q = pt.matrixTransform(ctm);
    return { x: q.x - rootRect.left, y: q.y - rootRect.top };
  }
  return { x: p.x, y: p.y };
}

export function relRect(root: HTMLElement, el: SVGGraphicsElement): Rect {
  const r = el.getBoundingClientRect();
  const rootRect = root.getBoundingClientRect();
  return { x: r.left - rootRect.left, y: r.top - rootRect.top, w: r.width, h: r.height };
}

export function viewportRect(root: HTMLElement): Rect {
  const r = root.getBoundingClientRect();
  return { x: 0, y: 0, w: root.clientWidth || r.width || 800, h: root.clientHeight || r.height || 600 };
}

/** 增强②：窗口遮住锚定元素时按 placeAvoiding 轻推；未遮挡则完全不动（保持 W8 不钳制）。 */
export function nudgeWindow(
  root: HTMLElement,
  svg: SVGSVGElement,
  win: GuideWin,
  anchorScreen: Point,
  targetId: string,
  kind: "element" | "relation" | "segment" | "frame",
): void {
  const w = win.el.offsetWidth || 360;
  const h = win.el.offsetHeight || 180;
  const rect: Rect = {
    x: parseFloat(win.el.style.left) || 0,
    y: parseFloat(win.el.style.top) || 0,
    w,
    h,
  };
  const obstacles: Rect[] = [{ x: anchorScreen.x - 24, y: anchorScreen.y - 24, w: 48, h: 48 }];
  const targetEl = svg.querySelector(
    kind === "element"
      ? `.node[data-id="${targetId}"]`
      : kind === "frame"
        ? `.frame-hit[data-id="${targetId}"]`
        : `.edge[data-id="${targetId}"]`,
  );
  if (targetEl) obstacles.push(relRect(root, targetEl as SVGGraphicsElement));
  if (!obstacles.some((o) => overlaps(rect, o))) return;
  const pos = placeAvoiding({ x: rect.x, y: rect.y }, w, h, viewportRect(root), obstacles);
  win.el.style.left = `${pos.x}px`;
  win.el.style.top = `${pos.y}px`;
  refreshGuideFor(svg, root, win);
}

export function refreshGuideFor(svg: SVGSVGElement, root: HTMLElement, win: GuideWin): void {
  const anchor = screenOf(svg, root, win.anchor);
  const rect: Rect = {
    x: parseFloat(win.el.style.left) || 0,
    y: parseFloat(win.el.style.top) || 0,
    w: win.el.offsetWidth || 360,
    h: win.el.offsetHeight || 180,
  };
  updateGuide(win.line, anchor, nearestEdgePoint(rect, anchor));
}

/** W8 拖拽：标题栏整条可拖（按钮除外），允许拖出容器；结束后进入 260ms 指针封印。 */
export function startDrag(
  svg: SVGSVGElement,
  root: HTMLElement,
  win: GuideWin,
  ev: PointerEvent,
  handlers: Pick<WinHandlers, "setPanning" | "onMove">,
): void {
  const startX = ev.clientX ?? 0;
  const startY = ev.clientY ?? 0;
  const startLeft = parseFloat(win.el.style.left) || 0;
  const startTop = parseFloat(win.el.style.top) || 0;
  handlers.setPanning(true);
  let moved = false;
  const move = (e: PointerEvent): void => {
    win.el.style.left = `${startLeft + (e.clientX ?? 0) - startX}px`;
    win.el.style.top = `${startTop + (e.clientY ?? 0) - startY}px`;
    moved = true;
    refreshGuideFor(svg, root, win);
    handlers.onMove?.();
  };
  const up = (): void => {
    document.removeEventListener("pointermove", move);
    document.removeEventListener("pointerup", up);
    // 拖拽后并不强制回夹：仅在移动中遮挡锚点由 onMove 轻推。
    void moved;
    handlers.setPanning(false);
  };
  document.addEventListener("pointermove", move);
  document.addEventListener("pointerup", up);
}

/** 窗口内一次性绑定：入窗取消关闭、点击钉住/关闭、标题栏拖拽、置顶。 */
export function bindWindowEl(
  svg: SVGSVGElement,
  root: HTMLElement,
  win: GuideWin,
  handlers: WinHandlers,
): void {
  win.el.addEventListener("pointerenter", handlers.cancelClose);
  win.el.addEventListener("pointerleave", handlers.scheduleClose);
  win.el.addEventListener("click", (ev) => {
    const target = ev.target as Element;
    if (target.closest(".insp-close")) {
      ev.stopPropagation();
      handlers.close();
      return;
    }
    if (target.closest(".open-whole-edge")) {
      ev.stopPropagation();
      handlers.openWholeEdge?.();
      return;
    }
    if (target.closest(".pin-btn")) {
      ev.stopPropagation();
      handlers.togglePin();
      return;
    }
    ev.stopPropagation();
  });
  win.el.addEventListener("pointerdown", (ev) => {
    handlers.bringFront();
    const target = ev.target as Element;
    if (target.closest("button")) return;
    if (target.closest(".insp-head")) startDrag(svg, root, win, ev as PointerEvent, handlers);
  });
}
