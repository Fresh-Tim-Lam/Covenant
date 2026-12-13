import type { BoardNode, SceneStore, Theme } from "../types.js";
import { DEFAULT_THEME } from "../types.js";
import { buildPath } from "../geometry/route.js";
import { polylineLength } from "../geometry/geometry.js";
export const LAYERS = ["sections", "fragments", "branches", "connectors", "nodes", "overlay"] as const;
export type LayerName = (typeof LAYERS)[number];
export interface Renderer {
  readonly root: SVGSVGElement;
  readonly layers: Record<LayerName, SVGGElement>;
  mount(): void;
  draw(scene: SceneStore, selection?: ReadonlySet<string>): void;
  invalidate(): void;
  renderNow(scene: SceneStore, selection?: ReadonlySet<string>): void;
  setTheme(theme: Partial<Theme>): void;
  destroy(): void;
}
const SVG_NS = "http://www.w3.org/2000/svg";
export function createRenderer(root: SVGSVGElement, theme: Theme = DEFAULT_THEME): Renderer {
  const doc = root.ownerDocument;
  const layers = {} as Record<LayerName, SVGGElement>;
  let mounted = false; let dirty = true; let current: { scene: SceneStore; selection?: ReadonlySet<string> } | null = null;
  let activeTheme = { ...theme };
  const make = <K extends keyof SVGElementTagNameMap>(tag: K): SVGElementTagNameMap[K] => doc.createElementNS(SVG_NS, tag);
  const mount = () => {
    if (mounted) return;
    for (const name of LAYERS) {
      const g = make("g"); g.setAttribute("data-layer", name); root.appendChild(g); layers[name] = g;
    }
    mounted = true;
  };
  const node = (n: BoardNode, selected: boolean): SVGGElement => {
    const g = make("g"); g.setAttribute("data-node-id", n.id); g.setAttribute("data-node-type", n.type);
    if (selected) g.setAttribute("data-selected", "true");
    const w = n.width, h = n.height;
    if (n.parent_id) { const scene = current?.scene; const p = scene?.get(n.parent_id); if (p && scene) { const pw = scene.worldOf(p); g.setAttribute("transform", `translate(${pw.x},${pw.y})`); } }
    if (n.type === "connector") return g;
    if (n.type === "section" || n.type === "group") {
      const r = make("rect"); r.setAttribute("x", String(n.x)); r.setAttribute("y", String(n.y)); r.setAttribute("width", String(w)); r.setAttribute("height", String(h)); r.setAttribute("fill", n.type === "section" ? "#f8fafc" : "transparent"); r.setAttribute("stroke", activeTheme.nodeStroke); r.setAttribute("stroke-dasharray", "6 4"); g.appendChild(r);
    } else if (n.type === "paint" && n.paint) {
      const pts = n.paint.lines.map((p) => `${p.x + n.x},${p.y + n.y}`).join(" ");
      const line = make("polyline"); line.setAttribute("points", pts); line.setAttribute("fill", "none"); line.setAttribute("stroke", n.paint.color ?? "#fbbf24"); line.setAttribute("stroke-width", String(n.paint.width ?? (n.paint.type === "marker" ? 6 : 18))); line.setAttribute("opacity", n.paint.type === "highlight" ? ".45" : ".85"); g.appendChild(line);
    } else {
      const r = make("rect"); r.setAttribute("x", String(n.x)); r.setAttribute("y", String(n.y)); r.setAttribute("width", String(w)); r.setAttribute("height", String(h)); r.setAttribute("rx", "6"); r.setAttribute("fill", activeTheme.nodeFill); r.setAttribute("stroke", selected ? activeTheme.selection : activeTheme.nodeStroke); r.setAttribute("stroke-width", selected ? "2" : "1.2"); g.appendChild(r);
      if (n.text?.text) { const t = make("text"); t.setAttribute("x", String(n.x + w / 2)); t.setAttribute("y", String(n.y + h / 2 + 4)); t.setAttribute("text-anchor", "middle"); t.setAttribute("font-size", String(n.text.font_size ?? 13)); t.setAttribute("fill", activeTheme.text); t.textContent = n.text.text; g.appendChild(t); }
    }
    return g;
  };
  const edge = (n: BoardNode): SVGGElement => {
    const g = make("g"); g.setAttribute("data-edge-id", n.id);
    const c = n.connector;
    if (!c) return g;
    const start = c.start.attached_object ? attachedPoint(current!.scene, c.start.attached_object.id, c.start.position) : c.start.position;
    const end = c.end.attached_object ? attachedPoint(current!.scene, c.end.attached_object.id, c.end.position) : c.end.position;
    const path = buildPath(start, end).points; const p = make("path"); p.setAttribute("d", buildPath(start, end).d); p.setAttribute("fill", "none"); p.setAttribute("stroke", activeTheme.connector); p.setAttribute("stroke-width", "1.5"); g.appendChild(p);
    g.setAttribute("data-length", String(polylineLength(path)));
    return g;
  };
  const attachedPoint = (scene: SceneStore, id: string, fallback: { x: number; y: number }) => {
    const n = scene.get(id); if (!n) return fallback; const w = scene.worldOf(n); return { x: w.x + n.width, y: w.y + n.height / 2 };
  };
  const render = () => {
    if (!current) return; if (!mounted) mount();
    for (const name of LAYERS) layers[name].replaceChildren();
    const scene = current.scene; const sel = current.selection ?? new Set<string>();
    const nodes = scene.all();
    const put = (name: LayerName, g: SVGGElement) => layers[name].appendChild(g);
    for (const n of nodes) {
      if (n.type === "connector") put("connectors", edge(n));
      else if (n.type === "section") put("sections", node(n, sel.has(n.id)));
      else if (n.type === "combined_fragment") put("fragments", node(n, sel.has(n.id)));
      else put("nodes", node(n, sel.has(n.id)));
    }
    dirty = false;
  };
  const renderer: Renderer = {
    root, layers, mount,
    draw(scene, selection) { current = { scene, selection }; dirty = true; render(); },
    invalidate() { dirty = true; },
    renderNow(scene, selection) { current = { scene, selection }; render(); },
    setTheme(next) { activeTheme = { ...activeTheme, ...next }; dirty = true; },
    destroy() { for (const g of Object.values(layers)) g.remove(); mounted = false; current = null; },
  };
  mount();
  return renderer;
}
export function layerNames(): readonly LayerName[] { return LAYERS; }
