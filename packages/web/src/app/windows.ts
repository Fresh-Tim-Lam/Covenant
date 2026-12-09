/** M2 悬浮窗入口：状态机 + 纯几何函数对外导出。 */
export { WindowManager, type WindowManagerOptions } from "./windows/manager";
export {
  HOVER_CLOSE_MS,
  SUPPRESS_AFTER_DRAG_MS,
  WINDOW_PALETTE,
  anchorUser,
  clampOrigin,
  followPosition,
  nearestEdgePoint,
  overlaps,
  placeAvoiding,
  polylineMidpoint,
  type Point,
  type Rect,
  type WinKind,
} from "./windows/geometry";
