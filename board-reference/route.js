/* 连线路由：垂直插入 stub + 四种走线 + 同对多线平行偏移。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const STUB = 20, GAP = 10;
  function normal(side) {
    if (side === "top") return { x: 0, y: -1 };
    if (side === "bottom") return { x: 0, y: 1 };
    if (side === "left") return { x: -1, y: 0 };
    if (side === "right") return { x: 1, y: 0 };
    return null;
  }
  function push(out, p) { const l = out[out.length - 1]; if (!l || Math.abs(l.x - p.x) > 0.01 || Math.abs(l.y - p.y) > 0.01) out.push(p); }
  function core(s, e, shape, offset) {
    if (shape === "straight" && !offset) return [s, e];
    const dx = Math.abs(e.x - s.x), dy = Math.abs(e.y - s.y), mx = (s.x + e.x) / 2, my = (s.y + e.y) / 2;
    const horizontalFirst = dx >= dy;
    if (shape === "polyline") return horizontalFirst ? [s, { x: e.x, y: s.y }, e] : [s, { x: s.x, y: e.y }, e];
    if (horizontalFirst && offset && dy < 1) return [s, { x: s.x, y: s.y + offset }, { x: e.x, y: e.y + offset }, e];
    if (!horizontalFirst && offset && dx < 1) return [s, { x: s.x + offset, y: s.y }, { x: e.x + offset, y: e.y }, e];
    if (horizontalFirst) return [s, { x: mx + offset, y: s.y }, { x: mx + offset, y: e.y }, e];
    return [s, { x: s.x, y: my + offset }, { x: e.x, y: my + offset }, e];
  }
  function path(start, end, shape, turns, startSide, endSide, stub, offset) {
    const ns = normal(startSide), ne = normal(endSide), len = stub == null ? STUB : stub;
    const s2 = ns ? { x: start.x + ns.x * len, y: start.y + ns.y * len } : start;
    const e2 = ne ? { x: end.x + ne.x * len, y: end.y + ne.y * len } : end;
    const out = [];
    push(out, start); push(out, s2);
    if (shape === "curve") {
      const dx = e2.x - s2.x, dy = e2.y - s2.y, off = offset || 0;
      const c1 = { x: s2.x + dx * .45, y: s2.y + dy * .15 + off };
      const c2 = { x: e2.x - dx * .45, y: e2.y - dy * .15 + off };
      push(out, c2); push(out, e2);
      const d = `M${start.x},${start.y} L${s2.x},${s2.y} C${c1.x},${c1.y} ${c2.x},${c2.y} ${e2.x},${e2.y}` + (Math.hypot(e2.x - end.x, e2.y - end.y) > .1 ? ` L${end.x},${end.y}` : "");
      return { d, points: [...out, end], s: start, e: end };
    }
    const pts = core(s2, e2, shape, offset || 0, turns);
    pts.forEach((p) => push(out, p));
    if (Math.hypot(e2.x - end.x, e2.y - end.y) > .1) push(out, e2);
    push(out, end);
    return { d: `M${out.map((p) => `${p.x},${p.y}`).join(" L")}`, points: out, s: start, e: end };
  }
  function d(start, end, shape, turns, startSide, endSide, stub, offset) { return path(start, end, shape, turns, startSide, endSide, stub, offset).d; }
  function pairOffset(n, board) {
    const c = n.connector; if (!c || !c.start || !c.end) return 0;
    const a = c.start.attached_object, b = c.end.attached_object;
    if (!a || !b || !a.id || !b.id) return 0;
    const key = [a.id, b.id].sort().join("|");
    const list = board.nodes.filter((x) => {
      if (x.type !== "connector" || !x.connector) return false;
      const p = x.connector.start && x.connector.start.attached_object, q = x.connector.end && x.connector.end.attached_object;
      return p && q && [p.id, q.id].sort().join("|") === key;
    }).sort((x, y) => String(x.id).localeCompare(String(y.id)));
    if (list.length < 2) return 0;
    return (list.findIndex((x) => x.id === n.id) - (list.length - 1) / 2) * GAP;
  }
  BR.route = { path, d, pairOffset, STUB, GAP };
})();
