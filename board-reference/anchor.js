/* 连线独立锚点：边内 0–1 位置、最近边吸附、同元素多线错开。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const clamp = (v) => Math.max(0.04, Math.min(0.96, v));
  function bboxPoint(n, side, p) {
    const w = n.width, h = n.height;
    if (side === "top") return { x: n.x + w * p, y: n.y };
    if (side === "bottom") return { x: n.x + w * p, y: n.y + h };
    if (side === "right") return { x: n.x + w, y: n.y + h * p };
    return { x: n.x, y: n.y + h * p };
  }
  function polygon(n, kind) {
    const x = n.x, y = n.y, w = n.width, h = n.height, cx = x + w / 2, cy = y + h / 2;
    if (BR.shapes && BR.shapes.polygon) { const p = BR.shapes.polygon(kind, x, y, w, h); if (p) return p; }
    if (kind === "diamond") return [{ x: cx, y }, { x: x + w, y: cy }, { x: cx, y: y + h }, { x, y: cy }];
    if (kind === "triangle") return [{ x: cx, y }, { x: x + w, y: y + h }, { x, y: y + h }];
    if (kind === "hexagon") { const k = w * 0.25; return [{ x: x + k, y }, { x: x + w - k, y }, { x: x + w, y: cy }, { x: x + w - k, y: y + h }, { x: x + k, y: y + h }, { x, y: cy }]; }
    if (kind === "star") {
      const out = [];
      for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, k = i % 2 ? 0.42 : 1; out.push({ x: cx + Math.cos(a) * (w / 2) * k, y: cy + Math.sin(a) * (h / 2) * k }); }
      return out;
    }
    return null;
  }
  function boundary(n) {
    const kind = n.type === "composite_shape" && n.composite_shape ? n.composite_shape.type : "rect";
    const pts = polygon(n, kind);
    if (pts) return { kind: "polygon", shape: kind, points: pts };
    if (kind === "ellipse") return { kind: "ellipse", shape: kind, cx: n.x + n.width / 2, cy: n.y + n.height / 2, a: n.width / 2, b: n.height / 2 };
    return { kind: "rect", shape: kind, x: n.x, y: n.y, w: n.width, h: n.height };
  }
  function point(n, side, position) {
    const p = clamp(Number(position == null ? 0.5 : position));
    const P = bboxPoint(n, side, p), b = boundary(n), C = { x: n.x + n.width / 2, y: n.y + n.height / 2 };
    if (b.kind === "rect") return P;
    if (b.kind === "ellipse") {
      const dx = P.x - C.x, dy = P.y - C.y, k = 1 / Math.hypot(dx / b.a, dy / b.b);
      return { x: C.x + dx * k, y: C.y + dy * k };
    }
    const rx = P.x - C.x, ry = P.y - C.y;
    if (!rx && !ry) return P;
    let best = null, bt = Infinity;
    for (let i = 0; i < b.points.length; i++) {
      const A = b.points[i], B = b.points[(i + 1) % b.points.length];
      const ex = B.x - A.x, ey = B.y - A.y, D = ex * ry - rx * ey;
      if (Math.abs(D) < 1e-9) continue;
      const t = (-(A.x - C.x) * ey + ex * (A.y - C.y)) / D;
      const u = (rx * (A.y - C.y) - ry * (A.x - C.x)) / D;
      if (t > 0 && t < bt && u >= -1e-6 && u <= 1 + 1e-6) { bt = t; best = { x: C.x + rx * t, y: C.y + ry * t }; }
    }
    return best || P;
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
      const len = side === "left" || side === "right" ? n.height : n.width;
      const cap = Math.max(1, Math.floor((len * 0.92) / 12) + 1);
      const list = groups[side];
      if (list.length > cap) {
        const extra = list.splice(cap);
        const others = ["top", "right", "bottom", "left"].filter((s) => s !== side);
        extra.forEach((at) => {
          const target = others.find((s) => groups[s].length < Math.max(1, Math.floor(((s === "left" || s === "right" ? n.height : n.width) * 0.92) / 12) + 1));
          if (target) { at.snap_to = target; at.position = 0.5; groups[target].push(at); }
          else { at.snap_to = side; list.push(at); }
        });
      }
    });
    Object.keys(groups).forEach((side) => {
      const list = groups[side];
      list.forEach((x) => { if (!Number.isFinite(Number(x.position))) x.position = 0.5; });
      list.sort((a, b) => Number(a.position) - Number(b.position));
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
  function spreadAll() {
    if (!BR.data.board) return;
    const ids = new Set();
    BR.data.board.nodes.filter((x) => x.type === "connector").forEach((c) => ["start", "end"].forEach((k) => { const at = c.connector && c.connector[k] && c.connector[k].attached_object; if (at && at.id) ids.add(at.id); }));
    ids.forEach((id) => spread(id));
  }
  function segmentDist(p, a, b) {
    const dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy;
    const t = len ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len)) : 0;
    return Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
  }
  function distanceToBoundary(n, p) {
    const b = boundary(n);
    if (b.kind === "polygon") return b.points.reduce((m, a, i) => Math.min(m, segmentDist(p, a, b.points[(i + 1) % b.points.length])), Infinity);
    if (b.kind === "ellipse") {
      const dx = p.x - b.cx, dy = p.y - b.cy, r = Math.hypot(dx / b.a, dy / b.b);
      return r ? Math.hypot(p.x - (b.cx + dx / r), p.y - (b.cy + dy / r)) : Math.min(b.a, b.b);
    }
    return Math.min(Math.abs(p.x - b.x), Math.abs(p.x - b.x - b.w), Math.abs(p.y - b.y), Math.abs(p.y - b.y - b.h));
  }
  function allocate(n, screenPoint) {
    const sides = ["top", "right", "bottom", "left"];
    const normals = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
    const cx = n.x + n.width / 2, cy = n.y + n.height / 2;
    const dx = screenPoint.x - cx, dy = screenPoint.y - cy, len = Math.hypot(dx, dy) || 1, d = { x: dx / len, y: dy / len };
    const occ = {};
    sides.forEach((s) => { occ[s] = []; });
    BR.data.board.nodes.filter((x) => x.type === "connector" && x.connector).forEach((x) => {
      ["start", "end"].forEach((k) => {
        const r = x.connector[k];
        if (r && r.attached_object && r.attached_object.id === n.id && r.attached_object.snap_to) occ[r.attached_object.snap_to].push(Number(r.attached_object.position) || 0.5);
      });
    });
    const cands = sides.map((side, i) => {
      const cos = normals[side].x * d.x + normals[side].y * d.y;
      return { side, i, cos, front: cos >= 0.25, count: occ[side].length };
    }).sort((a, b) => (a.front === b.front ? 0 : a.front ? -1 : 1) || a.count - b.count || b.cos - a.cos || a.i - b.i);
    const side = cands[0].side, positions = occ[side].slice().sort((a, b) => a - b);
    const pts = [0.04].concat(positions, [0.96]);
    let best = { w: -1, mid: 0.5 };
    for (let i = 1; i < pts.length; i++) { const w = pts[i] - pts[i - 1]; if (w > best.w) best = { w, mid: (pts[i] + pts[i - 1]) / 2 }; }
    const position = Math.max(0.04, Math.min(0.96, Math.round(best.mid * 1000) / 1000));
    return { side, position };
  }
  BR.anchor = { point, nearest, spread, spreadAll, boundary, distanceToBoundary, allocate };
})();
