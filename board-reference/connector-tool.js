/* 连线工具：点击-点击模式（idle → pending），实时路由/吸附；端点手柄可拖拽。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const SHAPE = "right_angled_polyline";
  let stage, pending = null, endDrag = null, last = null, lastPickKey = null, lastPickPoint = null;
  const scale = () => BR.canvas.view.state.scale;
  const world = (id) => BR.data.worldOf(BR.data.get(id));
  const valid = (n) => n && n.type !== "connector" && n.type !== "paint";
  function mount(stageEl) {
    stage = stageEl;
    stage.addEventListener("pointermove", (ev) => {
      const r = stage.getBoundingClientRect();
      last = BR.canvas.view.unproject(ev.clientX - r.left, ev.clientY - r.top);
    });
  }
  function findTarget(cx, cy, exclude) {
    const el = document.elementFromPoint(cx, cy);
    const nodeEl = el && el.closest && el.closest("[data-node-id]");
    const n = nodeEl ? BR.data.get(nodeEl.getAttribute("data-node-id")) : null;
    return valid(n) && n.id !== exclude ? n : null;
  }
  function snapFor(n, p) {
    const w = BR.data.worldOf(n), a = BR.anchor.nearest(w, p);
    return { node: w, side: a.side, position: a.position, point: BR.anchor.point(w, a.side, a.position) };
  }
  function start(nodeId, at) {
    const n = BR.data.get(nodeId); if (!valid(n)) return false;
    const w = BR.data.worldOf(n);
    const inside = last && last.x >= w.x && last.x <= w.x + w.width && last.y >= w.y && last.y <= w.y + w.height;
    const p = at || (inside ? { x: w.x + w.width + 80, y: w.y + w.height / 2 } : last) || { x: w.x + w.width + 80, y: w.y + w.height / 2 };
    const a = BR.anchor.nearest(w, p);
    pending = { id: n.id, start: BR.anchor.point(w, a.side, a.position), startSide: a.side, target: null };
    const off = BR.route ? BR.route.avoidOffset(BR.data.board, pending.start, p, SHAPE, a.side, null, [n.id]) : 0;
    pending.offset = off;
    BR.preview.connector(stage, pending.start, p, SHAPE, scale(), null, a.side, null, off, BR.data.board, [n.id]);
    return true;
  }
  function startSelected() {
    const id = BR.state.selection.size ? [...BR.state.selection][0] : null;
    return id ? start(id) : false;
  }
  function clickNode(node, p) {
    if (!valid(node)) {
      if (!pending && p) { const pick = pickSnap(p, null); if (pick) { startFromPick(pick, p); return true; } }
      return true;
    }
    if (!pending) { start(node.id, p); return true; }
    if (node.id === pending.id) { complete(node, p); return true; }
    complete(node, p); return true;
  }
  function startFromPick(pick, p) {
    if (pick.kind === "element") return start(pick.id, p);
    const q = { x: Math.round(pick.x), y: Math.round(pick.y) };
    if (pick.kind === "segment" && pick.id) {
      const host = BR.data.get(pick.id);
      if (host && host.connector) {
        const turns = Array.isArray(host.connector.turning_point) ? host.connector.turning_point : [];
        if (!turns.some((t) => Math.hypot(t.x - q.x, t.y - q.y) < 1.5)) host.connector.turning_point = turns.concat([{ x: q.x, y: q.y }]);
      }
    }
    pending = { freeStart: true, start: q, startSide: null, host: pick.id, target: null };
    BR.preview.connector(stage, q, p || q, SHAPE, scale(), null, null, null, 0, BR.data.board, []);
    return true;
  }
  function clickBlank(p) { if (pending) cancel(); else if (p) { const pick = pickSnap(p, null); if (pick) startFromPick(pick, p); } return true; }
  function nearestFreeSnap(excludeId, p, maxD) {
    let best = null;
    const limit = maxD == null ? 10 : maxD;
    const put = (x, y, kind, id) => { const d = Math.hypot(x - p.x, y - p.y); if (d <= limit && (!best || d < best.d)) best = { x, y, d, kind, id }; };
    BR.data.board.nodes.filter((n) => n.type === "connector" && n.id !== excludeId && n.connector).forEach((n) => {
      ["start", "end"].forEach((k) => { const rec = n.connector[k]; if (rec && rec.position && !rec.attached_object) put(rec.position.x, rec.position.y, "endpoint", n.id); });
    });
    if (best && best.kind === "endpoint") return best;
    BR.data.board.nodes.filter((n) => n.type === "connector" && n.id !== excludeId).forEach((n) => {
      const g = BR.render.connectorGeometry(n, BR.data.board);
      for (let i = 1; i < g.points.length; i++) {
        const a = g.points[i - 1], b = g.points[i];
        if (Math.abs(a.y - b.y) < 0.75) { const x = Math.max(Math.min(a.x, b.x), Math.min(Math.max(a.x, b.x), p.x)); put(x, a.y, "segment", n.id); }
        else if (Math.abs(a.x - b.x) < 0.75) { const y = Math.max(Math.min(a.y, b.y), Math.min(Math.max(a.y, b.y), p.y)); put(a.x, y, "segment", n.id); }
      }
    });
    return best;
  }
  function pickSnap(p, excludeId, excludeEls, prevKey) {
    const lim = 10 / scale(), near = 2 / scale(), cands = [];
    const skip = new Set(excludeEls || []);
    BR.data.board.nodes.filter((n) => valid(n) && n.id !== excludeId && !skip.has(n.id)).forEach((n) => {
      const w = BR.data.worldOf(n), dx = Math.max(w.x - p.x, 0, p.x - (w.x + w.width)), dy = Math.max(w.y - p.y, 0, p.y - (w.y + w.height));
      const inside = dx === 0 && dy === 0, dist = inside ? 0 : Math.hypot(dx, dy);
      if (inside || dist <= lim) cands.push({ kind: "element", id: n.id, node: n, dist, pri: 0, z: Number(n.z_index) || 0, area: n.width * n.height, snap: snapFor(n, p) });
    });
    BR.data.board.nodes.filter((n) => n.type === "connector" && n.id !== excludeId && n.connector).forEach((n) => {
      ["start", "end"].forEach((k) => { const rec = n.connector[k]; if (rec && rec.position && !rec.attached_object) { const d = Math.hypot(rec.position.x - p.x, rec.position.y - p.y); if (d <= lim) cands.push({ kind: "endpoint", id: n.id, dist: d, pri: 1, z: Number(n.z_index) || 0, x: rec.position.x, y: rec.position.y }); } });
      const g = BR.render.connectorGeometry(n, BR.data.board);
      for (let i = 1; i < g.points.length; i++) {
        const a = g.points[i - 1], b = g.points[i];
        let x, y;
        if (Math.abs(a.y - b.y) < 0.75) { x = Math.max(Math.min(a.x, b.x), Math.min(Math.max(a.x, b.x), p.x)); y = a.y; }
        else if (Math.abs(a.x - b.x) < 0.75) { x = a.x; y = Math.max(Math.min(a.y, b.y), Math.min(Math.max(a.y, b.y), p.y)); }
        else continue;
        const d = Math.hypot(x - p.x, y - p.y);
        if (d <= lim) cands.push({ kind: "segment", id: n.id, dist: d, pri: 2, z: Number(n.z_index) || 0, x, y });
      }
    });
    if (!cands.length) return null;
    cands.sort((a, b) => a.dist - b.dist || a.pri - b.pri || b.z - a.z);
    const cutoff = cands[0].dist + near;
    const tied = cands.filter((c) => c.dist <= cutoff);
    tied.sort((a, b) => a.pri - b.pri || b.z - a.z || (a.area || 0) - (b.area || 0) || a.dist - b.dist);
    let chosen = tied[0];
    if (prevKey) {
      const prev = tied.find((c) => `${c.kind}:${c.id}` === prevKey);
      if (prev && prev !== chosen && prev.dist - chosen.dist < 3 / scale()) {
        if (!(prev.kind === "element" && chosen.kind === "element" && chosen.area < prev.area && Math.abs(prev.dist - chosen.dist) < 0.01)) chosen = prev;
      }
    }
    return chosen;
  }
  function moveShared(id, end, old, next) {
    BR.data.board.nodes.filter((n) => n.type === "connector" && n.connector).forEach((n) => {
      ["start", "end"].forEach((k) => {
        if (n.id === id && k === end) return;
        const rec = n.connector[k];
        if (rec && rec.position && !rec.attached_object && Math.hypot(rec.position.x - old.x, rec.position.y - old.y) < 1.5) rec.position = { x: next.x, y: next.y };
      });
    });
  }
  function move(p, ev) {
    if (endDrag) {
      const c = BR.data.get(endDrag.id); if (!c) return false;
      const attached = endDrag.attachedId ? BR.data.get(endDrag.attachedId) : null;
      const aw = attached ? BR.data.worldOf(attached) : null;
      const inSource = !!(aw && p.x >= aw.x && p.x <= aw.x + aw.width && p.y >= aw.y && p.y <= aw.y + aw.height);
      const skipEls = endDrag.skipEls || [];
      const nearLast = !!(lastPickPoint && Math.hypot(p.x - lastPickPoint.x, p.y - lastPickPoint.y) < 3 / scale());
      const cand = pickSnap(p, null, skipEls, nearLast ? lastPickKey : null);
      let pick = cand;
      if (inSource && (!cand || (cand.kind === "element" && cand.area >= aw.width * aw.height))) pick = { kind: "element", id: attached.id, snap: snapFor(attached, p) };
      lastPickKey = pick ? `${pick.kind}:${pick.id}` : null; lastPickPoint = pick ? p : null;
      if (pick && pick.kind === "element") {
        const s = pick.snap;
        c.connector[endDrag.end] = { attached_object: { id: pick.id, snap_to: s.side, position: s.position } };
        BR.preview.snap(stage, s, scale());
      } else {
        const q = pick ? { x: Math.round(pick.x), y: Math.round(pick.y) } : { x: Math.round(p.x), y: Math.round(p.y) };
        c.connector[endDrag.end] = { position: q };
        if (pick && pick.kind === "segment" && pick.id) {
          const host = BR.data.get(pick.id);
          if (host && host.connector) {
            const turns = Array.isArray(host.connector.turning_point) ? host.connector.turning_point : [];
            if (!turns.some((t) => Math.hypot(t.x - q.x, t.y - q.y) < 1.5)) host.connector.turning_point = turns.concat([{ x: q.x, y: q.y }]);
          }
        }
        if (pick) BR.preview.snapPoint(stage, q, scale()); else BR.preview.clear(stage);
      }
      BR.render.draw(); return true;
    }
    if (!pending) {
      if (!BR.canvas.state.connectorTool) return false;
      const nearLast = !!(lastPickPoint && Math.hypot(p.x - lastPickPoint.x, p.y - lastPickPoint.y) < 3 / scale());
      const pick = pickSnap(p, null, null, nearLast ? lastPickKey : null);
      lastPickKey = pick ? `${pick.kind}:${pick.id}` : null; lastPickPoint = pick ? p : null;
      if (pick && pick.kind === "element") BR.preview.snap(stage, pick.snap, scale());
      else if (pick) BR.preview.snapPoint(stage, { x: pick.x, y: pick.y }, scale());
      else BR.preview.clear(stage);
      return !!pick;
    }
    const target = findTarget(ev.clientX, ev.clientY, pending.id);
    let end = p, snap = null;
    if (target) { snap = snapFor(target, p); end = snap.point; }
    let start = pending.start, startSide = pending.startSide;
    if (!pending.freeStart) {
      const w = world(pending.id), a = BR.anchor.nearest(w, end);
      start = BR.anchor.point(w, a.side, a.position); startSide = a.side;
      pending.start = start; pending.startSide = startSide;
    }
    pending.target = target; pending.end = end; pending.snap = snap;
    const ignore = [pending.id, snap ? snap.node.id : null].filter(Boolean);
    const off = BR.route ? BR.route.avoidOffset(BR.data.board, start, end, SHAPE, startSide, snap ? snap.side : null, ignore) : 0;
    pending.offset = off;
    BR.preview.connector(stage, start, end, SHAPE, scale(), snap, startSide, snap ? snap.side : null, off, BR.data.board, ignore);
    return true;
  }
  function complete(target, p) {
    const to = BR.data.get(target.id); if (!to) return;
    if (pending.freeStart) {
      const ta = snapFor(to, p), endRec = { attached_object: { id: to.id, snap_to: ta.side, position: ta.position } };
      const n = BR.data.createNode("connector", { start: { position: pending.start }, end: endRec, flow: SHAPE, arrow: "triangle_arrow" });
      pending = null; BR.preview.clear(stage); BR.data.add(n); BR.anchor.spread(to.id); BR.data.save();
      BR.canvas.state.suppressClick = true; BR.canvas.setMode("select"); BR.canvas.selectOnly(n.id); BR.render.draw(); if (BR.ui) BR.ui.onCreated(n);
      return;
    }
    const startId = pending.id, source = BR.data.get(startId);
    if (!source || !to) return;
    const tw = BR.data.worldOf(to), ta = pending.snap && pending.snap.node.id === to.id ? pending.snap : snapFor(to, p);
    const sw = BR.data.worldOf(source), sa = BR.anchor.nearest(sw, ta.point);
    if (startId === to.id && sa.side === ta.side && Math.abs(sa.position - ta.position) < 0.16) { ta.side = { top: "bottom", bottom: "top", left: "right", right: "left" }[sa.side]; ta.position = 0.5; }
    const startRec = { attached_object: { id: startId, snap_to: sa.side, position: sa.position } };
    const endRec = { attached_object: { id: to.id, snap_to: ta.side, position: ta.position } };
    pending = null; BR.preview.clear(stage);
    const n = BR.data.createNode("connector", { start: startRec, end: endRec, flow: SHAPE, arrow: "triangle_arrow" });
    BR.data.add(n); BR.anchor.spread(startId); BR.anchor.spread(to.id); BR.data.save();
    BR.canvas.state.suppressClick = true;
    BR.canvas.setMode("select"); BR.canvas.selectOnly(n.id); BR.render.draw(); if (BR.ui) BR.ui.onCreated(n);
  }
  function cancel() {
    if (!pending) return false;
    pending = null; BR.preview.clear(stage); BR.canvas.setMode("select"); if (BR.ui) BR.ui.status("已取消连线"); return true;
  }
  function finish() {
    if (!endDrag) return false;
    const d = endDrag; endDrag = null; lastPickKey = null; lastPickPoint = null; BR.preview.clear(stage);
    const c = BR.data.get(d.id);
    if (c) { BR.anchor.spread(c.connector.start?.attached_object?.id); BR.anchor.spread(c.connector.end?.attached_object?.id); BR.data.save(); BR.render.draw(); }
    return true;
  }
  function startEnd(handle, ev) {
    const id = handle.getAttribute("data-owner"), end = handle.getAttribute("data-end");
    const c = BR.data.get(id), rec = c && c.connector ? c.connector[end] : null;
    const skip = [];
    c && c.connector && ["start", "end"].forEach((k) => { const at = c.connector[k] && c.connector[k].attached_object; if (at && at.id) skip.push(at.id); });
    endDrag = { id, end, attachedId: rec && rec.attached_object ? rec.attached_object.id : null, skipEls: skip };
    stage.setPointerCapture(ev.pointerId); ev.preventDefault(); ev.stopPropagation();
  }
  BR.connectorTool = { mount, start, startSelected, clickNode, clickBlank, move, finish, cancel, startEnd, findTarget, pickSnap, isPending: () => !!pending, state: () => (pending ? "pending" : "idle") };
})();
