/* 连线路由：垂直插入 stub、正交路径、自环、绕障、全局段冲突偏移。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const STUB = 20, GAP = 10, LOOP = 30, DET = 24;
  const OBSTACLE = { composite_shape: 1, text_shape: 1, sticky_note: 1, paint: 1 };
  function normal(side) {
    if (side === "top") return { x: 0, y: -1 };
    if (side === "bottom") return { x: 0, y: 1 };
    if (side === "left") return { x: -1, y: 0 };
    if (side === "right") return { x: 1, y: 0 };
    return null;
  }
  function push(out, p) { const l = out[out.length - 1]; if (!l || Math.abs(l.x - p.x) > 0.01 || Math.abs(l.y - p.y) > 0.01) out.push(p); }
  function endpoint(rec, board) {
    if (!rec) return { p: { x: 0, y: 0 }, side: null, id: null };
    if (rec.attached_object && rec.attached_object.id) {
      const n = BR.data.get(rec.attached_object.id);
      if (n) { const side = rec.attached_object.snap_to || "right"; return { p: BR.anchor.point(BR.data.worldOf(n), side, rec.attached_object.position), side, id: n.id }; }
    }
    if (rec.position) return { p: { x: Number(rec.position.x) || 0, y: Number(rec.position.y) || 0 }, side: null, id: null };
    return { p: { x: 0, y: 0 }, side: null, id: null };
  }
  function core(s, e, shape, offset) {
    const dx = Math.abs(e.x - s.x), dy = Math.abs(e.y - s.y), mx = (s.x + e.x) / 2, my = (s.y + e.y) / 2;
    const horizontalFirst = dx >= dy;
    if (shape === "polyline") return horizontalFirst ? [s, { x: e.x, y: s.y }, e] : [s, { x: s.x, y: e.y }, e];
    if (offset && horizontalFirst) return [s, { x: mx + offset, y: s.y }, { x: mx + offset, y: e.y + offset }, { x: e.x, y: e.y + offset }, e];
    if (offset) return [s, { x: s.x, y: my + offset }, { x: e.x + offset, y: my + offset }, { x: e.x + offset, y: e.y }, e];
    if (horizontalFirst) return [s, { x: mx, y: s.y }, { x: mx, y: e.y }, e];
    return [s, { x: s.x, y: my }, { x: e.x, y: my }, e];
  }
  function assemble(start, end, startSide, endSide, pts, stub) {
    const ns = normal(startSide), ne = normal(endSide), len = stub == null ? STUB : stub;
    const s2 = ns ? { x: start.x + ns.x * len, y: start.y + ns.y * len } : start;
    const e2 = ne ? { x: end.x + ne.x * len, y: end.y + ne.y * len } : end;
    const out = [];
    push(out, start); push(out, s2);
    pts.forEach((p) => push(out, p));
    if (Math.hypot(e2.x - end.x, e2.y - end.y) > .1) push(out, e2);
    push(out, end);
    return { d: `M${out.map((p) => `${p.x},${p.y}`).join(" L")}`, points: out, s: start, e: end };
  }
  function path(start, end, shape, turns, startSide, endSide, stub, offset) {
    const ns = normal(startSide), ne = normal(endSide), len = stub == null ? STUB : stub;
    const s2 = ns ? { x: start.x + ns.x * len, y: start.y + ns.y * len } : start;
    const e2 = ne ? { x: end.x + ne.x * len, y: end.y + ne.y * len } : end;
    return assemble(start, end, startSide, endSide, core(s2, e2, shape === "curve" ? "right_angled_polyline" : shape, offset || 0), stub);
  }
  function d(start, end, shape, turns, startSide, endSide, stub, offset) { return path(start, end, shape, turns, startSide, endSide, stub, offset).d; }
  function selfPath(node, start, end, startSide, endSide, offset) {
    const margin = LOOP + Math.abs(offset || 0);
    const x1 = node.x - margin, y1 = node.y - margin, x2 = node.x + node.width + margin, y2 = node.y + node.height + margin;
    const outer = (p, side) => (side === "top" ? { x: p.x, y: y1 } : side === "bottom" ? { x: p.x, y: y2 } : side === "left" ? { x: x1, y: p.y } : { x: x2, y: p.y });
    const edge = (side) => (side === "top" ? 0 : side === "right" ? 1 : side === "bottom" ? 2 : 3);
    const corners = [{ x: x1, y: y1 }, { x: x2, y: y1 }, { x: x2, y: y2 }, { x: x1, y: y2 }];
    const ns = normal(startSide), ne = normal(endSide), sOut = outer(start, startSide), eOut = outer(end, endSide);
    const s2 = { x: start.x + ns.x * STUB, y: start.y + ns.y * STUB }, e2 = { x: end.x + ne.x * STUB, y: end.y + ne.y * STUB };
    const out = [];
    push(out, start); push(out, s2); push(out, sOut);
    const es = edge(startSide), ee = edge(endSide), steps = (ee - es + 4) % 4;
    if (steps === 0 && Math.abs(sOut.x - eOut.x) < 1 && Math.abs(sOut.y - eOut.y) < 1) for (let k = 1; k <= 4; k++) push(out, corners[(es + k) % 4]);
    else for (let k = 1; k <= steps; k++) push(out, corners[(es + k) % 4]);
    push(out, eOut); push(out, e2); push(out, end);
    return { d: `M${out.map((p) => `${p.x},${p.y}`).join(" L")}`, points: out, s: start, e: end, self: true };
  }
  function boxOf(n) { const w = BR.data.worldOf(n); return { x: w.x, y: w.y, w: w.width, h: w.height, id: w.id, type: w.type }; }
  function boxes(board, ignore) {
    if (!board) return [];
    return board.nodes.filter((n) => OBSTACLE[n.type] && !(ignore || []).includes(n.id)).map(boxOf);
  }
  function hits(points, b) {
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], z = points[i];
      if (Math.abs(a.y - z.y) < 0.75 && a.y > b.y + 1 && a.y < b.y + b.h - 1 && Math.min(Math.max(a.x, z.x), b.x + b.w - 1) - Math.max(Math.min(a.x, z.x), b.x + 1) > 1) return true;
      if (Math.abs(a.x - z.x) < 0.75 && a.x > b.x + 1 && a.x < b.x + b.w - 1 && Math.min(Math.max(a.y, z.y), b.y + b.h - 1) - Math.max(Math.min(a.y, z.y), b.y + 1) > 1) return true;
    }
    return false;
  }
  function clearPath(start, end, shape, startSide, endSide, offset, board, ignore) {
    const ns = normal(startSide), ne = normal(endSide);
    const s2 = ns ? { x: start.x + ns.x * STUB, y: start.y + ns.y * STUB } : start;
    const e2 = ne ? { x: end.x + ne.x * STUB, y: end.y + ne.y * STUB } : end;
    const obs = boxes(board, ignore), ortho = shape === "curve" ? "right_angled_polyline" : shape;
    const base = assemble(start, end, startSide, endSide, core(s2, e2, ortho, offset || 0));
    if (!obs.some((b) => hits(base.points, b))) return base;
    const cores = [];
    const pref = [];
    if (offset) {
      const d = DET + Math.abs(offset);
      if (endSide === "left" || endSide === "right") pref.push([s2, { x: endSide === "left" ? e2.x - d : e2.x + d, y: s2.y }, { x: endSide === "left" ? e2.x - d : e2.x + d, y: e2.y }, e2]);
      if (endSide === "top" || endSide === "bottom") pref.push([s2, { x: s2.x, y: endSide === "top" ? e2.y - d : e2.y + d }, { x: e2.x, y: endSide === "top" ? e2.y - d : e2.y + d }, e2]);
    }
    obs.forEach((b) => {
      [b.y - DET, b.y + b.h + DET].forEach((y) => cores.push([s2, { x: s2.x, y }, { x: e2.x, y }, e2]));
      [b.x - DET, b.x + b.w + DET].forEach((x) => cores.push([s2, { x, y: s2.y }, { x, y: e2.y }, e2]));
    });
    const preferred = pref.map((pts) => assemble(start, end, startSide, endSide, pts));
    const prefClear = preferred.find((p) => !obs.some((b) => hits(p.points, b)));
    if (prefClear) return prefClear;
    const paths = cores.map((pts) => assemble(start, end, startSide, endSide, pts));
    const clear = paths.filter((p) => !obs.some((b) => hits(p.points, b)));
    clear.sort((a, b) => a.points.length - b.points.length || Math.hypot(b.e.x - b.s.x, b.e.y - b.s.y) - Math.hypot(a.e.x - a.s.x, a.e.y - a.s.y));
    return clear[0] || preferred[0] || paths[0] || base;
  }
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
    if (a.id && a.id === b.id && a.side && b.side) {
      const node = BR.data.worldOf(BR.data.get(a.id));
      let p = selfPath(node, a.p, b.p, a.side, b.side, offset);
      for (let k = 0; k < 4 && boxes(board, [a.id]).some((box) => hits(p.points, box)); k++) p = selfPath(node, a.p, b.p, a.side, b.side, (offset || 0) + DET * (k + 1));
      return p;
    }
    return clearPath(a.p, b.p, c.shape || "straight", a.side, b.side, offset, board, [a.id, b.id].filter(Boolean));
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
  function previewPath(start, end, shape, startSide, endSide, offset, board, ignore) {
    return clearPath(start, end, shape, startSide, endSide, offset, board, ignore);
  }
  function avoidOffset(board, start, end, shape, startSide, endSide, ignore) {
    const existing = board.nodes.filter((n) => n.type === "connector").map((n) => build(n, board, offsetFor(n, board)));
    for (let off = 0; off < 100; off += GAP) {
      const p = previewPath(start, end, shape, startSide, endSide, off, board, ignore);
      if (!existing.some((q) => clash(p, q))) return off;
    }
    return 0;
  }
  BR.route = { path, d, previewPath, build, pairOffset, offsetFor, layout, avoidOffset, STUB, GAP, LOOP };
})();
