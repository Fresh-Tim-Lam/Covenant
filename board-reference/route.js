/* 连线路由：垂直插入 stub、正交路径、全局段冲突偏移。 */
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
  function endpoint(rec, board) {
    if (!rec) return { p: { x: 0, y: 0 }, side: null };
    if (rec.attached_object && rec.attached_object.id) {
      const n = BR.data.get(rec.attached_object.id);
      if (n) { const side = rec.attached_object.snap_to || "right"; return { p: BR.anchor.point(BR.data.worldOf(n), side, rec.attached_object.position), side }; }
    }
    if (rec.position) return { p: { x: Number(rec.position.x) || 0, y: Number(rec.position.y) || 0 }, side: null };
    return { p: { x: 0, y: 0 }, side: null };
  }
  function core(s, e, shape, offset) {
    const dx = Math.abs(e.x - s.x), dy = Math.abs(e.y - s.y), mx = (s.x + e.x) / 2, my = (s.y + e.y) / 2;
    const horizontalFirst = dx >= dy;
    if (shape === "polyline") return horizontalFirst ? [s, { x: e.x, y: s.y }, e] : [s, { x: s.x, y: e.y }, e];
    if (offset && horizontalFirst) return [s, { x: mx + offset, y: s.y }, { x: mx + offset, y: e.y + offset }, { x: e.x, y: e.y + offset }, e];
    if (offset) return [s, { x: s.x, y: my + offset }, { x: e.x + offset, y: my + offset }, { x: e.x + offset, y: e.y }, e];
    if (horizontalFirst) return [s, { x: mx + offset, y: s.y }, { x: mx + offset, y: e.y }, e];
    return [s, { x: s.x, y: my + offset }, { x: e.x, y: my + offset }, e];
  }
  function path(start, end, shape, turns, startSide, endSide, stub, offset) {
    const ns = normal(startSide), ne = normal(endSide), len = stub == null ? STUB : stub;
    const s2 = ns ? { x: start.x + ns.x * len, y: start.y + ns.y * len } : start;
    const e2 = ne ? { x: end.x + ne.x * len, y: end.y + ne.y * len } : end;
    const out = [];
    push(out, start); push(out, s2);
    const ortho = shape === "curve" ? "right_angled_polyline" : shape;
    core(s2, e2, ortho, offset || 0).forEach((p) => push(out, p));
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
  function build(n, board, offset) {
    const c = n.connector || {}, a = endpoint(c.start, board), b = endpoint(c.end, board);
    return path(a.p, b.p, c.shape || "straight", c.turning_point, a.side, b.side, STUB, offset);
  }
  function segs(points) {
    const out = [];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i];
      if (Math.hypot(b.x - a.x, b.y - a.y) > 0.5) out.push({ a, b, h: Math.abs(a.y - b.y) < 0.75, v: Math.abs(a.x - b.x) < 0.75 });
    }
    return out;
  }
  function overlap(x, y) {
    if (x.h && y.h && Math.abs(x.a.y - y.a.y) < 0.75) return Math.min(Math.max(x.a.x, x.b.x), Math.max(y.a.x, y.b.x)) - Math.max(Math.min(x.a.x, x.b.x), Math.min(y.a.x, y.b.x)) > 1;
    if (x.v && y.v && Math.abs(x.a.x - y.a.x) < 0.75) return Math.min(Math.max(x.a.y, x.b.y), Math.max(y.a.y, y.b.y)) - Math.max(Math.min(x.a.y, x.b.y), Math.min(y.a.y, y.b.y)) > 1;
    return false;
  }
  function clash(p, q) { return segs(p.points).some((a) => segs(q.points).some((b) => overlap(a, b))); }
  function layout(board) {
    const cs = board.nodes.filter((n) => n.type === "connector");
    const offs = cs.map((n) => pairOffset(n, board));
    for (let iter = 0; iter < 12; iter++) {
      const ps = cs.map((n, i) => build(n, board, offs[i]));
      let hit = -1;
      for (let i = 0; i < ps.length && hit < 0; i++) for (let j = i + 1; j < ps.length; j++) if (clash(ps[i], ps[j])) { hit = j; break; }
      if (hit < 0) break;
      offs[hit] += GAP;
    }
    return new Map(cs.map((n, i) => [n.id, offs[i]]));
  }
  function offsets(board) {
    if (!board.__routeOffsets) board.__routeOffsets = layout(board);
    return board.__routeOffsets;
  }
  function offsetFor(n, board) { return offsets(board).get(n.id) || 0; }
  function avoidOffset(board, start, end, shape, startSide, endSide) {
    const existing = board.nodes.filter((n) => n.type === "connector").map((n) => build(n, board, offsetFor(n, board)));
    for (let off = 0; off < 100; off += GAP) {
      const p = path(start, end, shape, [], startSide, endSide, STUB, off);
      if (!existing.some((q) => clash(p, q))) return off;
    }
    return 0;
  }
  BR.route = { path, d, pairOffset, offsetFor, layout, avoidOffset, STUB, GAP };
})();
