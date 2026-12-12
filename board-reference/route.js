/* 连线路由：垂直插入 stub、正交路径、自环、绕障、全局段冲突偏移。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const STUB = 20, GAP = 10, LOOP = 30, DET = 24, MIN_GAP = 8;
  const OBSTACLE = { composite_shape: 1, text_shape: 1, sticky_note: 1, paint: 1 };
  function normal(side) {
    if (side === "top") return { x: 0, y: -1 };
    if (side === "bottom") return { x: 0, y: 1 };
    if (side === "left") return { x: -1, y: 0 };
    if (side === "right") return { x: 1, y: 0 };
    return null;
  }
  function push(out, p) { const l = out[out.length - 1]; if (!l || Math.abs(l.x - p.x) > 0.01 || Math.abs(l.y - p.y) > 0.01) out.push(p); }
  const resolving = new Set();
  function segDirAt(points, u) {
    if (!Array.isArray(points) || points.length < 2) return null;
    let total = 0; for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    let target = Math.max(0, Math.min(1, Number(u) || 0)) * total, acc = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + len >= target - 0.001 || i === points.length - 1) return Math.abs(b.x - a.x) >= Math.abs(b.y - a.y) ? "h" : "v";
      acc += len;
    }
    return null;
  }
  function resolveEndpoint(rec, board, seen) {
    if (!rec) return { p: { x: 0, y: 0 }, side: null, id: null };
    if (rec.attached_object && rec.attached_object.id) {
      const n = (board && board.nodes ? board.nodes.find((x) => x.id === rec.attached_object.id) : null) || BR.data.get(rec.attached_object.id);
      if (n) { const side = rec.attached_object.snap_to || "right"; return { p: BR.anchor.point(BR.data.worldOf(n), side, rec.attached_object.position), side, id: n.id }; }
    }
    if (rec.seg_ref && BR.render && BR.route) {
      const host = board && board.nodes ? board.nodes.find((x) => x.id === rec.seg_ref.connector_id) : BR.data.get(rec.seg_ref.connector_id);
      const key = host && host.id;
      if (host && !resolving.has(key) && !(seen && seen.has(key))) {
        const active = seen || resolving;
        active.add(key);
        try { const g = BR.render.connectorGeometry(host, board, undefined, 0, false); const pt = BR.route.polylinePointAt(g.points, rec.seg_ref.u); if (pt) return { p: pt, side: null, id: null, segDir: segDirAt(g.points, rec.seg_ref.u) }; } finally { active.delete(key); }
      }
    }
    if (rec.position) return { p: { x: Number(rec.position.x) || 0, y: Number(rec.position.y) || 0 }, side: null, id: null };
    return { p: { x: 0, y: 0 }, side: null, id: null };
  }
  function endpoint(rec, board, seen) { return resolveEndpoint(rec, board, seen); }
  function core(s, e, shape, offset) {
    const dx = Math.abs(e.x - s.x), dy = Math.abs(e.y - s.y), mx = (s.x + e.x) / 2, my = (s.y + e.y) / 2;
    const horizontalFirst = dx >= dy;
    if (shape === "polyline") return horizontalFirst ? [s, { x: e.x, y: s.y }, e] : [s, { x: s.x, y: e.y }, e];
    if (offset && Math.abs(dx) > 1 && Math.abs(dy) <= 1) return [s, { x: mx + offset, y: s.y }, { x: mx + offset, y: e.y }, e];
    if (offset) return [s, { x: s.x, y: my + offset }, { x: e.x + offset, y: my + offset }, { x: e.x + offset, y: e.y }, e];
    if (offset && horizontalFirst) return [s, { x: mx + offset, y: s.y }, { x: mx + offset, y: e.y }, e];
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
  function clearPath(start, end, shape, startSide, endSide, offset, board, ignore, stub) {
    const ns = normal(startSide), ne = normal(endSide), len0 = stub == null ? STUB : stub;
    const s2 = ns ? { x: start.x + ns.x * len0, y: start.y + ns.y * len0 } : start;
    const e2 = ne ? { x: end.x + ne.x * len0, y: end.y + ne.y * len0 } : end;
    const obs = boxes(board, ignore), ortho = shape === "curve" ? "right_angled_polyline" : shape;
    const base = assemble(start, end, startSide, endSide, core(s2, e2, ortho, offset || 0), len0);
    if (!obs.some((b) => hits(base.points, b)) && !uturn(base.points)) return noUturn(base);
    const cores = [];
    const pref = [];
    if (offset) {
      const d = DET + Math.abs(offset);
      if (endSide === "left" || endSide === "right") pref.push([s2, { x: endSide === "left" ? e2.x - d : e2.x + d, y: s2.y }, { x: endSide === "left" ? e2.x - d : e2.x + d, y: e2.y }, e2]);
      if (endSide === "top" || endSide === "bottom") pref.push([s2, { x: s2.x, y: endSide === "top" ? e2.y - d : e2.y + d }, { x: e2.x, y: endSide === "top" ? e2.y - d : e2.y + d }, e2]);
    }
    const sh = offset || 0;
    const ax = endSide === "left" ? e2.x - DET : endSide === "right" ? e2.x + DET : null;
    const ay = endSide === "top" ? e2.y - DET : endSide === "bottom" ? e2.y + DET : null;
    obs.forEach((b) => {
      [b.y - DET + sh, b.y + b.h + DET + sh].forEach((y) => { if (ax != null) cores.push([s2, { x: s2.x, y }, { x: ax, y }, { x: ax, y: e2.y }, e2]); else cores.push([s2, { x: s2.x, y }, { x: e2.x, y }, e2]); });
      [b.x - DET + sh, b.x + b.w + DET + sh].forEach((x) => { if (ay != null) cores.push([s2, { x, y: s2.y }, { x, y: ay }, { x: e2.x, y: ay }, e2]); else cores.push([s2, { x, y: s2.y }, { x, y: e2.y }, e2]); });
    });
    const preferred = pref.map((pts) => assemble(start, end, startSide, endSide, pts, len0));
    const prefClear = preferred.find((p) => !obs.some((b) => hits(p.points, b)) && !uturn(p.points));
    if (prefClear) return noUturn(prefClear);
    const paths = cores.map((pts) => assemble(start, end, startSide, endSide, pts, len0));
    let clear = paths.filter((p) => !obs.some((b) => hits(p.points, b)) && !uturn(p.points));
    if (!clear.length && obs.length) {
      const xs = obs.flatMap((b) => [b.x, b.x + b.w]), ys = obs.flatMap((b) => [b.y, b.y + b.h]);
      const oL = Math.min(...xs) - DET * 2, oR = Math.max(...xs) + DET * 2, oT = Math.min(...ys) - DET * 2, oB = Math.max(...ys) + DET * 2;
      const [sx, sy] = [s2.x, s2.y], [ex, ey] = [e2.x, e2.y];
      const outer = [
        [s2, { x: sx, y: oT }, { x: ex, y: oT }, e2],
        [s2, { x: sx, y: oB }, { x: ex, y: oB }, e2],
        [s2, { x: oL, y: sy }, { x: oL, y: ey }, e2],
        [s2, { x: oR, y: sy }, { x: oR, y: ey }, e2],
        [s2, { x: sx, y: oT }, { x: oL, y: oT }, { x: oL, y: ey }, e2],
        [s2, { x: sx, y: oT }, { x: oR, y: oT }, { x: oR, y: ey }, e2],
        [s2, { x: sx, y: oB }, { x: oL, y: oB }, { x: oL, y: ey }, e2],
        [s2, { x: sx, y: oB }, { x: oR, y: oB }, { x: oR, y: ey }, e2]
      ].map((pts) => assemble(start, end, startSide, endSide, pts, len0)).filter((p) => !obs.some((b) => hits(p.points, b)) && !uturn(p.points));
      clear = outer;
    }
    clear.sort((a, b) => a.points.length - b.points.length || Math.hypot(b.e.x - b.s.x, b.e.y - b.s.y) - Math.hypot(a.e.x - a.s.x, a.e.y - a.s.y));
    return noUturn(clear[0] || preferred.find((p) => !uturn(p.points)) || paths.find((p) => !uturn(p.points)) || base);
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
  function build(n, board, offset, resolved) {
    const c = n.connector || {}, a = (resolved && resolved.a) || endpoint(c.start, board), b = (resolved && resolved.b) || endpoint(c.end, board);
    const turns = Array.isArray(c.turning_point) ? c.turning_point : [];
    if (turns.length) {
      const raw = [a.p].concat(turns.map((t) => ({ x: Number(t.x) || 0, y: Number(t.y) || 0 })), [b.p]);
      const pts = [raw[0]];
      for (let i = 1; i < raw.length; i++) {
        const prev = pts[pts.length - 1], q = raw[i];
        if (Math.abs(prev.x - q.x) > 0.01 && Math.abs(prev.y - q.y) > 0.01) pts.push({ x: q.x, y: prev.y });
        if (Math.abs(pts[pts.length - 1].x - q.x) > 0.01 || Math.abs(pts[pts.length - 1].y - q.y) > 0.01) pts.push(q);
      }
      return { d: `M${pts.map((p) => `${p.x},${p.y}`).join(" L")}`, points: pts, s: a.p, e: b.p };
    }
    if (a.id && a.id === b.id && a.side && b.side) {
      const node = BR.data.worldOf(BR.data.get(a.id));
      let p = selfPath(node, a.p, b.p, a.side, b.side, offset);
      const others = boxes(board, [a.id]);
      for (let k = 0; k < 4 && (others.some((box) => hits(p.points, box)) || uturn(p.points)); k++) p = selfPath(node, a.p, b.p, a.side, b.side, (offset || 0) + DET * (k + 1));
      if (others.some((box) => hits(p.points, box))) {
        const alt = clearPath(a.p, b.p, "right_angled_polyline", a.side, b.side, offset, board, [], 0);
        if (!boxes(board, []).some((box) => hits(alt.points, box))) return alt;
      }
      return p;
    }
    const sidesOf = (ep, other) => {
      if (ep.segDir === "h") { const pref = other.p.y >= ep.p.y ? "bottom" : "top"; return [pref, pref === "top" ? "bottom" : "top"]; }
      if (ep.segDir === "v") { const pref = other.p.x >= ep.p.x ? "right" : "left"; return [pref, pref === "left" ? "right" : "left"]; }
      return [ep.side || null];
    };
    const ss = sidesOf(a, b), es = sidesOf(b, a), ignore = [a.id, b.id].filter(Boolean), obs = boxes(board, ignore);
    let best = null, bestScore = 1e9;
    for (const s0 of ss) for (const e0 of es) {
      const p = clearPath(a.p, b.p, c.shape || "straight", s0, e0, offset, board, ignore);
      const bad = obs.some((box) => hits(p.points, box));
      const score = (bad ? 1000 : 0) + p.points.length;
      if (score < bestScore) { best = p; bestScore = score; }
    }
    return best || clearPath(a.p, b.p, c.shape || "straight", a.side, b.side, offset, board, ignore);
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
  function fixUturn(points) {
    const out = [];
    for (const p of points) {
      if (out.length >= 2) {
        const a = out[out.length - 2], b = out[out.length - 1];
        const ux = b.x - a.x, uy = b.y - a.y, vx = p.x - b.x, vy = p.y - b.y;
        if ((ux || uy) && (vx || vy) && (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)) < -0.99) {
          if (Math.abs(uy) < 0.75) { const ny = b.y + (b.x > a.x ? 24 : -24); out.push({ x: b.x, y: ny }, { x: p.x, y: ny }); }
          else { const nx = b.x + (b.y > a.y ? 24 : -24); out.push({ x: nx, y: b.y }, { x: nx, y: p.y }); }
        }
      }
      out.push(p);
    }
    return out;
  }
  function noUturn(p) { if (!uturn(p.points)) return p; const points = fixUturn(p.points); return Object.assign({}, p, { points, d: `M${points.map((q) => `${q.x},${q.y}`).join(" L")}` }); }
  function ptSeg(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy;
    const t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0;
    return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
  }
  function segDistance(a, b, c, d) {
    const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
    const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
    return Math.min(ptSeg(a, c, d), ptSeg(b, c, d), ptSeg(c, a, b), ptSeg(d, a, b));
  }
  function uturn(points) {
    for (let i = 2; i < points.length; i++) {
      const a = points[i - 2], b = points[i - 1], c = points[i];
      const ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y;
      if ((ux || uy) && (vx || vy) && (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)) < -0.99) return true;
    }
    return false;
  }
  function clash(p, q) { return segs(p.points).some((a) => segs(q.points).some((b) => ((a.h && b.h) || (a.v && b.v)) && segDistance(a.a, a.b, b.a, b.b) < MIN_GAP)); }
  function layout(board) {
    const cs = board.nodes.filter((n) => n.type === "connector");
    const offs = cs.map((n) => pairOffset(n, board));
    for (let iter = 0; iter < 24; iter++) {
      const ps = cs.map((n, i) => build(n, board, offs[i]));
      let hit = -1, hitI = -1;
      for (let i = 0; i < ps.length && hit < 0; i++) for (let j = i + 1; j < ps.length; j++) if (clash(ps[i], ps[j])) { hit = j; hitI = i; break; }
      if (hit < 0) break;
      offs[hit] += GAP + 2;
      if (iter >= 8 && hitI >= 0) offs[hitI] += GAP + 2;
    }
    for (let attempt = 0; attempt < 8; attempt++) {
      const ps = cs.map((n, i) => build(n, board, offs[i]));
      let pi = -1, pj = -1;
      for (let i = 0; i < ps.length && pi < 0; i++) for (let j = i + 1; j < ps.length; j++) if (clash(ps[i], ps[j])) { pi = i; pj = j; break; }
      if (pi < 0) break;
      let fixed = false;
      for (const k of [pj, pi]) {
        for (let step = 1; step <= 40 && !fixed; step++) {
          const trial = offs[k] + step * (GAP + 2);
          const p = build(cs[k], board, trial);
          if (!ps.some((q, qi) => qi !== k && clash(p, q))) { offs[k] = trial; fixed = true; }
        }
        if (fixed) break;
      }
      if (!fixed) break;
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
  function polylineLength(points) { let total = 0; for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y); return total; }
  function polylineUAt(points, x, y) {
    if (!Array.isArray(points) || points.length < 2) return 0;
    let total = polylineLength(points), acc = 0, best = { d: Infinity, u: 0 };
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (len > 0.001) {
        const t = Math.max(0, Math.min(1, ((x - a.x) * (b.x - a.x) + (y - a.y) * (b.y - a.y)) / (len * len)));
        const px = a.x + (b.x - a.x) * t, py = a.y + (b.y - a.y) * t, d = Math.hypot(px - x, py - y);
        if (d < best.d) best = { d, u: (acc + len * t) / (total || 1) };
      }
      acc += len;
    }
    return Math.max(1e-6, Math.min(1 - 1e-6, best.u));
  }
  function polylinePointAt(points, u) {
    if (!Array.isArray(points) || points.length < 2) return null;
    const total = polylineLength(points), target = Math.max(0, Math.min(1, Number(u) || 0)) * total;
    let acc = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], len = Math.hypot(b.x - a.x, b.y - a.y);
      if (acc + len >= target || i === points.length - 1) { const t = len > 0.0001 ? (target - acc) / len : 0; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }; }
      acc += len;
    }
    return points[points.length - 1];
  }
  BR.route = { path, d, previewPath, build, pairOffset, offsetFor, layout, avoidOffset, STUB, GAP, LOOP, MIN_GAP, polylineLength, polylinePointAt, polylineUAt, resolveEndpoint, endpoint };
})();
