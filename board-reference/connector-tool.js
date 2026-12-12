/* 连线工具：点击-点击模式（idle → pending），实时路由/吸附；端点手柄可拖拽。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const SHAPE = "right_angled_polyline";
  let stage, pending = null, endDrag = null, last = null, lastPickKey = null, lastPickPoint = null, flowState = "idle", entry = "tool";
  const scale = () => BR.canvas.view.state.scale;
  const world = (id) => BR.data.worldOf(BR.data.get(id));
  const valid = (n) => n && n.type !== "connector" && n.type !== "paint";
  function mount(stageEl) {
    stage = stageEl;
    stage.addEventListener("pointermove", (ev) => {
      const r = stage.getBoundingClientRect();
      last = BR.canvas.view.unproject(ev.clientX - r.left, ev.clientY - r.top);
    });
    window.addEventListener("blur", () => { if (flowState !== "idle") cancel(); });
  }
  function snapFor(n, p) {
    const w = BR.data.worldOf(n), a = BR.anchor.nearest(w, p);
    return { node: w, side: a.side, position: a.position, point: BR.anchor.point(w, a.side, a.position) };
  }
  function arm(e) { if (endDrag) return false; pending = null; flowState = "armed"; entry = e || "tool"; BR.preview.clear(stage); return true; }
  function startEntry(nodeId, at, allocS) { entry = "element"; return start(nodeId, at, allocS); }
  function exit() {
    pending = null; endDrag = null; lastPickKey = null; lastPickPoint = null; flowState = "idle"; BR.preview.clear(stage);
    BR.canvas.setMode("select"); if (stage) stage.style.cursor = "default"; if (BR.ui && BR.ui.onToolCancel) BR.ui.onToolCancel();
    BR.render.draw();
    return true;
  }
  function start(nodeId, at, allocS) {
    const n = BR.data.get(nodeId); if (!valid(n)) return false;
    const w = BR.data.worldOf(n);
    const inside = last && last.x >= w.x && last.x <= w.x + w.width && last.y >= w.y && last.y <= w.y + w.height;
    const p = at || (inside ? { x: w.x + w.width + 80, y: w.y + w.height / 2 } : last) || { x: w.x + w.width + 80, y: w.y + w.height / 2 };
    const a = allocS ? BR.anchor.allocate(w, allocS) : BR.anchor.nearest(w, p);
    pending = { id: n.id, start: BR.anchor.point(w, a.side, a.position), startSide: a.side, startRecord: { attached_object: { id: n.id, snap_to: a.side, position: a.position } }, target: null };
    flowState = "pending";
    const off = BR.route ? BR.route.avoidOffset(BR.data.board, pending.start, p, SHAPE, a.side, null, [n.id]) : 0;
    pending.offset = off;
    BR.preview.connector(stage, pending.start, p, SHAPE, scale(), null, a.side, null, off, BR.data.board, [n.id]);
    return true;
  }
  function startSelected() {
    const id = BR.state.selection.size ? [...BR.state.selection][0] : null;
    return id ? startEntry(id) : false;
  }
  function completeSegment(pick, p) {
    if (!pending || !pick || !pick.id) return false;
    if (!canBind(pick.id, pending.id || "")) { if (BR.ui) BR.ui.toast("不能绑定：会形成循环引用（A → B → A）"); return true; }
    const endRec = pick.record || { seg_ref: { connector_id: pick.id, u: Math.round((Number(pick.u) || 0) * 1e6) / 1e6 }, position: { x: Math.round(pick.x), y: Math.round(pick.y) } };
    let startRec;
    if (pending.freeStart) startRec = pending.segStart ? { seg_ref: { connector_id: pending.segStart.connector_id, u: pending.segStart.u }, position: pending.segStart.position } : { position: { x: pending.start.x, y: pending.start.y } };
    else {
      const src = BR.data.get(pending.id); if (!src) return true;
      startRec = pending.startRecord ? JSON.parse(JSON.stringify(pending.startRecord)) : (() => { const sa = BR.anchor.nearest(BR.data.worldOf(src), { x: pick.x, y: pick.y }); return { attached_object: { id: pending.id, snap_to: sa.side, position: sa.position } }; })();
    }
    const n = BR.data.createNode("connector", { start: startRec, end: endRec, flow: SHAPE, arrow: "triangle_arrow" });
    BR.data.add(n); BR.anchor.spread(pick.id); BR.data.save();
    finishFlow(n);
    return true;
  }
  function completeAnchor(pick, p) {
    if (!pending || !pick || !pick.record) return false;
    let startRec;
    if (pending.freeStart) startRec = pending.segStart ? { seg_ref: { connector_id: pending.segStart.connector_id, u: pending.segStart.u }, position: pending.segStart.position } : { position: { x: pending.start.x, y: pending.start.y } };
    else startRec = pending.startRecord ? JSON.parse(JSON.stringify(pending.startRecord)) : { position: { x: pick.x, y: pick.y } };
    const n = BR.data.createNode("connector", { start: startRec, end: pick.record, flow: SHAPE, arrow: "triangle_arrow" });
    pending = null; BR.preview.clear(stage); BR.data.add(n); BR.data.save();
    finishFlow(n);
    return true;
  }
  function clickNode(node, p) {
    if (!valid(node)) {
      if (pending && p) { const pick = resolveAnchor(p, { excludeId: pending.id }); if (pick && pick.kind === "segment") { completeSegment(pick, p); return true; } if (pick && pick.kind === "endpoint") { completeAnchor(pick, p); return true; } }
      if (!pending && p) { const pick = resolveAnchor(p, {}); if (pick) { startFromPick(pick, p); return true; } }
      return true;
    }
    if (!pending) { start(node.id, p); return true; }
    if (node.id === pending.id) { complete(node, p); return true; }
    complete(node, p); return true;
  }
  function startFromPick(pick, p) {
    if (pick.kind === "element" || pick.kind === "container") return start(pick.id, p);
    const q = { x: Math.round(pick.x), y: Math.round(pick.y) };
    pending = { freeStart: true, start: q, startSide: null, host: pick.id, target: null, segStart: pick.kind === "segment" ? { connector_id: pick.id, u: Math.round((Number(pick.u) || 0) * 1e6) / 1e6, position: q } : null };
    flowState = "pending";
    BR.preview.connector(stage, q, p || q, SHAPE, scale(), null, null, null, 0, BR.data.board, []);
    return true;
  }
  function finishFlow(n) {
    pending = null; BR.preview.clear(stage); BR.canvas.state.suppressClick = true;
    if (entry === "tool") {
      flowState = "armed";
      BR.canvas.state.selection.clear();
      BR.canvas.setMode("connector");
      BR.render.draw();
      if (BR.ui) BR.ui.status("已创建连线，可继续点击第一端点");
    } else {
      flowState = "idle";
      BR.canvas.setMode("select"); BR.canvas.selectOnly(n.id); BR.render.draw();
      if (BR.ui) BR.ui.onCreated(n);
    }
  }
  function clickBlank(p) {
    if (pending) {
      if (p) { const pick = resolveAnchor(p, { excludeId: pending.id }); if (pick && pick.kind === "segment") { completeSegment(pick, p); return true; } if (pick && pick.kind === "endpoint") { completeAnchor(pick, p); return true; } }
      cancel(); return true;
    }
    if (p) { const pick = resolveAnchor(p, {}); if (pick) { startFromPick(pick, p); } }
    return true;
  }
  function nearestFreeSnap(excludeId, p, maxD) {
    let best = null;
    const limit = maxD == null ? 10 : maxD;
    const put = (x, y, kind, id) => { const d = Math.hypot(x - p.x, y - p.y); if (d <= limit && (!best || d < best.d)) best = { x, y, d, kind, id }; };
    BR.data.board.nodes.filter((n) => n.type === "connector" && n.id !== excludeId && n.connector).forEach((n) => {
      ["start", "end"].forEach((k) => { const rec = n.connector[k]; if (rec && rec.position && !rec.attached_object && !rec.seg_ref) put(rec.position.x, rec.position.y, "endpoint", n.id); });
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
  function segU(points, x, y) { return BR.route.polylineUAt(points, x, y); }
  function pickSnap(p, excludeId, excludeEls, prevKey) {
    const lim = 10 / scale(), near = 2 / scale(), cands = [];
    const skip = new Set(excludeEls || []);
    const contains = (outer, inner) => { const a = BR.data.worldOf(outer), b = BR.data.worldOf(inner); return a.x <= b.x && a.y <= b.y && a.x + a.width >= b.x + b.width && a.y + a.height >= b.y + b.height && (a.width * a.height) > (b.width * b.height); };
    BR.data.board.nodes.filter((n) => valid(n) && n.id !== excludeId && !skip.has(n.id)).forEach((n) => {
      const w = BR.data.worldOf(n), dx = Math.max(w.x - p.x, 0, p.x - (w.x + w.width)), dy = Math.max(w.y - p.y, 0, p.y - (w.y + w.height));
      const inside = dx === 0 && dy === 0, isSec = n.type === "section";
      const edgeD = Math.min(Math.abs(p.x - w.x), Math.abs(p.x - (w.x + w.width)), Math.abs(p.y - w.y), Math.abs(p.y - (w.y + w.height)));
      if (isSec && edgeD > lim) return;
      const dist = isSec ? edgeD : (inside ? 0 : Math.hypot(dx, dy));
      if (inside || dist <= lim) cands.push({ kind: isSec ? "container" : "element", id: n.id, node: n, dist, pri: isSec ? 3 : 2, z: Number(n.z_index) || 0, area: n.width * n.height, snap: snapFor(n, p) });
    });
    BR.data.board.nodes.filter((n) => n.type === "connector" && n.id !== excludeId && n.connector).forEach((n) => {
      ["start", "end"].forEach((k) => { const rec = n.connector[k]; if (rec && rec.position && !rec.attached_object && !rec.seg_ref && !rec.seg_ref) { const d = Math.hypot(rec.position.x - p.x, rec.position.y - p.y); if (d <= lim) cands.push({ kind: "endpoint", id: n.id, dist: d, pri: 0, z: Number(n.z_index) || 0, x: rec.position.x, y: rec.position.y }); } });
      const g = BR.render.connectorGeometry(n, BR.data.board);
      for (let i = 1; i < g.points.length; i++) {
        const a = g.points[i - 1], b = g.points[i];
        let x, y;
        if (Math.abs(a.y - b.y) < 0.75) { x = Math.max(Math.min(a.x, b.x), Math.min(Math.max(a.x, b.x), p.x)); y = a.y; }
        else if (Math.abs(a.x - b.x) < 0.75) { x = a.x; y = Math.max(Math.min(a.y, b.y), Math.min(Math.max(a.y, b.y), p.y)); }
        else continue;
        const d = Math.hypot(x - p.x, y - p.y);
        if (d <= lim) cands.push({ kind: "segment", id: n.id, dist: d, pri: 1, z: Number(n.z_index) || 0, x, y, u: segU(g.points, x, y) });
      }
    });
    if (!cands.length) return null;
    const insideEls = cands.filter((c) => c.kind === "element" && c.dist === 0);
    let pool = cands;
    if (insideEls.length) {
      pool = insideEls.filter((c) => !insideEls.some((o) => o !== c && contains(c.node, o.node)));
    } else {
      pool = cands.filter((c) => {
        if (c.kind !== "element" && c.kind !== "container") return true;
        return !cands.some((o) => o !== c && (o.kind === "element" || o.kind === "container") && contains(o.node, c.node));
      });
    }
    const dmin = Math.min(...pool.map((c) => c.dist));
    const tied = pool.filter((c) => c.dist <= dmin + near);
    tied.sort((a, b) => a.pri - b.pri || b.z - a.z || (a.area || 0) - (b.area || 0) || String(a.id).localeCompare(String(b.id)) || a.dist - b.dist);
    let chosen = tied[0];
    if (prevKey) {
      const prev = tied.find((c) => `${c.kind}:${c.id}` === prevKey);
      if (prev && prev !== chosen) {
        if (chosen.pri < prev.pri) chosen = chosen;
        else if (prev.dist - chosen.dist > 3 / scale()) chosen = chosen;
        else chosen = prev;
      }
    }
    return chosen;
  }
  function resolveAnchor(p, ctx) {
    const pick = pickSnap(p, ctx && ctx.excludeId, ctx && ctx.excludeEls, ctx && ctx.stableKey);
    if (!pick) return null;
    if (pick.kind === "element" || pick.kind === "container") return Object.assign({}, pick, { record: { attached_object: { id: pick.id, snap_to: pick.snap.side, position: pick.snap.position } } });
    if (pick.kind === "segment") return Object.assign({}, pick, { record: { seg_ref: { connector_id: pick.id, u: Math.round((Number(pick.u) || 0) * 1e6) / 1e6 }, position: { x: Math.round(pick.x), y: Math.round(pick.y) } } });
    return Object.assign({}, pick, { record: { position: { x: pick.x, y: pick.y } } });
  }
  function moveShared(id, end, old, next) {
    BR.data.board.nodes.filter((n) => n.type === "connector" && n.connector).forEach((n) => {
      ["start", "end"].forEach((k) => {
        if (n.id === id && k === end) return;
        const rec = n.connector[k];
        if (rec && rec.position && !rec.attached_object && !rec.seg_ref && Math.hypot(rec.position.x - old.x, rec.position.y - old.y) < 1.5) rec.position = { x: next.x, y: next.y };
      });
    });
  }
  function move(p, ev) {
    if (endDrag) {
      const c = BR.data.get(endDrag.id); if (!c) return false;
      const attached = endDrag.attachedId ? BR.data.get(endDrag.attachedId) : null;
      const aw = attached ? BR.data.worldOf(attached) : null;
      const inSource = !!(aw && p.x >= aw.x - 1.5 && p.x <= aw.x + aw.width + 1.5 && p.y >= aw.y - 1.5 && p.y <= aw.y + aw.height + 1.5);
      const skipEls = endDrag.skipEls || [];
      const nearLast = !!(lastPickPoint && Math.hypot(p.x - lastPickPoint.x, p.y - lastPickPoint.y) < 3 / scale());
      const cand = resolveAnchor(p, { excludeId: endDrag.id, excludeEls: skipEls, stableKey: nearLast ? lastPickKey : null });
      let pick = cand;
      if (inSource && (!cand || cand.kind === "segment" || cand.kind === "endpoint" || ((cand.kind === "element" || cand.kind === "container") && cand.area >= aw.width * aw.height))) pick = { kind: "element", id: attached.id, snap: snapFor(attached, p) };
      lastPickKey = pick ? `${pick.kind}:${pick.id}` : null; lastPickPoint = pick ? p : null;
      let rec = null, rejected = false, pvPoint = null, pvSide = null, marker = null;
      if (pick && (pick.kind === "element" || pick.kind === "container")) {
        const s = pick.snap;
        endDrag.segPick = null;
        rec = { attached_object: { id: pick.id, snap_to: s.side, position: s.position } };
        pvPoint = s.point; pvSide = s.side; marker = pick;
      } else {
        const q = pick ? { x: Math.round(pick.x), y: Math.round(pick.y) } : { x: Math.round(p.x), y: Math.round(p.y) };
        endDrag.segPick = pick && pick.kind === "segment" ? pick : null;
        if (endDrag.segPick) {
          if (canBind(endDrag.segPick.id, c.id)) rec = { seg_ref: { connector_id: endDrag.segPick.id, u: Math.round((Number(endDrag.segPick.u) || 0) * 1e6) / 1e6 }, position: q };
          else { rejected = true; rec = { position: q }; }
        } else rec = { position: q };
        pvPoint = q; marker = pick ? Object.assign({}, pick, q) : null;
      }
      endDrag.preview = { end: endDrag.end, rec }; endDrag.rejected = rejected;
      const otherKey = endDrag.end === "end" ? "start" : "end";
      const other = BR.route.resolveEndpoint(c.connector[otherKey], BR.data.board);
      let from = other.p, to = pvPoint, sideA = other.side, sideB = pvSide;
      if (endDrag.end === "start") { from = pvPoint; to = other.p; sideA = pvSide; sideB = other.side; }
      const ignore = [c.id, pick && pick.snap && pick.snap.node ? pick.snap.node.id : null].filter(Boolean);
      const previewBoard = Object.assign({}, BR.data.board, { nodes: BR.data.board.nodes.map((n) => n.id === c.id ? Object.assign({}, c, { connector: Object.assign({}, c.connector, { [endDrag.end]: rec }) }) : n) });
      const off = BR.route.layout ? (BR.route.layout(previewBoard).get(c.id) || 0) : 0;
      BR.preview.connector(stage, from, to, SHAPE, scale(), null, sideA, sideB, off, BR.data.board, ignore, marker);
      BR.render.draw(); return true;
    }
    if (!pending) {
      if (!BR.canvas.state.connectorTool) return false;
      const nearLast = !!(lastPickPoint && Math.hypot(p.x - lastPickPoint.x, p.y - lastPickPoint.y) < 3 / scale());
      const pick = resolveAnchor(p, { stableKey: nearLast ? lastPickKey : null });
      lastPickKey = pick ? `${pick.kind}:${pick.id}` : null; lastPickPoint = pick ? p : null;
      if (pick) BR.preview.markAt(stage, pick, scale());
      else BR.preview.clear(stage);
      return !!pick;
    }
    const nearLast = !!(lastPickPoint && Math.hypot(p.x - lastPickPoint.x, p.y - lastPickPoint.y) < 3 / scale());
    const pick = resolveAnchor(p, { excludeId: pending.id, stableKey: nearLast ? lastPickKey : null });
    lastPickKey = pick ? `${pick.kind}:${pick.id}` : null; lastPickPoint = pick ? p : null;
    let end = p, snap = null, target = null;
    if (pick && (pick.kind === "element" || pick.kind === "container")) { target = BR.data.get(pick.id); snap = snapFor(target, p); end = snap.point; }
    else if (pick) end = { x: pick.x, y: pick.y };
    const start = pending.start, startSide = pending.startSide;
    pending.target = target; pending.end = end; pending.snap = snap;
    const ignore = [pending.id, snap ? snap.node.id : null].filter(Boolean);
    const off = BR.route ? BR.route.avoidOffset(BR.data.board, start, end, SHAPE, startSide, snap ? snap.side : null, ignore) : 0;
    pending.offset = off;
    BR.preview.connector(stage, start, end, SHAPE, scale(), snap, startSide, snap ? snap.side : null, off, BR.data.board, ignore, pick || null);
    return true;
  }
  function complete(target, p) {
    const to = BR.data.get(target.id); if (!to) return;
    if (pending.freeStart) {
      const ta = snapFor(to, p), endRec = { attached_object: { id: to.id, snap_to: ta.side, position: ta.position } };
      const startRec = pending.segStart ? { seg_ref: { connector_id: pending.segStart.connector_id, u: pending.segStart.u }, position: pending.segStart.position } : { position: pending.start };
      const n = BR.data.createNode("connector", { start: startRec, end: endRec, flow: SHAPE, arrow: "triangle_arrow" });
      pending = null; BR.preview.clear(stage); BR.data.add(n); BR.anchor.spread(to.id); BR.data.save();
      finishFlow(n);
      return;
    }
    const startId = pending.id, source = BR.data.get(startId);
    if (!source || !to) return;
    const hit = resolveAnchor(p, { excludeId: pending.id });
    const ta = hit && (hit.kind === "element" || hit.kind === "container") && hit.id === to.id ? hit.snap : snapFor(to, p);
    const startRec = pending.startRecord ? JSON.parse(JSON.stringify(pending.startRecord)) : (() => { const sa = BR.anchor.nearest(BR.data.worldOf(source), ta.point); return { attached_object: { id: startId, snap_to: sa.side, position: sa.position } }; })();
    const sra = startRec.attached_object;
    if (startId === to.id && sra && sra.snap_to === ta.side && Math.abs(sra.position - ta.position) < 0.16) { ta.side = { top: "bottom", bottom: "top", left: "right", right: "left" }[sra.snap_to]; ta.position = 0.5; }
    const endRec = hit && (hit.kind === "element" || hit.kind === "container") && hit.id === to.id ? hit.record : { attached_object: { id: to.id, snap_to: ta.side, position: ta.position } };
    pending = null; BR.preview.clear(stage);
    const n = BR.data.createNode("connector", { start: startRec, end: endRec, flow: SHAPE, arrow: "triangle_arrow" });
    BR.data.add(n); BR.anchor.spread(startId); BR.anchor.spread(to.id); BR.data.save();
    finishFlow(n);
  }
  function cancel() {
    if (!pending && flowState === "idle") return false;
    exit(); if (BR.ui) BR.ui.status("已取消连线");
    return true;
  }
  function canBind(hostId, selfId) { return !BR.data.wouldCycle(selfId, hostId); }
  function bindSeg(c, end, pick) {
    if (!pick || !pick.id || pick.id === c.id) return false;
    if (!canBind(pick.id, c.id)) return false;
    c.connector[end] = { seg_ref: { connector_id: pick.id, u: Math.round((Number(pick.u) || 0) * 1e6) / 1e6 }, position: { x: Math.round(pick.x), y: Math.round(pick.y) } };
    return true;
  }
  function finish() {
    if (!endDrag) return false;
    const d = endDrag; endDrag = null; lastPickKey = null; lastPickPoint = null; flowState = "idle"; BR.preview.clear(stage);
    const c = BR.data.get(d.id);
    if (c) {
      const pv = d.preview;
      let committed = false;
      if (pv && pv.rec) {
        if (d.rejected || (pv.rec.seg_ref && !canBind(pv.rec.seg_ref.connector_id, c.id))) {
          if (BR.ui) BR.ui.toast("不能绑定：会形成循环引用（A → B → A），已保持原端点");
        } else { c.connector[d.end] = JSON.parse(JSON.stringify(pv.rec)); committed = true; }
      }
      if (committed) BR.anchor.spread(c.connector.start?.attached_object?.id); if (committed) BR.anchor.spread(c.connector.end?.attached_object?.id); BR.data.board.__routeOffsets = null; BR.data.save(); BR.render.draw();
    }
    return true;
  }
  function startEnd(handle, ev) {
    const id = handle.getAttribute("data-owner"), end = handle.getAttribute("data-end");
    flowState = "hand"; entry = "tool";
    const c = BR.data.get(id), rec = c && c.connector ? c.connector[end] : null;
    const skip = [];
    c && c.connector && ["start", "end"].forEach((k) => { const at = c.connector[k] && c.connector[k].attached_object; if (at && at.id) skip.push(at.id); });
    endDrag = { id, end, attachedId: rec && rec.attached_object ? rec.attached_object.id : null, skipEls: skip, old: rec ? JSON.parse(JSON.stringify(rec)) : null, segPick: null };
    stage.setPointerCapture(ev.pointerId); ev.preventDefault(); ev.stopPropagation();
  }
  function draggingId() { return endDrag ? endDrag.id : null; }
  BR.connectorTool = { mount, arm, exit, start, startEntry, startSelected, clickNode, clickBlank, move, finish, cancel, startEnd, resolveAnchor, draggingId, pendingStart: () => pending && { ...pending.start }, pendingSide: () => pending && pending.startSide, isPending: () => !!pending, state: () => flowState, entry: () => entry };
})();
