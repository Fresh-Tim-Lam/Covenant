/* 连线路由：straight / 直角折线 / 折线 / 曲线，供拖拽预览与渲染共用。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  function points(s, e, shape, turns) {
    if (shape === "right_angled_polyline") {
      if (turns && turns.length) return [s, ...turns, e];
      const horizontalFirst = Math.abs(e.x - s.x) >= Math.abs(e.y - s.y);
      const mx = (s.x + e.x) / 2, my = (s.y + e.y) / 2;
      return horizontalFirst
        ? [s, { x: mx, y: s.y }, { x: mx, y: e.y }, e]
        : [s, { x: s.x, y: my }, { x: e.x, y: my }, e];
    }
    if (shape === "polyline") return [s, { x: e.x, y: s.y }, e];
    return [s, e];
  }
  function d(s, e, shape, turns) {
    if (shape === "curve") {
      const mx = (s.x + e.x) / 2;
      return `M${s.x},${s.y} C${mx},${s.y} ${mx},${e.y} ${e.x},${e.y}`;
    }
    return `M${points(s, e, shape, turns).map((p) => `${p.x},${p.y}`).join(" L")}`;
  }
  BR.route = { points, d };
})();
