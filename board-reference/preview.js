/* 拖拽预览：连线路由、吸附高亮、画笔、放置/分区虚线框。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const NS = "http://www.w3.org/2000/svg";
  function temp(stage) {
    let g = stage.querySelector("#cvn-temp");
    if (!g) { g = document.createElementNS(NS, "g"); g.id = "cvn-temp"; (stage.querySelector("#world") || stage).appendChild(g); } g.setAttribute("pointer-events", "none");
    return g;
  }
  function markHtml(pick, scale) {
    if (!pick) return "";
    const s = scale || 1;
    if (pick.kind === "element" || pick.kind === "container") {
      const sn = pick.snap; if (!sn || !sn.node || !sn.point) return "";
      return `<rect class="snap-halo" x="${sn.node.x - 3}" y="${sn.node.y - 3}" width="${sn.node.width + 6}" height="${sn.node.height + 6}" rx="8" fill="none" stroke="#16a34a" stroke-width="${2 / s}" stroke-dasharray="${5 / s} ${3 / s}"/><circle class="snap-mark" cx="${sn.point.x}" cy="${sn.point.y}" r="${6 / s}" fill="#16a34a" stroke="#fff" stroke-width="${2 / s}"/>`;
    }
    if (!Number.isFinite(pick.x) || !Number.isFinite(pick.y)) return "";
    return `<circle class="snap-mark" cx="${pick.x}" cy="${pick.y}" r="${7 / s}" fill="#16a34a" fill-opacity=".9" stroke="#fff" stroke-width="${2 / s}"/><circle class="snap-halo" cx="${pick.x}" cy="${pick.y}" r="${12 / s}" fill="none" stroke="#16a34a" stroke-width="${2 / s}"/>`;
  }
  function connector(stage, a, b, shape, scale, snap, sideA, sideB, offset, board, ignore, marker) {
    const d = (BR.route.previewPath ? BR.route.previewPath(a, b, shape || "right_angled_polyline", sideA, sideB, offset || 0, board || BR.data.board, ignore) : BR.route.path(a, b, shape || "right_angled_polyline", [], sideA, sideB, 20, offset || 0)).d;
    const halo = snap ? `<rect class="snap-halo" x="${snap.node.x - 3}" y="${snap.node.y - 3}" width="${snap.node.width + 6}" height="${snap.node.height + 6}" rx="8" fill="none" stroke="#16a34a" stroke-width="${2 / scale}" stroke-dasharray="${5 / scale} ${3 / scale}"/><circle class="snap-mark" cx="${snap.point.x}" cy="${snap.point.y}" r="${6 / scale}" fill="#16a34a" stroke="#fff" stroke-width="${2 / scale}"/>` : "";
    temp(stage).innerHTML = `<path class="route-preview" d="${d}" fill="none" stroke="#2563eb" stroke-width="${2 / scale}" stroke-dasharray="${7 / scale} ${4 / scale}" marker-end="url(#arrow-triangle_arrow)"/>` + halo + markHtml(marker, scale);
  }
  function paint(stage, points, type, scale) {
    const pts = points.map((q) => `${q.x},${q.y}`).join(" ");
    temp(stage).innerHTML = `<polyline points="${pts}" fill="none" stroke="${type === "marker" ? "#2563eb" : "#fbbf24"}" stroke-width="${type === "marker" ? 6 : 18}" opacity=".45" stroke-linecap="round" stroke-linejoin="round"/>`;
  }
  function ghost(stage, p, spec, w, h, scale) {
    temp(stage).innerHTML = `<rect x="${p.x - w / 2}" y="${p.y - h / 2}" width="${w}" height="${h}" rx="8" fill="#e8f1ff" fill-opacity=".55" stroke="#2563eb" stroke-dasharray="${6 / scale} ${4 / scale}"/><text x="${p.x}" y="${p.y + 4}" text-anchor="middle" font-size="12" fill="#2563eb">${spec.label || ""}</text>`;
  }
  function section(stage, a, b, scale) {
    const x = Math.min(a.x, b.x), y = Math.min(a.y, b.y), w = Math.abs(b.x - a.x), h = Math.abs(b.y - a.y);
    temp(stage).innerHTML = `<rect class="section-preview" x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#eef4ff" fill-opacity=".35" stroke="#2563eb" stroke-width="${1.5 / scale}" stroke-dasharray="${7 / scale} ${4 / scale}"/><text x="${x + 10}" y="${y + 20}" font-size="12" fill="#2563eb">${Math.round(w)} × ${Math.round(h)}</text>`;
  }
  function snap(stage, s, scale) {
    if (!s || !s.node || !s.point || !Number.isFinite(s.point.x) || !Number.isFinite(s.point.y)) return;
    const halo = `<rect class="snap-halo" x="${s.node.x - 3}" y="${s.node.y - 3}" width="${s.node.width + 6}" height="${s.node.height + 6}" rx="8" fill="none" stroke="#16a34a" stroke-width="${2 / scale}" stroke-dasharray="${5 / scale} ${3 / scale}"/><circle class="snap-mark" cx="${s.point.x}" cy="${s.point.y}" r="${6 / scale}" fill="#16a34a" stroke="#fff" stroke-width="${2 / scale}"/>`;
    temp(stage).innerHTML = halo;
  }
  function snapPoint(stage, p, scale) {
    if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return;
    temp(stage).innerHTML = `<circle class="snap-mark" cx="${p.x}" cy="${p.y}" r="${7 / scale}" fill="#16a34a" fill-opacity=".9" stroke="#fff" stroke-width="${2 / scale}"/><circle class="snap-halo" cx="${p.x}" cy="${p.y}" r="${12 / scale}" fill="none" stroke="#16a34a" stroke-width="${2 / scale}"/>`;
  }
  function draw(stage, spec, x, y, w, h, scale) {
    const s = scale || 1, t = spec.type, label = spec.label || "";
    let body;
    if (t === "section") body = `<rect class="draw-preview" x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#eef4ff" fill-opacity=".4" stroke="#2563eb" stroke-width="${1.5 / s}" stroke-dasharray="${7 / s} ${4 / s}"/><text x="${x + 10}" y="${y + 20}" font-size="12" fill="#2563eb">${label || "分区"}</text>`;
    else if (t === "composite_shape") body = `<path class="draw-preview" d="${BR.render.shapePath(spec.shape || "rect", x, y, w, h)}" fill="#e8f1ff" fill-opacity=".45" stroke="#2563eb" stroke-width="${1.5 / s}" stroke-dasharray="${7 / s} ${4 / s}"/>`;
    else if (t === "sticky_note") body = `<rect class="draw-preview" x="${x}" y="${y}" width="${w}" height="${h}" rx="2" fill="#fff6d6" fill-opacity=".8" stroke="#d6b656" stroke-width="${1.5 / s}" stroke-dasharray="${7 / s} ${4 / s}"/><text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-size="12" fill="#8a6d1d">${label || "便签"}</text>`;
    else body = `<rect class="draw-preview" x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff" fill-opacity=".35" stroke="#2563eb" stroke-width="${1.5 / s}" stroke-dasharray="${7 / s} ${4 / s}"/><text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-size="12" fill="#2563eb">${label || "文字"}</text>`;
    temp(stage).innerHTML = body;
  }
  function clear(stage) { const g = stage && stage.querySelector("#cvn-temp"); if (g) g.innerHTML = ""; }
  BR.preview = { connector, paint, ghost, section, draw, snap, snapPoint, clear, temp };
})();
