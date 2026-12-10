/* 两点式放置工具：所有可放置元素通用；idle → armed → firstCorner → done，Esc/右键取消。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  let stage, stageState = "idle", start = null, cur = null, spec = null, preview = null;
  function mount(stageEl) {
    stage = stageEl;
    preview = document.createElementNS("http://www.w3.org/2000/svg", "g");
    preview.id = "cvn-section-preview";
    (stage.querySelector("#world") || stage).appendChild(preview);
  }
  function arm(s) { stageState = "armed"; spec = s || { type: "section", label: "分区" }; start = null; cur = null; if (preview) preview.innerHTML = ""; if (BR.preview && stage) BR.preview.clear(stage); }
  function boxFor(p) {
    const x = Math.min(start.x, p.x), y = Math.min(start.y, p.y), w = Math.abs(p.x - start.x), h = Math.abs(p.y - start.y);
    return { x, y, w, h };
  }
  function draw() { if (!start || !cur || !spec) return; const b = boxFor(cur); BR.preview.draw(stage, spec, b.x, b.y, b.w, b.h, BR.canvas.view.state.scale); }
  function down(p) {
    if (stageState === "armed") { start = p; cur = p; stageState = "firstCorner"; draw(); return true; }
    if (stageState === "firstCorner") {
      const b = boxFor(p); stageState = "done"; if (preview) preview.innerHTML = ""; if (BR.preview) BR.preview.clear(stage);
      const isPaint = spec.type === "paint";
      if (isPaint ? Math.hypot(b.w, b.h) < 24 : (b.w < 24 || b.h < 24)) { BR.canvas.setMode("select"); if (BR.ui) BR.ui.onToolCancel(); if (BR.ui) BR.ui.status("区域太小，已取消"); return true; }
      const type = spec.type, shape = spec.shape;
      const n = type === "paint"
        ? BR.data.createNode("paint", { paintType: spec.paintType, lines: [{ x: start.x, y: start.y }, { x: p.x, y: p.y }], color: spec.paintType === "marker" ? "#2563eb" : "#fbbf24" })
        : BR.data.createNode(type, { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.w), height: Math.round(b.h), shape, text: type === "text_shape" ? "文字" : type === "sticky_note" ? "便签" : "", title: type === "section" ? "新建分区" : undefined, paintType: spec.paintType });
      const sec = BR.data.sectionAt(b.x + b.w / 2, b.y + b.h / 2);
      if (sec && type !== "section") { const sw = BR.data.worldOf(sec); n.parent_id = sec.id; n.x = Math.round(n.x - sw.x); n.y = Math.round(n.y - sw.y); }
      BR.data.add(n); if (type === "section") BR.data.settleAll(); BR.data.save();
      if (isPaint) { BR.canvas.setMode("place", spec); if (BR.ui) BR.ui.status("画笔：继续两点式绘制，右键返回选取"); BR.render.draw(); return true; }
      BR.canvas.setMode("select"); BR.canvas.selectOnly(n.id); BR.render.draw(); if (BR.ui) BR.ui.onCreated(n);
      return true;
    }
    return false;
  }
  function move(p) { if (stageState !== "firstCorner") return false; cur = p; draw(); return true; }
  function cancel() {
    if (stageState !== "armed" && stageState !== "firstCorner") return false;
    stageState = "idle"; start = null; cur = null; spec = null; if (preview) preview.innerHTML = ""; if (BR.preview) BR.preview.clear(stage);
    BR.canvas.setMode("select"); if (BR.ui && BR.ui.onToolCancel) BR.ui.onToolCancel(); return true;
  }
  function state() { return stageState; }
  BR.sectionTool = { mount, arm, down, move, cancel, state };
})();
