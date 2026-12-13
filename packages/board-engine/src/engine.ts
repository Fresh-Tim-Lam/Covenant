import type { SceneStore, Theme } from "./types.js";
import { DEFAULT_THEME } from "./types.js";
import { createRenderer, type Renderer } from "./render/render-core.js";
import { createSelection, type SelectionController } from "./interaction/selection.js";
import { createViewport, type ViewportController } from "./interaction/canvas.js";
import { createConnectorTool, type ConnectorTool } from "./connector/tool.js";
import { createUndoStack, type UndoStack } from "./interaction/undo.js";
export interface BoardEngine {
  readonly scene: SceneStore;
  readonly viewport: ViewportController;
  readonly selection: SelectionController;
  readonly connector: ConnectorTool;
  readonly undo: UndoStack;
  readonly render: Renderer;
  draw(): void;
  destroy(): void;
}
export interface CreateEngineOptions {
  root: SVGSVGElement;
  scene: SceneStore;
  theme?: Theme;
  width?: number;
  height?: number;
}
export function createEngine(opts: CreateEngineOptions): BoardEngine {
  const theme = opts.theme ?? DEFAULT_THEME;
  const viewport = createViewport({ width: opts.width ?? (Number(opts.root.getAttribute("width")) || 800), height: opts.height ?? (Number(opts.root.getAttribute("height")) || 600) });
  const selection = createSelection(opts.scene);
  const renderer = createRenderer(opts.root, theme);
  const connector = createConnectorTool();
  const undo = createUndoStack(opts.scene);
  const draw = () => renderer.draw(opts.scene, selection.ids);
  draw();
  return {
    scene: opts.scene, viewport, selection, connector, undo, render: renderer, draw,
    destroy() { renderer.destroy(); },
  };
}
