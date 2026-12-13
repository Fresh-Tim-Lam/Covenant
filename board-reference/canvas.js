/* 飞书画板参照实现 · 画布交互：铺满视口、缩放/平移/框选/放置/拖拽/缩放/连线/画笔。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const MIN = 0.2, MAX = 4;
  const view = { state: { tx: 40, ty: 40, scale: 1 }, project(x, y) { return { x: x * this.state.scale + this.state.tx, y: y * this.state.scale + this.state.ty }; }, unproject(x, y) { return { x: (x - this.state.tx) / this.state.scale, y: (y - this.state.ty) / this.state.scale }; } };
  BR.view = view;
  const state = { selection: new Set(), mode: "select", placement: null, connectorTool: false, paintTool: null, hoverId: null, drag: null, resize: null, pan: null, marquee: null, portDrag: null, paint: null, space: false, temp: null };
  BR.state = state;
  let stage, wrap, marqueeEl;
  const cx = (n) => n.x + n.width / 2, cy = (n) => n.y + n.height / 2;
  const save = () => BR.data.save();
  const redraw = () => BR.render.draw();
  function mount(stageEl, wrapEl, marquee) {
    stage = stageEl; wrap = wrapEl; marqueeEl = marquee;
    stage.addEventListener("wheel", onWheel, { passive: false });
    stage.addEventListener("pointerdown", onDown); stage.addEventListener("pointermove", onMove); stage.addEventListener("pointerup", onUp); stage.addEventListener("pointercancel", onUp);
    stage.addEventListener("dblclick", onDbl);
    function dropFile(file, world, targetNode) {
      if (!file || !BR.payload) return;
      const isSvg = file.type === "image/svg+xml" || /\.svg$/i.test(file.name);
      if (isSvg) {
        if (file.size > 200 * 1024) { BR.ui.toast("SVG 文件超过 200KB"); return; }
        const r = new FileReader(); r.onload = () => { if (targetNode) BR.payload.setContent(targetNode.id, { svg_code: String(r.result || "") }); else { const n = BR.data.createNode("svg", { x: Math.round(world.x), y: Math.round(world.y), width: 320, height: 240 }); BR.data.add(n); BR.payload.setContent(n.id, { svg_code: String(r.result || "") }); BR.canvas.selectOnly(n.id); } }; r.readAsText(file);
        return;
      }
      if (!/^image\//.test(file.type) || file.size > 2 * 1024 * 1024) { BR.ui.toast("仅支持 ≤2MB 的 PNG/JPG/GIF/WebP"); return; }
      const r = new FileReader(); r.onload = () => {
        const url = String(r.result || "");
        if (targetNode) { BR.payload.setContent(targetNode.id, { url, alt: file.name }); return; }
        const im = new Image(); im.onload = () => { const sc = Math.min(1, 480 / im.naturalWidth, 360 / im.naturalHeight); const n = BR.data.createNode("image", { x: Math.round(world.x), y: Math.round(world.y), width: Math.round(im.naturalWidth * sc) || 320, height: Math.round(im.naturalHeight * sc) || 240 }); n.image = { url, fit: "contain", alt: file.name, natural: { w: im.naturalWidth, h: im.naturalHeight } }; BR.data.add(n); BR.data.save(); BR.canvas.selectOnly(n.id); BR.render.draw(); }; im.onerror = () => { const n = BR.data.createNode("image", { x: Math.round(world.x), y: Math.round(world.y), width: 320, height: 240 }); n.image = { url, fit: "contain", alt: file.name }; BR.data.add(n); BR.data.save(); BR.canvas.selectOnly(n.id); BR.render.draw(); }; im.src = url;
      }; r.readAsDataURL(file);
    }
    wrap.addEventListener("dragover", (ev) => { if (!ev.dataTransfer || ![...(ev.dataTransfer.types || [])].includes("Files")) return; ev.preventDefault(); wrap.classList.add("drop-target"); });
    wrap.addEventListener("dragleave", () => wrap.classList.remove("drop-target"));
    wrap.addEventListener("drop", (ev) => { wrap.classList.remove("drop-target"); const f = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0]; if (!f) return; ev.preventDefault(); const el = ev.target.closest && ev.target.closest("[data-node-id]"); const tn = el ? BR.data.get(el.getAttribute("data-node-id")) : null; dropFile(f, toWorld(ev), tn && BR.payload && BR.payload.isPayload(tn) ? tn : null); });

    window.addEventListener("keydown", onKeyDown); window.addEventListener("keyup", onKeyUp);
    window.addEventListener("resize", () => resizeTemp());
    fit(); redraw();
  }
  function resizeTemp() { updateGhost(); }
  function clearSelection() { state.selection.clear(); redraw(); if (BR.ui) BR.ui.hideToolbar(); }
  function selectOnly(id) { state.selection.clear(); state.selection.add(id); state.mode = "select"; state.connectorTool = false; redraw(); }
  function toggleSelect(id) { if (state.selection.has(id)) state.selection.delete(id); else state.selection.add(id); redraw(); }
  function selectedNodes() { return BR.data.board.nodes.filter((n) => state.selection.has(n.id)); }
  function setMode(mode, extra) {
    state.mode = mode; state.placement = mode === "place" ? extra || null : null; state.paintTool = mode === "paint" ? extra || "highlight" : null; state.connectorTool = mode === "connector";
    if (BR.ui) BR.ui.setModeHint(state);
    stage.style.cursor = mode === "select" ? "default" : "crosshair";
    if (BR.sectionTool) { if (mode === "place" && extra) BR.sectionTool.arm(extra); else BR.sectionTool.cancel(); }
    if (mode === "connector" && BR.connectorTool) BR.connectorTool.arm("tool");
    if (mode === "select") clearTemp();
  }
  function toWorld(ev) { const r = wrap.getBoundingClientRect(); return view.unproject(ev.clientX - r.left, ev.clientY - r.top); }
  function toScreen(p) { return view.project(p.x, p.y); }
  function onWheel(ev) {
    ev.preventDefault();
    const r = wrap.getBoundingClientRect(), sx = ev.clientX - r.left, sy = ev.clientY - r.top, before = view.unproject(sx, sy);
    const factor = Math.exp(-ev.deltaY * 0.0015), scale = Math.max(MIN, Math.min(MAX, view.state.scale * factor));
    view.state.scale = scale; view.state.tx = sx - before.x * scale; view.state.ty = sy - before.y * scale;
    redraw(); if (BR.ui) BR.ui.refreshZoom();
  }
  function onDown(ev) {
    if (ev.button === 2) {
      if (state.mode === "paint") {
        BR.canvas.setMode("select");
        document.querySelectorAll(".type-row").forEach((b) => b.classList.remove("active"));
        const sb = document.querySelector(".type-row[data-type=select]"); if (sb) sb.classList.add("active");
        const stt = document.getElementById("status-text"); if (stt) stt.textContent = "选取：左键拖框选中完全包含的元素；Shift 加选；右键拖拽平移";
        redraw(); return;
      }
      state.rightMenuSuppress = false;
      state.rightPan = { sx: ev.clientX, sy: ev.clientY, tx: view.state.tx, ty: view.state.ty, active: false, pointerId: ev.pointerId };
      stage.setPointerCapture(ev.pointerId);
      return;
    }
    if (ev.button !== 0 && ev.button !== 1) return;
    const target = ev.target;
    const connEnd = target.closest && target.closest(".conn-handle");
    const handle = target.closest && target.closest(".handle");
    const nodeEl = target.closest && target.closest("[data-node-id]");
    const node = nodeEl ? BR.data.get(nodeEl.getAttribute("data-node-id")) : null;
    const lineEl = target.closest && target.closest(".lifeline-line");
    if (lineEl && BR.sequence) { const g = lineEl.closest("[data-node-id]"); const ln = g ? BR.data.get(g.getAttribute("data-node-id")) : null; if (ln && ln.type === "life_line") { state.lifelineDrag = { id: ln.id, startY: toWorld(ev).y }; stage.setPointerCapture(ev.pointerId); ev.preventDefault(); return; } }
    const colEl = target.closest && target.closest(".mindmap-collapse");
    if (colEl && BR.mindmap) { ev.preventDefault(); BR.mindmap.toggleCollapse(colEl.getAttribute("data-owner")); return; }
    const p = toWorld(ev);
    const jm = target.closest && target.closest(".junction-mark");
    if (jm && ev.button === 0) {
      const jx = Number(jm.dataset.x), jy = Number(jm.dataset.y), ends = [], bound = [];
      BR.data.board.nodes.filter((n) => n.type === "connector" && n.connector).forEach((n) => ["start", "end"].forEach((k) => {
        const rec = n.connector[k];
        if (rec && rec.seg_ref && rec.position && Math.hypot(rec.position.x - jx, rec.position.y - jy) < 1.5) bound.push(n.id);
        if (rec && rec.position && !rec.attached_object && !rec.seg_ref && Math.hypot(rec.position.x - jx, rec.position.y - jy) < 1.5) ends.push({ id: n.id, key: k, ox: rec.position.x - jx, oy: rec.position.y - jy });
      }));
      if (bound.length) { if (BR.ui) BR.ui.toast("汇聚点含段绑定端，不能整组拖动"); ev.preventDefault(); return; }
      if (ends.length >= 2) { state.junctionDrag = { x: jx, y: jy, ends }; stage.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    }
    if (state.rightPan && ev.button === 0) { state.rightPan.chord = true; state.pan = { sx: ev.clientX, sy: ev.clientY, tx: view.state.tx, ty: view.state.ty }; stage.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    if (ev.button === 1 || state.space) { state.pan = { sx: ev.clientX, sy: ev.clientY, tx: view.state.tx, ty: view.state.ty }; stage.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
    if (state.mode === "paint") { state.paint = { type: state.paintTool, points: [p] }; BR.preview.paint(stage, state.paint.points, state.paint.type, view.state.scale); ev.preventDefault(); return; }
    if (state.mode === "place" && state.placement) {
      if (BR.sectionTool.down(p)) { ev.preventDefault(); return; }
    }
    if (state.connectorTool) { if (node) BR.connectorTool.clickNode(node, p); else BR.connectorTool.clickBlank(p); ev.preventDefault(); return; }
    if (connEnd) { BR.connectorTool.startEnd(connEnd, ev); return; }
    if (handle && state.selection.size === 1) { startResize(handle, BR.data.get(handle.getAttribute("data-owner")), p, ev); return; }
    if (node) {
      if (!ev.shiftKey && !state.selection.has(node.id)) selectOnly(node.id);
      else if (ev.shiftKey) toggleSelect(node.id);
      if (BR.mindmap && BR.mindmap.isMindMap(node) && !BR.mindmap.isRoot(node) && !node.locked && !BR.data.isLockedByAncestor(node.id) && !state.connectorTool) { state.mindmapDrag = { id: node.id, moved: false, target: null }; stage.setPointerCapture(ev.pointerId); ev.preventDefault(); return; }
      if (!node.locked && !BR.data.isLockedByAncestor(node.id) && !state.connectorTool) {
        state.drag = { sx: ev.clientX, sy: ev.clientY, nodes: selectedNodes().filter((n) => !n.locked && !BR.data.isLockedByAncestor(n.id)).map((n) => { const w = BR.data.worldOf(n); return { id: n.id, x: n.x, y: n.y, wx: w.x, wy: w.y, lines: n.type === "paint" && n.paint ? n.paint.lines.map((q) => ({ x: q.x, y: q.y })) : null }; }), moved: false };
        stage.setPointerCapture(ev.pointerId);
      }
      ev.preventDefault(); return;
    }
    if (!ev.shiftKey) { state.selection.clear(); redraw(); }
    state.marquee = { sx: ev.clientX, sy: ev.clientY, x: ev.clientX, y: ev.clientY, add: ev.shiftKey };
    updateMarquee(ev);
    ev.preventDefault();
  }
  function startResize(handle, node, p, ev) {
    if (!node || node.locked) return;
    const w = BR.data.worldOf(node), off = BR.data.parentOffset(node.id);
    state.resize = { id: node.id, handle: handle.getAttribute("data-handle"), sx: p.x, sy: p.y, x: w.x, y: w.y, w: node.width, h: node.height, off, lines: node.type === "paint" && node.paint ? node.paint.lines.map((q) => ({ x: q.x, y: q.y })) : null };
    stage.setPointerCapture(ev.pointerId);
    ev.preventDefault(); ev.stopPropagation();
  }
  function onMove(ev) {
    const p = toWorld(ev);
    if (state.junctionDrag) {
      const j = state.junctionDrag, dx = p.x - j.x, dy = p.y - j.y;
      j.ends.forEach((e) => { const n = BR.data.get(e.id); if (n && n.connector && n.connector[e.key]) n.connector[e.key].position = { x: Math.round(j.x + e.ox + dx), y: Math.round(j.y + e.oy + dy) }; }); BR.data.board.__routeOffsets = null;
      redraw(); return;
    }
    if (state.rightPan) {
      const g = state.rightPan, dx = ev.clientX - g.sx, dy = ev.clientY - g.sy;
      if (!g.active && Math.hypot(dx, dy) > 4) { g.active = true; stage.style.cursor = "grabbing"; }
      if (g.active) { view.state.tx = g.tx + dx; view.state.ty = g.ty + dy; redraw(); }
      return;
    }
    if (state.pan) { view.state.tx = state.pan.tx + ev.clientX - state.pan.sx; view.state.ty = state.pan.ty + ev.clientY - state.pan.sy; redraw(); return; }
    if (BR.connectorTool.move(p, ev)) return;
    if (state.drag) {
      const dx = (ev.clientX - state.drag.sx) / view.state.scale, dy = (ev.clientY - state.drag.sy) / view.state.scale;
      if (Math.abs(dx) + Math.abs(dy) > 1) state.drag.moved = true;
      state.drag.nodes.forEach((s) => {
        const n = BR.data.get(s.id), off = BR.data.parentOffset(s.id);
        const patch = { x: Math.round(s.wx + dx - off.x), y: Math.round(s.wy + dy - off.y) };
        BR.data.update(s.id, patch);
      });
      state.drag.nodes.forEach((s) => BR.data.settleContainer(s.id));
      redraw(); return;
    }
    if (state.mindmapDrag) { const els = document.elementsFromPoint(ev.clientX, ev.clientY); let tn = null; for (const e of els) { const g = e.closest && e.closest("[data-node-id]"); if (g) { const c = BR.data.get(g.getAttribute("data-node-id")); if (c && BR.mindmap.isMindMap(c)) { tn = c; break; } } } state.mindmapDrag.target = tn && BR.mindmap.isMindMap(tn) && tn.id !== state.mindmapDrag.id ? tn.id : null; return; }
    if (state.resize) {
      const r = state.resize; const dx = p.x - r.sx, dy = p.y - r.sy; let x = r.x, y = r.y, w = r.w, h = r.h;
      if (r.handle.includes("e")) w = Math.max(24, r.w + dx);
      if (r.handle.includes("s")) h = Math.max(24, r.h + dy);
      if (r.handle.includes("w")) { w = Math.max(24, r.w - dx); x = r.x + r.w - w; }
      if (r.handle.includes("n")) { h = Math.max(24, r.h - dy); y = r.y + r.h - h; }
      const off = BR.data.parentOffset(r.id), patch = { x: Math.round(x - off.x), y: Math.round(y - off.y), width: Math.round(w), height: Math.round(h) };
      if (r.lines) { const sx = r.w ? w / r.w : 1, sy = r.h ? h / r.h : 1; patch.paint = Object.assign({}, BR.data.get(r.id).paint, { lines: r.lines.map((q) => ({ x: q.x * sx, y: q.y * sy })) }); }
      const rn = BR.data.update(r.id, patch);
      if (rn && rn.type === "section") BR.data.settleAll(); else BR.data.settleContainer(r.id);
      redraw(); return;
    }
    if (state.marquee) { state.marquee.x = ev.clientX; state.marquee.y = ev.clientY; updateMarquee(ev); return; }
    if (state.paint) { const last = state.paint.points[state.paint.points.length - 1]; if (Math.hypot(p.x - last.x, p.y - last.y) > 2 / view.state.scale) { state.paint.points.push(p); BR.preview.paint(stage, state.paint.points, state.paint.type, view.state.scale); } return; }
    if (state.mode === "place") { if (BR.sectionTool) BR.sectionTool.move(p); return; }
    const hover = ev.target.closest && ev.target.closest("[data-node-id]");
    const hid = hover ? hover.getAttribute("data-node-id") : null;
    if (hid !== state.hoverId) { state.hoverId = hid; if (BR.ui) BR.ui.onHover(hid); }
  }
  function onUp(ev) {
    if (ev.type === "pointercancel" && BR.connectorTool && BR.connectorTool.state() !== "idle") { BR.connectorTool.cancel(); if (stage.hasPointerCapture(ev.pointerId)) stage.releasePointerCapture(ev.pointerId); return; }
    if (state.junctionDrag) { state.junctionDrag = null; save(); redraw(); if (stage.hasPointerCapture(ev.pointerId)) stage.releasePointerCapture(ev.pointerId); return; }
    if (state.rightPan) {
      const g = state.rightPan;
      state.rightPan = null; stage.style.cursor = "default";
      if (stage.hasPointerCapture(ev.pointerId)) stage.releasePointerCapture(ev.pointerId);
      if (g.active || g.chord) state.rightMenuSuppress = true;
      return;
    }
    if (state.pan) { state.pan = null; if (stage.hasPointerCapture(ev.pointerId)) stage.releasePointerCapture(ev.pointerId); }
    if (BR.connectorTool.finish(toWorld(ev), ev)) return;
    if (state.mindmapDrag) {
      const md = state.mindmapDrag; state.mindmapDrag = null;
      if (stage.hasPointerCapture(ev.pointerId)) stage.releasePointerCapture(ev.pointerId);
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const g = el && el.closest && el.closest("[data-node-id]"); const tn = g ? BR.data.get(g.getAttribute("data-node-id")) : null;
      const t = (tn && BR.mindmap.isMindMap(tn) && tn.id !== md.id) ? tn : (md.target ? BR.data.get(md.target) : null);
      if (t && BR.mindmap.isMindMap(t) && t.id !== md.id) BR.mindmap.reparent(md.id, t.id);
      else redraw();
      return;
    }
    if (state.drag) { const moved = state.drag.moved, ids = state.drag.nodes.map((s) => s.id); state.drag = null; if (moved) { if (ids.some((id) => BR.data.get(id) && BR.data.get(id).type === "section")) BR.data.settleAll(); else ids.forEach((id) => BR.data.settleContainer(id)); save(); redraw(); if (BR.ui) BR.ui.refreshProperties(); } else if (BR.ui && state.selection.size === 1) BR.ui.showToolbarForSelection(); }
    if (state.resize) { const id = state.resize.id, rz = state.resize, nd = BR.data.get(id), was = nd && nd.type === "section"; state.resize = null; if (nd && BR.table && BR.table.isTable(nd)) BR.table.ops.fit(id, nd.width, nd.height, rz.w, rz.h);
      if (nd && nd.type === "group") BR.data.scaleGroupMembers(id, rz.w, rz.h, nd.width, nd.height);
      if (nd && nd.type === "life_line" && BR.sequence) BR.sequence.afterResize(id);
      if (nd && nd.type === "activation") { nd.width = 24; if (nd.parent_id) { const pp = BR.data.get(nd.parent_id); if (pp) { nd.x = Math.round((pp.width - 24) / 2); nd.y = Math.max(0, Math.min(pp.height - 46 - 24, nd.y)); } } } if (was) BR.data.settleAll(); else BR.data.settleContainer(id); save(); redraw(); if (BR.ui) BR.ui.refreshProperties(); }
    if (state.marquee) { finishMarquee(); }
    if (state.paint) { finishPaint(); }
  }
  function finishMarquee() {
    const m = state.marquee; state.marquee = null; marqueeEl.style.display = "none";
    const r = wrap.getBoundingClientRect();
    const x1 = Math.min(m.sx, m.x) - r.left, x2 = Math.max(m.sx, m.x) - r.left, y1 = Math.min(m.sy, m.y) - r.top, y2 = Math.max(m.sy, m.y) - r.top;
    if (x2 - x1 < 4 && y2 - y1 < 4) { if (!m.add) { state.selection.clear(); redraw(); } return; }
    if (!m.add) state.selection.clear();
    BR.data.board.nodes.forEach((n) => {
      if (n.type === "section") return;
      const w = BR.data.worldOf(n);
      const a = toScreen({ x: w.x, y: w.y });
      const b = toScreen({ x: w.x + n.width, y: w.y + n.height });
      if (a.x >= x1 && b.x <= x2 && a.y >= y1 && b.y <= y2) state.selection.add(n.id);
    });
    redraw(); if (BR.ui) BR.ui.showToolbarForSelection();
  }
  function updateMarquee(ev) {
    const r = wrap.getBoundingClientRect();
    const x1 = Math.min(state.marquee.sx, ev.clientX), y1 = Math.min(state.marquee.sy, ev.clientY);
    const x2 = Math.max(state.marquee.sx, ev.clientX), y2 = Math.max(state.marquee.sy, ev.clientY);
    Object.assign(marqueeEl.style, { display: "block", left: `${x1 - r.left}px`, top: `${y1 - r.top}px`, width: `${x2 - x1}px`, height: `${y2 - y1}px` });
  }
  function placeNode(kind, p) {
    const spec = kind;
    let node;
    const shape = spec.type === "composite_shape" ? spec.shape : undefined;
    const [w, h] = defaultBox(shape, spec.type);
    node = BR.data.createNode(spec.type, { x: Math.round(p.x - w / 2), y: Math.round(p.y - h / 2), width: w, height: h, shape, text: spec.type === "text_shape" ? "文字" : spec.type === "sticky_note" ? "便签" : "", paintType: spec.paintType });
    const sec = BR.data.sectionAt(p.x, p.y);
    if (sec) { const sw = BR.data.worldOf(sec); node.parent_id = sec.id; node.x = Math.round(p.x - w / 2 - sw.x); node.y = Math.round(p.y - h / 2 - sw.y); }
    clearTemp();
    BR.data.add(node); save(); selectOnly(node.id); ensureVisible(node); redraw();
    if (BR.ui) BR.ui.onCreated(node);
  }
  function ensureVisible(n) {
    const w = BR.data.worldOf(n);
    const a = view.project(w.x, w.y), b = view.project(w.x + n.width, w.y + n.height);
    const r = wrap.getBoundingClientRect();
    let dx = 0, dy = 0;
    if (a.x < 8) dx = 8 - a.x; else if (b.x > r.width - 8) dx = r.width - 8 - b.x;
    if (a.y < 8) dy = 8 - a.y; else if (b.y > r.height - 8) dy = r.height - 8 - b.y;
    view.state.tx += dx; view.state.ty += dy;
  }
  function defaultBox(shape, type) {
    if (type === "section") return [360, 240];
    if (type === "sticky_note") return [180, 140];
    if (type === "text_shape") return [180, 44];
    if (shape === "ellipse" || shape === "circle" || shape === "star" || shape === "sun") return [120, 120];
    if (shape === "pentagon" || shape === "octagon" || shape === "gear" || shape === "target") return [140, 140];
    if (shape === "arrow_right" || shape === "arrow_left" || shape === "arrow_up" || shape === "arrow_down" || shape === "double_arrow" || shape === "chevron") return [170, 90];
    if (shape === "plus" || shape === "minus" || shape === "times" || shape === "check" || shape === "question" || shape === "exclamation") return [110, 110];
    if (shape === "cylinder" || shape === "cube") return [150, 130];
    if (shape === "lightning") return [100, 150];
    if (shape === "banner" || shape === "ribbon") return [220, 110];
    if (shape === "diamond" || shape === "hexagon") return [160, 100];
    return [170, 88];
  }
  function finishPaint() {
    const p = state.paint; state.paint = null; clearTemp();
    if (!p || p.points.length < 2) { redraw(); return; }
    const xs = p.points.map((q) => q.x), ys = p.points.map((q) => q.y);
    const minX = Math.min(...xs), minY = Math.min(...ys);
    if (BR.history && BR.history.pushNow) BR.history.pushNow();
    const node = BR.data.createNode("paint", { paintType: p.type, lines: p.points.map((q) => ({ x: Math.round(q.x - minX), y: Math.round(q.y - minY) })), x: Math.min(...xs), y: Math.min(...ys), width: Math.max(...xs) - Math.min(...xs), height: Math.max(...ys) - Math.min(...ys), color: p.type === "marker" ? "#2563eb" : "#fbbf24" });
    const sec = BR.data.sectionAt(node.x + node.width / 2, node.y + node.height / 2);
    if (sec) { const sw = BR.data.worldOf(sec); node.parent_id = sec.id; node.x -= sw.x; node.y -= sw.y; }
    BR.data.add(node); save(); selectOnly(node.id); setMode("paint", p.type); redraw();
  }
  function onDbl(ev) {
    if (BR.connectorTool && BR.connectorTool.state() !== "idle") return;
    const cellEl = ev.target.closest && ev.target.closest("[data-cell]");
    if (cellEl && BR.table && BR.ui && BR.ui.editCell) { const owner = cellEl.closest("[data-node-id]"); const parts = cellEl.getAttribute("data-cell").split(","); BR.ui.editCell(owner && owner.getAttribute("data-node-id"), Number(parts[0]), Number(parts[1])); return; }
    if (BR.table && BR.ui && BR.ui.editCell) {
      const dblP2 = toWorld(ev);
      let hitCell = null;
      document.querySelectorAll(".table-cell[data-cell]").forEach((el) => {
        if (hitCell) return; const b = el.getBBox();
        if (dblP2.x >= b.x && dblP2.x <= b.x + b.width && dblP2.y >= b.y && dblP2.y <= b.y + b.height) hitCell = el;
      });
      if (hitCell) { const owner = hitCell.closest("[data-node-id]"); const parts = hitCell.getAttribute("data-cell").split(","); BR.ui.editCell(owner && owner.getAttribute("data-node-id"), Number(parts[0]), Number(parts[1])); return; }
    }
    const segEl = ev.target.closest && ev.target.closest("[data-seg-u]");
    if (segEl && BR.ui && BR.ui.editSegmentText) { BR.ui.editSegmentText(segEl.getAttribute("data-owner"), Number(segEl.getAttribute("data-seg-u")), segEl.getAttribute("data-text-u") == null ? null : Number(segEl.getAttribute("data-text-u"))); return; }
    const dblP = toWorld(ev);
    let segHit = null;
    document.querySelectorAll(".connector-segment-text").forEach((el) => {
      if (segHit) return;
      const b = el.getBBox();
      if (dblP.x >= b.x - 4 && dblP.x <= b.x + b.width + 4 && dblP.y >= b.y - 4 && dblP.y <= b.y + b.height + 4) segHit = el;
    });
    if (segHit && BR.ui && BR.ui.editSegmentText) { BR.ui.editSegmentText(segHit.getAttribute("data-owner"), Number(segHit.getAttribute("data-seg-u")), segHit.getAttribute("data-text-u") == null ? null : Number(segHit.getAttribute("data-text-u"))); return; }
    const el = ev.target.closest && ev.target.closest("[data-node-id]");
    let n = el ? BR.data.get(el.getAttribute("data-node-id")) : null;
    if (!n) {
      const p = toWorld(ev);
      n = [...BR.data.board.nodes].filter((x) => x.type !== "connector" && x.type !== "paint" && x.type !== "section").map((x) => BR.data.worldOf(x)).filter((x) => p.x >= x.x && p.x <= x.x + x.width && p.y >= x.y && p.y <= x.y + x.height).sort((a, b) => (b.z_index || 0) - (a.z_index || 0))[0] || null;
      const raw = n ? BR.data.get(n.id) : null; n = raw || n;
    }
    if (!n && BR.render.connectorAt) { const c = BR.render.connectorAt(toWorld(ev), 12); if (c) n = BR.data.get(c.id); }
    if (n && BR.mindmap && BR.mindmap.isMindMap(n)) { if (n.locked) { if (BR.ui) BR.ui.toast("节点已锁定，先解锁再编辑"); return; } if (BR.ui) BR.ui.editText(n.id); return; }
    if (!n || n.type === "paint") return;
    if (BR.ui) BR.ui.openProperty(n.id);
    if (BR.payload && BR.payload.isPayload(n)) setTimeout(() => { const f = n.type === "image" ? document.getElementById("prop-img-url") : document.getElementById("prop-svg-code"); if (f) f.focus(); }, 0);
  }
  function onKeyDown(ev) {
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
    if (document.getElementById("cvn-context")) return;
    if (ev.key === "Escape") {
      if (BR.sectionTool && BR.sectionTool.cancel()) { ev.preventDefault(); return; }
      if (BR.connectorTool && BR.connectorTool.cancel()) { ev.preventDefault(); return; }
      if (state.mode !== "select") setMode("select");
      else clearSelection();
      clearTemp(); if (BR.ui) BR.ui.hideToolbar(); return;
    }
    if (ev.key === " ") { state.space = true; stage.style.cursor = "grab"; ev.preventDefault(); }
    if (state.selection.size && !state.mode.match(/paint|place|connector/)) {
      const mmNode = selectedNodes().find((n) => BR.mindmap && BR.mindmap.isMindMap(n));
      if (mmNode && !ev.ctrlKey && !ev.metaKey) {
        if (ev.key === "Tab") { ev.preventDefault(); BR.mindmap.addChild(mmNode.id); return; }
        if (ev.key === "Enter") { ev.preventDefault(); BR.mindmap.addSibling(mmNode.id); return; }
        if (ev.key === "F2") { ev.preventDefault(); if (!mmNode.locked) BR.ui.editText(mmNode.id); return; }
        if (ev.key === " ") { ev.preventDefault(); BR.mindmap.toggleCollapse(mmNode.id); return; }
      }
      if (ev.key === "Delete" || ev.key === "Backspace") {
        const locked = selectedNodes().filter((n) => n.locked || BR.data.isLockedByAncestor(n.id));
        if (locked.length) { if (BR.ui) BR.ui.status(`已锁定 ${locked.length} 个节点，无法删除`); return; }
        [...state.selection].forEach((id) => BR.data.remove(id));
        state.selection.clear(); save(); redraw(); if (BR.ui) BR.ui.hideToolbar(); ev.preventDefault(); return;
      }
      if (ev.key === "ArrowLeft" || ev.key === "ArrowRight" || ev.key === "ArrowUp" || ev.key === "ArrowDown") {
        const d = ev.shiftKey ? 10 : 1; const dx = ev.key === "ArrowLeft" ? -d : ev.key === "ArrowRight" ? d : 0; const dy = ev.key === "ArrowUp" ? -d : ev.key === "ArrowDown" ? d : 0;
        selectedNodes().filter((n) => !n.locked && !BR.data.isLockedByAncestor(n.id)).forEach((n) => BR.data.update(n.id, { x: n.x + dx, y: n.y + dy }));
        save(); redraw(); ev.preventDefault();
      }
      if (ev.key === "]" || ev.key === "[") { const delta = ev.key === "]" ? 1 : -1; selectedNodes().forEach((n) => BR.data.update(n.id, { z_index: (n.z_index || 0) + delta })); save(); redraw(); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "g") {
        ev.preventDefault();
        if (ev.shiftKey) {
          const g = selectedNodes().find((n) => n.type === "group");
          if (g && BR.data.ungroup(g.id)) { state.selection.clear(); save(); redraw(); if (BR.ui) BR.ui.hideToolbar(); if (BR.ui) BR.ui.status("已解组"); }
        } else {
          const g = BR.data.groupSelection([...state.selection]);
          if (g) { state.selection = new Set([g.id]); save(); redraw(); if (BR.ui) BR.ui.showToolbarForSelection(); }
        }
        return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "d") { duplicateSelection(); ev.preventDefault(); }
    }
  }
  function onKeyUp(ev) { if (ev.key === " ") { state.space = false; stage.style.cursor = state.mode === "select" ? "default" : "crosshair"; } }
  function duplicateSelection() {
    const nodes = selectedNodes();
    const guard = BR.data.copyGuard(nodes);
    if (!guard.ok) { if (BR.ui) BR.ui.toast(guard.reason); return false; }
    if (BR.history && BR.history.pushNow) BR.history.pushNow();
    const selectedSet = new Set(nodes.map((n) => n.id));
    const roots = nodes.filter((n) => { let p = n.parent_id, seen = new Set([n.id]); while (p && !seen.has(p)) { if (selectedSet.has(p)) return false; seen.add(p); const par = BR.data.get(p); p = par && par.parent_id; } return true; });
    const subtree = BR.data.collectSubtree(nodes.map((n) => n.id));
    const map = {}; subtree.forEach((n) => { map[n.id] = BR.data.uid(n.type); });
    const rootIds = new Set(roots.map((n) => n.id));
    const base = BR.data.maxZ() + 1;
    subtree.forEach((n) => {
      const c = JSON.parse(JSON.stringify(n)); c.id = map[n.id]; c.parent_id = n.parent_id && map[n.parent_id] ? map[n.parent_id] : null; c.__noAuto = true;
      if (rootIds.has(n.id)) { c.x += 24; c.y += 24; }
      c.z_index = base + (Number(n.z_index) || 0);
      BR.data.add(c);
    });
    const newIds = roots.map((n) => map[n.id]);
    if (newIds.length && BR.anchor) BR.anchor.spreadAll();
    state.selection = new Set(newIds); save(); redraw();
    return true;
  }
  function clearTemp() { const g = document.getElementById("cvn-temp"); if (g) g.innerHTML = ""; }
  function updateGhost(p) {
    if (state.mode !== "place" || !state.placement) return;
    if (p) state.ghost = p;
    const q = state.ghost; if (!q) return;
    const spec = state.placement; const [w, h] = defaultBox(spec.shape, spec.type);
    BR.preview.ghost(stage, q, spec, w, h, view.state.scale);
  }
  function fit(padding = 80) {
    const b = BR.render.bounds(BR.data.board, new Set(BR.data.board.nodes.map((n) => n.id)));
    const r = wrap.getBoundingClientRect();
    if (!b.w || !b.h) return;
    const scale = Math.max(MIN, Math.min(2, Math.min((r.width - padding * 2) / b.w, (r.height - padding * 2) / b.h)));
    view.state.scale = scale;
    view.state.tx = r.width / 2 - (b.x + b.w / 2) * scale;
    view.state.ty = r.height / 2 - (b.y + b.h / 2) * scale;
    redraw(); if (BR.ui) BR.ui.refreshZoom();
  }
  BR.canvas = { mount, fit, selectOnly, toggleSelect, clearSelection, setMode, placeNode, duplicateSelection, toWorld, toScreen, view, state, redraw };
})();
