/* 内联 SVG 图标集：24×24、stroke=currentColor、1.8、圆头；零外部请求。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const P = {
    table: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16M15 4v16"/>',
    group: '<rect x="3" y="3" width="18" height="18" rx="2" stroke-dasharray="3 3"/><path d="M7 8h10M7 12h6"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8" cy="9" r="1.5"/><path d="M4 18l5-5 4 4 3-3 4 4"/>',
    svg: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M8 15l4-6 2 3 2-2"/>',
    lifeLine: '<rect x="6" y="3" width="12" height="7" rx="1"/><path d="M12 10v11"/>',
    activation: '<rect x="9" y="3" width="6" height="18" rx="1"/><path d="M7 3h10M7 21h10"/>',
    fragment: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M7 4v5"/><path d="M7 13h5"/>',
    mindMap: '<rect x="9" y="9" width="6" height="6" rx="1"/><path d="M12 3v6M12 15v6M3 12h6M15 12h6"/>',
    logo: '<path d="M4 5h16v14H4z"/><path d="M8 9h8M8 13h5"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 5l5 5"/>',
    connect: '<path d="M5 19l6-6"/><path d="M13 5h6v6"/><path d="M19 5l-6 6"/>',
    duplicate: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 16V6a2 2 0 0 1 2-2h9"/>',
    copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 16V6a2 2 0 0 1 2-2h9"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
    unlock: '<rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 7-2"/>',
    front: '<path d="M4 14h10v6H4z"/><path d="M10 8h10v6H10z"/><path d="M19 6V2M16.5 4.5L19 2l2.5 2.5"/>',
    back: '<path d="M4 4h10v6H4z"/><path d="M10 10h10v6H10z"/><path d="M19 22v-4M16.5 20.5L19 23l2.5-2.5"/>',
    delete: '<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M7 7l1 13h8l1-13"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    minus: '<path d="M5 12h14"/>',
    fit: '<path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5"/>',
    undo: '<path d="M9 7H5V3"/><path d="M5 7a8 8 0 1 1-1 8"/>',
    redo: '<path d="M15 7h4V3"/><path d="M19 7a8 8 0 1 0 1 8"/>',
    import: '<path d="M12 3v12M7 10l5 5 5-5"/><path d="M5 21h14"/>',
    export: '<path d="M12 21V9M7 14l5-5 5 5"/><path d="M5 3h14"/>',
    help: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 4.2 1.8c-.8.6-1.7 1.1-1.7 2.2"/><path d="M12 17h.01"/>',
    cursor: '<path d="M5 3l14 9-6 1-3 6z"/>',
    zoom: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="M16 16l5 5"/>',
    paste: '<path d="M8 6H6a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-2"/><rect x="8" y="3" width="8" height="5" rx="1"/>',
    selectAll: '<path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4"/><path d="M8 12h8"/>',
    grid: '<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><rect x="14" y="14" width="6" height="6" rx="1"/>',
    arrow: '<path d="M4 20L20 4"/><path d="M12 4h8v8"/>',
    flow: '<path d="M4 6h8v6h8v6"/><circle cx="4" cy="6" r="2"/><circle cx="20" cy="18" r="2"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    shapeRect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
    shapeRound: '<rect x="4" y="6" width="16" height="12" rx="4"/>',
    shapeEllipse: '<ellipse cx="12" cy="12" rx="8" ry="5"/>',
    shapeDiamond: '<path d="M12 3l9 9-9 9-9-9z"/>',
    shapeTriangle: '<path d="M12 4l8 16H4z"/>',
    shapeHexagon: '<path d="M7 4h10l4 8-4 8H7l-4-8z"/>',
    shapeStar: '<path d="M12 3l2.7 6.2 6.7.6-5.1 4.5 1.5 6.6-5.8-3.5-5.8 3.5 1.5-6.6L2.6 9.8l6.7-.6z"/>',
    text: '<path d="M5 5h14M12 5v14"/><path d="M8 19h8"/>',
    sticky: '<path d="M5 5h14v10l-4 4H5z"/><path d="M15 19v-4h4"/>',
    section: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M4 9h16"/>',
    connector: '<path d="M4 18h6v-6h10"/><circle cx="4" cy="18" r="2"/><circle cx="20" cy="12" r="2"/>',
    highlight: '<path d="M5 19l4-1 9-9-3-3-9 9z"/><path d="M4 22h8"/>',
    marker: '<path d="M5 19l3-1 9-9-2-2-9 9z"/><path d="M15 6l3 3"/><path d="M4 22h7"/>',
    check: '<path d="M5 12l5 5L20 7"/>',
  };
  function svg(name, size = 18, cls = "") {
    const body = P[name] || P.cursor;
    const s = Number(size) || 18;
    return `<svg class="icon icon-${name}${cls ? " " + cls : ""}" viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${body}</svg>`;
  }
  function path(name) { return P[name] || P.cursor; }
  function set(el, name, size) { if (el) el.innerHTML = svg(name, size); }
  function forNode(n) {
    if (!n) return "cursor";
    if (n.type === "composite_shape") { const s = BR.data && BR.data.SHAPES.find((x) => x.type === (n.composite_shape && n.composite_shape.type)); return s ? s.icon : "shapeRect"; }
    if (n.type === "text_shape") return "text";
    if (n.type === "sticky_note") return "sticky";
    if (n.type === "connector") return "connector";
    if (n.type === "section") return "section";
    if (n.type === "paint") return n.paint && n.paint.type === "marker" ? "marker" : "highlight";
    return "cursor";
  }
  function mount(root) {
    (root || document).querySelectorAll("[data-icon]").forEach((el) => {
      el.innerHTML = svg(el.getAttribute("data-icon"), Number(el.getAttribute("data-icon-size")) || 18);
    });
  }
  BR.icons = { svg, path, set, mount, names: Object.keys(P), forNode };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => mount());
  else mount();
})();
