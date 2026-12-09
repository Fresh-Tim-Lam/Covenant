/** IC-1 画布常量与纯文本辅助。 */
export const MIN_SCALE = 0.05;
export const MAX_SCALE = 8;
export const CANVAS_OVERLAY =
  ".cvn-win, #cvn-canvas-bar, .cvn-editor-bar, .cvn-editor-dialog, .cvn-editor-backdrop, #cvn-ann-dialog, #cvn-legend, #cvn-ann-add";
export const clampScale = (n: number): number => Math.max(MIN_SCALE, Math.min(MAX_SCALE, n));
export const pointerToken = (s: string): string => s.replace(/~/g, "~0").replace(/\//g, "~1");
export const cssEscape = (s: string): string => s.replace(/["\\]/g, "\\$&");
