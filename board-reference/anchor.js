/* 连线独立锚点：边内 0–1 位置、最近边吸附、同元素多线错开。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const clamp = (v) => Math.max(0.04, Math.min(0.96, v));
  function point(n, side, position) {
    const p = clamp(Number(position == null ? 0.5 : position)), w = n.width, h = n.height;
    if (side === "top") return { x: n.x + w * p, y: n.y };
    if (side === "bottom") return { x: n.x + w * p, y: n.y + h };
    if (side === "right") return { x: n.x + w, y: n.y + h * p };
    return { x: n.x, y: n.y + h * p };
  }
  function nearest(n, at) {
    const dx = at.x - (n.x + n.width / 2), dy = at.y - (n.y + n.height / 2);
    const side = Math.abs(dx) >= Math.abs(dy) ? (dx >= 0 ? "right" : "left") : (dy >= 0 ? "bottom" : "top");
    let pos = side === "left" || side === "right" ? (at.y - n.y) / n.height : (at.x - n.x) / n.width;
    return { side, position: Math.round(clamp(pos) * 1000) / 1000 };
  }
  function spread(nodeId) {
    const n = BR.data.get(nodeId); if (!n || !BR.data.board) return;
    const groups = { left: [], right: [], top: [], bottom: [] };
    BR.data.board.nodes.filter((x) => x.type === "connector").forEach((c) => {
      ["start", "end"].forEach((k) => {
        const at = c.connector && c.connector[k] && c.connector[k].attached_object;
        if (at && at.id === nodeId) groups[at.snap_to || "right"].push(at);
      });
    });
    Object.keys(groups).forEach((side) => {
      const list = groups[side].filter((x) => Number.isFinite(Number(x.position))).sort((a, b) => Number(a.position) - Number(b.position));
      if (!list.length) return;
      const len = side === "left" || side === "right" ? n.height : n.width;
      const gap = 12 / Math.max(1, len);
      for (let i = 1; i < list.length; i++) {
        if (Number(list[i].position) - Number(list[i - 1].position) < gap) list[i].position = Number(list[i - 1].position) + gap;
      }
      const over = Number(list[list.length - 1].position) - 0.96;
      if (over > 0) list.forEach((x) => { x.position = Math.max(0.04, Number(x.position) - over); });
      list.forEach((x) => { x.position = Math.round(clamp(Number(x.position)) * 1000) / 1000; });
    });
  }
  BR.anchor = { point, nearest, spread };
})();
