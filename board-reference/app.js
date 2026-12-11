/* 飞书画板参照实现 · 启动、全局 API、粗粒度撤销/重做。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  let suppress = false;
  let stack = [], index = -1, timer = 0;

  function snapshot() { return BR.data.board ? JSON.stringify(BR.data.board) : ""; }
  function pushNow() {
    if (suppress) return;
    const s = snapshot(); if (!s || stack[index] === s) return;
    stack = stack.slice(0, index + 1); stack.push(s); if (stack.length > 40) stack.shift(); index = stack.length - 1;
    buttons();
  }
  function schedule() { clearTimeout(timer); timer = setTimeout(pushNow, 260); }
  function restore(s) {
    suppress = true;
    try { BR.data.load(JSON.parse(s)); BR.data.save(); BR.render.draw(); } finally { suppress = false; }
    BR.canvas.clearSelection(); buttons();
  }
  function undo() { pushNow(); if (index <= 0) return false; index--; restore(stack[index]); BR.ui.status("已撤销"); return true; }
  function redo() { if (index >= stack.length - 1) return false; index++; restore(stack[index]); BR.ui.status("已重做"); return true; }
  function buttons() {
    const u = document.getElementById("btn-undo"), r = document.getElementById("btn-redo");
    if (u) u.disabled = index <= 0;
    if (r) r.disabled = index >= stack.length - 1;
  }
  BR.history = { undo, redo, pushNow };

  function syncOwnership() {
    const mode = BR.data.settings.ownershipMode;
    document.querySelectorAll("#ownership-toggle button[data-mode]").forEach((b) => { const on = b.dataset.mode === mode; b.classList.toggle("active", on); b.setAttribute("aria-pressed", String(on)); });
  }
  function bindOwnership() {
    const box = document.getElementById("ownership-toggle");
    if (!box) return;
    box.addEventListener("click", (ev) => {
      const b = ev.target.closest && ev.target.closest("button[data-mode]"); if (!b) return;
      const mode = BR.data.setOwnershipMode(b.dataset.mode); syncOwnership(); BR.render.draw();
      if (BR.ui) BR.ui.status(mode === "first" ? "归属策略：先占有（已有归属不被抢）" : "归属策略：后来者（新分区按面积占比可抢占）");
    });
    syncOwnership();
  }
  function boot() {
    BR.data.boot();
    BR.render.mount(document.getElementById("stage"));
    BR.ui.mount();
    BR.canvas.mount(document.getElementById("stage"), document.getElementById("canvas-wrap"), document.getElementById("marquee"));
    BR.connectorTool.mount(document.getElementById("stage"), document.getElementById("canvas-wrap"));
    BR.sectionTool.mount(document.getElementById("stage"));
    BR.context.mount(document.getElementById("canvas-wrap"));
    bindOwnership();
    const board = BR.data.board;
    document.getElementById("doc-title").textContent = board.whiteboard.title || "画板";
    document.title = `${board.whiteboard.title || "画板"} · Board Reference`;
    BR.data.subscribe(schedule);
    BR.anchor.spreadAll(); BR.data.save();
    pushNow();
    BR.canvas.fit();
    BR.render.draw();
    BR.ui.status(`就绪 · ${board.nodes.length} 个节点 · 左键框选，空格拖动，滚轮缩放`);
    document.getElementById("text-save").addEventListener("click", (ev) => {
      ev.preventDefault();
      const dlg = document.getElementById("text-dialog"); dlg.returnValue = "ok"; dlg.close();
    });
    window.addEventListener("keydown", (ev) => {
      if (/^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName)) return;
      const cs = BR.connectorTool && BR.connectorTool.state();
      if (cs && cs !== "idle" && ((ev.ctrlKey || ev.metaKey) && ["z", "y", "d"].includes(ev.key.toLowerCase()) || ev.key === "Delete" || ev.key === "Backspace")) {
        ev.preventDefault(); if (BR.ui) BR.ui.toast("连线操作中不能撤销/复制/删除"); return;
      }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "z") { ev.preventDefault(); if (ev.shiftKey) redo(); else undo(); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "y") { ev.preventDefault(); redo(); }
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === "s") { ev.preventDefault(); BR.data.save(); BR.ui.toast("已保存到 localStorage"); }
    });
    window.addEventListener("beforeunload", () => BR.data.save());
  }

  function getBoard() { return JSON.parse(JSON.stringify(BR.data.board)); }
  function setBoard(board) {
    BR.data.load(board); BR.data.save();
    const title = BR.data.board.whiteboard.title;
    document.getElementById("doc-title").textContent = title;
    BR.canvas.clearSelection(); BR.canvas.fit();
    BR.history.pushNow(); BR.ui.status("BoardReference.setBoard 已写入");
    return getBoard();
  }
  function addNode(partial) {
    const p = Object.assign({}, partial || {});
    const type = p.type || "composite_shape";
    const node = BR.data.createNode(type, p);
    if (p.text && typeof p.text === "object") node.text = Object.assign(node.text, p.text);
    if (p.style) node.style = Object.assign(node.style, p.style);
    if (p.id) node.id = p.id;
    if (p.z_index != null) node.z_index = p.z_index;
    if (p.parent_id) node.parent_id = p.parent_id;
    if (p.sticky_note) node.sticky_note = Object.assign(node.sticky_note || {}, p.sticky_note);
    if (p.connector) node.connector = Object.assign(node.connector || {}, p.connector);
    BR.data.add(node); BR.data.save(); BR.history.pushNow(); BR.render.draw();
    return node.id;
  }
  function updateNode(id, patch) { const n = BR.data.update(id, patch); if (n) { BR.data.save(); BR.history.pushNow(); BR.render.draw(); } return n; }
  function removeNode(id) { BR.data.remove(id); BR.data.save(); BR.history.pushNow(); BR.render.draw(); return true; }
  function addConnector(start, end, opts) {
    const id = addNode(Object.assign({ type: "connector", start, end, flow: "right_angled_polyline", arrow: "triangle_arrow" }, opts || {}));
    const n = BR.data.get(id);
    if (n) ["start", "end"].forEach((k) => { const at = n.connector && n.connector[k] && n.connector[k].attached_object; if (at && at.id) BR.anchor.spread(at.id); });
    BR.data.save(); BR.render.draw();
    return id;
  }
  function exportJSON() { return BR.data.exportJSON(); }
  function importJSON(text) { const b = setBoard(JSON.parse(text)); return b; }
  function selectNode(id) { BR.canvas.selectOnly(id); BR.data.board.nodes.some((n) => n.id === id); return id; }

  window.BoardReference = {
    version: "1",
    getBoard, setBoard, addNode, updateNode, removeNode, addConnector,
    getNode: (id) => JSON.parse(JSON.stringify(BR.data.get(id) || null)),
    selectNode, exportJSON, importJSON, fit: () => BR.canvas.fit(),
    get selected() { return [...BR.state.selection]; },
    schema: { types: ["composite_shape", "text_shape", "sticky_note", "connector", "paint", "section"], shapes: BR.data.SHAPES.map((s) => s.type) },
  };
  window.board = window.BoardReference || null;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
