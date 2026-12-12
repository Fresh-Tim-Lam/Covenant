/* 连线分段文本：段边界纯函数、段定位与文本/命中区 DOM。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  function segmentBounds(n, board) {
    const g = BR.render.connectorGeometry(n, board || BR.data.board || { nodes: [] });
    const points = g.points || [], L = BR.route.polylineLength(points);
    if (!points || points.length < 2 || L < 0.5) return { points, length: L, degenerate: true, segments: [] };
    const us = [0, 1];
    const semantic = Array.isArray(g.semantic) && g.semantic.length >= 2 ? g.semantic : points;
    semantic.slice(1, -1).forEach((v) => { const u = BR.route.polylineUAt(points, v.x, v.y); if (u > 1e-6 && u < 1 - 1e-6) us.push(u); });
    (board && board.nodes || []).forEach((m) => {
      if (m.type !== "connector" || !m.connector || m.id === n.id) return;
      ["start", "end"].forEach((k) => { const rec = m.connector[k]; if (rec && rec.seg_ref && rec.seg_ref.connector_id === n.id) { const u = Math.max(0, Math.min(1, Number(rec.seg_ref.u))); if (Number.isFinite(u)) us.push(u); } });
    });
    us.sort((a, b) => a - b);
    const B = [];
    us.forEach((u) => { const q = Math.round(Math.max(0, Math.min(1, u)) * 1e6) / 1e6; if (!B.length || Math.abs(B[B.length - 1] - q) >= 1e-6) B.push(q); });
    if (B[B.length - 1] < 1 - 1e-6) B.push(1); else B[B.length - 1] = 1;
    const segments = [];
    for (let i = 0; i + 1 < B.length; i++) {
      const u0 = B[i], u1 = B[i + 1];
      if (u1 - u0 < 1e-6) continue;
      const midU = (u0 + u1) / 2, mid = BR.route.polylinePointAt(points, midU);
      const a = BR.route.polylinePointAt(points, Math.max(0, midU - 0.002)), b2 = BR.route.polylinePointAt(points, Math.min(1, midU + 0.002));
      segments.push({ u0, u1, midU, mid, len: (u1 - u0) * L, dir: { x: b2.x - a.x, y: b2.y - a.y } });
    }
    return { points, length: L, degenerate: false, segments };
  }
  function segIndexAt(n, board, u) {
    const segs = segmentBounds(n, board).segments;
    if (!segs.length) return -1;
    const q = Number(u);
    if (!Number.isFinite(q) || q >= 1) return segs.length - 1;
    for (let i = 0; i < segs.length; i++) if (q >= segs[i].u0 - 1e-9 && q < segs[i].u1 - 1e-9) return i;
    return segs.length - 1;
  }
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const degenerateToastId = new Set();
  function html(n, g, board) {
    const c = n.connector || {}, raw = Array.isArray(c.segment_texts) ? c.segment_texts : [];
    const list = raw.filter((e) => e && String(e.text || "").trim()).sort((a, b) => a.u - b.u);
    const fs2 = Number(n.text && n.text.font_size) || 14;
    const color = esc((n.text && n.text.text_color) || "#0f172a");
    const info = segmentBounds(n, board);
    if (info.degenerate) {
      if (list.length && !degenerateToastId.has(n.id)) { degenerateToastId.add(n.id); if (BR.ui) BR.ui.toast("连线退化，分段文本暂不显示"); }
      return "";
    }
    if (!list.length) {
      const lt = n.text && n.text.text ? String(n.text.text) : "";
      if (!lt || g.points.length < 2) return "";
      let best = null;
      for (let i = 1; i < g.points.length; i++) { const a = g.points[i - 1], b = g.points[i], len = Math.hypot(b.x - a.x, b.y - a.y); if (!best || len > best.len) best = { len, x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; }
      return `<text class="connector-text" data-owner="${esc(n.id)}" x="${best.x}" y="${best.y}" text-anchor="middle" dominant-baseline="middle" font-size="${fs2}" fill="${color}" paint-order="stroke" stroke="#fff" stroke-width="3" pointer-events="none">${esc(lt)}</text>`;
    }
    const groups = info.segments.map((seg, i) => ({ seg, i, entries: [] }));
    list.forEach((e) => { const idx = segIndexAt(n, board, Number(e.u)); if (idx >= 0) groups[idx].entries.push(e); });
    const boxes = [];
    (board && board.nodes || []).forEach((m) => {
      if (m.type === "connector" || m.type === "paint") return;
      const w = BR.data.worldOf(m); if (!w || !(w.width > 0) || !(w.height > 0)) return;
      boxes.push({ x: w.x, y: w.y, w: w.width, h: w.height });
    });
    const placed = [], out = [];
    groups.forEach((grp) => {
      if (!grp.entries.length || grp.seg.len < 40) return;
      const entries = grp.entries.slice().sort((a, b) => a.u - b.u), lines = [];
      entries.forEach((e) => String(e.text).split(/\n/).forEach((line) => lines.push({ line, e })));
      const wBox = Math.max(...lines.map((l) => BR.render.textW(l.line, fs2)), 20) + 12;
      const hBox = lines.length * 16 + 4;
      let pick = null;
      for (const t of [0.5, 0.4, 0.6, 0.3, 0.7]) {
        const u = grp.seg.u0 + (grp.seg.u1 - grp.seg.u0) * t, pt = BR.route.polylinePointAt(info.points, u);
        const box = { x: pt.x - wBox / 2, y: pt.y - hBox / 2, w: wBox, h: hBox };
        const clear = boxes.every((b) => box.x > b.x + b.w + 12 || box.x + box.w < b.x - 12 || box.y > b.y + b.h + 12 || box.y + box.h < b.y - 12) && placed.every((b) => box.x > b.x + b.w + 12 || box.x + box.w < b.x - 12 || box.y > b.y + b.h + 12 || box.y + box.h < b.y - 12);
        pick = { pt, box, clear };
        if (clear) break;
      }
      placed.push(pick.box);
      const cx = pick.pt.x, cy = pick.pt.y - (lines.length - 1) * 8, segU = grp.seg.u0.toFixed(6);
      lines.forEach((l, li) => {
        const y = cy + li * 16, w2 = Math.max(20, BR.render.textW(l.line, fs2) + 8);
        out.push(`<rect class="connector-segment-hit" data-owner="${esc(n.id)}" data-seg-u="${segU}" data-text-u="${l.e.u.toFixed(6)}" x="${cx - w2 / 2}" y="${y - fs2 / 2 - 2}" width="${w2}" height="${fs2 + 4}" fill="transparent" pointer-events="auto" style="cursor:text"/>`);
        out.push(`<text class="connector-segment-text" data-owner="${esc(n.id)}" data-seg-u="${segU}" data-text-u="${l.e.u.toFixed(6)}" x="${cx}" y="${y}" text-anchor="middle" dominant-baseline="middle" font-size="${fs2}" fill="${color}" paint-order="stroke" stroke="#fff" stroke-width="3" pointer-events="auto" style="cursor:text">${esc(l.line)}</text>`);
      });
    });
    return out.join("");
  }
  BR.segmentText = { segmentBounds, segIndexAt, html };
})();
