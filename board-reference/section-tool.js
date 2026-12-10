/* 两点式分区工具：idle → armed → firstCorner → done；Esc/右键取消。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  let stage, stageState = "idle", start = null, cur = null, preview = null;
  function mount(stageEl) {
    stage = stageEl;
    preview = document.createElementNS("http://www.w3.org/2000/svg", "g");
    preview.id = "cvn-section-preview";
    (stage.querySelector("#world") || stage).appendChild(preview);
  }
  function arm() { stageState = "armed"; start = null; cur = null; if (preview) preview.innerHTML = ""; if (BR.preview && stage) BR.preview.clear(stage); }
  function draw() {
    if (!start) return;
    const s = BR.canvas.view.state.scale;
    preview.innerHTML = `<path class="section-corner" d="M${start.x - 7},${start.y}H${start.x + 7}M${start.x},${start.y - 7}V${start.y + 7}" fill="none" stroke="#2563eb" stroke-width="${2 / s}" stroke-linecap="round"/>`;
  }
  function down(p) {
    if (stageState === "armed") { start = p; cur = p; stageState = "firstCorner"; if (BR.preview) BR.preview.clear(stage); draw(); return true; }
    if (stageState === "firstCorner") {
      const x = Math.min(start.x, p.x), y = Math.min(start.y, p.y), w = Math.abs(p.x - start.x), h = Math.abs(p.y - start.y);
      stageState = "done"; preview.innerHTML = "";
      if (w >= 24 && h >= 24) {
        const n = BR.data.createNode("section", { x, y, width: w, height: h, title: "新建分区" });
        BR.data.add(n); BR.data.save(); BR.canvas.setMode("select"); BR.canvas.selectOnly(n.id); BR.render.draw(); if (BR.ui) BR.ui.onCreated(n);
      } else { BR.canvas.setMode("select"); BR.render.draw(); }
      return true;
    }
    return false;
  }
  function move(p) { if (stageState !== "firstCorner") return false; cur = p; return true; }
  function cancel() {
    if (stageState !== "armed" && stageState !== "firstCorner") return false;
    stageState = "idle"; start = null; cur = null; if (preview) preview.innerHTML = "";
    BR.canvas.setMode("select"); return true;
  }
  function state() { return stageState; }
  BR.sectionTool = { mount, arm, down, move, cancel, state };
})();
