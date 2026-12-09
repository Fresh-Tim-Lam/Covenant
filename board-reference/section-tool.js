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
  function arm() { stageState = "armed"; start = null; cur = null; if (preview) preview.innerHTML = ""; }
  function draw() {
    if (!start || !cur) return;
    const x = Math.min(start.x, cur.x), y = Math.min(start.y, cur.y), w = Math.abs(cur.x - start.x), h = Math.abs(cur.y - start.y);
    const s = BR.canvas.view.state.scale;
    preview.innerHTML = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#eef4ff" fill-opacity=".35" stroke="#2563eb" stroke-width="${1.5 / s}" stroke-dasharray="${7 / s} ${4 / s}"/><text x="${x + 10}" y="${y + 20}" font-size="12" fill="#2563eb">${Math.round(w)} × ${Math.round(h)}</text>`;
  }
  function down(p) {
    if (stageState === "armed") { start = p; cur = p; stageState = "firstCorner"; draw(); return true; }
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
  function move(p) { if (stageState !== "firstCorner") return false; cur = p; draw(); return true; }
  function cancel() {
    if (stageState !== "armed" && stageState !== "firstCorner") return false;
    stageState = "idle"; start = null; cur = null; if (preview) preview.innerHTML = "";
    BR.canvas.setMode("select"); return true;
  }
  function state() { return stageState; }
  BR.sectionTool = { mount, arm, down, move, cancel, state };
})();
