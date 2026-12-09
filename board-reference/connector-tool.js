/* 连线工具：连接点/工具栏拖线、实时路由、吸附高亮、独立锚点拖拽。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  let stage, wrap, drag = null;
  const scale = () => BR.canvas.view.state.scale;
  const world = (id) => BR.data.worldOf(BR.data.get(id));
  function mount(stageEl, wrapEl) { stage = stageEl; wrap = wrapEl; }
  function record(id, a) { return { attached_object: { id, snap_to: a.side, position: a.position } }; }
  function findTarget(cx, cy, exclude) {
    const el = document.elementFromPoint(cx, cy);
    const nodeEl = el && el.closest && el.closest("[data-node-id]");
    const n = nodeEl ? BR.data.get(nodeEl.getAttribute("data-node-id")) : null;
    return n && n.id !== exclude && n.type !== "connector" && n.type !== "paint" && n.type !== "section" ? n : null;
  }
  function snapFor(n, p) {
    const w = BR.data.worldOf(n), a = BR.anchor.nearest(w, p);
    return { node: w, side: a.side, position: a.position, point: BR.anchor.point(w, a.side, a.position) };
  }
  function startPort(port, source, ev) {
    if (!source) return;
    const side = port.getAttribute("data-port"), w = BR.data.worldOf(source);
    drag = { kind: "port", source: source.id, side, start: BR.anchor.point(w, side, 0.5), shape: "right_angled_polyline" };
    BR.preview.connector(stage, drag.start, drag.start, drag.shape, scale(), null);
    stage.setPointerCapture(ev.pointerId); ev.preventDefault(); ev.stopPropagation();
  }
  function startFrom(node, p, ev) {
    if (!node) return;
    const w = BR.data.worldOf(node), a = BR.anchor.nearest(w, p);
    drag = { kind: "connector", source: node.id, start: BR.anchor.point(w, a.side, a.position), startAnchor: a, shape: "right_angled_polyline" };
    BR.preview.connector(stage, drag.start, p, drag.shape, scale(), null);
    stage.setPointerCapture(ev.pointerId); ev.preventDefault(); ev.stopPropagation();
  }
  function move(p, ev) {
    if (!drag) return false;
    if (drag.kind === "end") {
      const c = BR.data.get(drag.id); if (!c) return false;
      const attached = drag.attachedId ? BR.data.get(drag.attachedId) : null;
      const target = attached || findTarget(ev.clientX, ev.clientY, null);
      if (target) {
        const s = snapFor(target, p);
        c.connector[drag.end] = record(target.id, s);
        BR.preview.snap(stage, s, scale());
      } else {
        c.connector[drag.end] = { position: { x: Math.round(p.x), y: Math.round(p.y) } };
        BR.preview.clear(stage);
      }
      BR.render.draw(); return true;
    }
    const target = findTarget(ev.clientX, ev.clientY, drag.source);
    let end = p, snap = null;
    if (target) { snap = snapFor(target, p); end = snap.point; }
    let start = drag.start;
    if (drag.kind === "connector") {
      const w = world(drag.source), a = BR.anchor.nearest(w, end);
      drag.startAnchor = a; start = BR.anchor.point(w, a.side, a.position);
    }
    drag.end = end; drag.target = target; drag.endAnchor = snap;
    BR.preview.connector(stage, start, end, drag.shape, scale(), snap);
    return true;
  }
  function finish(p, ev) {
    if (!drag) return false;
    const d = drag; drag = null; BR.preview.clear(stage);
    if (d.kind === "end") {
      const c = BR.data.get(d.id);
      if (c) { BR.anchor.spread(c.connector.start?.attached_object?.id); BR.anchor.spread(c.connector.end?.attached_object?.id); BR.data.save(); BR.render.draw(); }
      return true;
    }
    const source = d.source;
    const start = d.kind === "port" ? record(source, { side: d.side, position: 0.5 }) : record(source, d.startAnchor || { side: "right", position: 0.5 });
    const target = d.target;
    const end = target ? record(target.id, { side: d.endAnchor?.side, position: d.endAnchor?.position }) : { position: { x: Math.round(d.end.x), y: Math.round(d.end.y) } };
    if (target && target.id === source) { BR.render.draw(); return true; }
    if (d.kind === "port" && !target) { BR.render.draw(); return true; }
    const n = BR.data.createNode("connector", { start, end, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    BR.data.add(n);
    BR.anchor.spread(source); if (target) BR.anchor.spread(target.id);
    BR.data.save(); BR.canvas.selectOnly(n.id); BR.render.draw(); if (BR.ui) BR.ui.onCreated(n);
    return true;
  }
  function startEnd(handle, ev) {
    const id = handle.getAttribute("data-owner"), end = handle.getAttribute("data-end");
    const c = BR.data.get(id);
    const rec = c && c.connector ? c.connector[end] : null;
    drag = { kind: "end", id, end, attachedId: rec && rec.attached_object ? rec.attached_object.id : null };
    stage.setPointerCapture(ev.pointerId); ev.preventDefault(); ev.stopPropagation();
  }
  BR.connectorTool = { mount, startPort, startFrom, startEnd, move, finish, findTarget };
})();
