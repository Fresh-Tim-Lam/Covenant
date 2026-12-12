/* 飞书画板参照实现 · 渲染层：把 board-v1 节点画到全屏 SVG。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const NS = "http://www.w3.org/2000/svg";
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let stage = null;
  let world = null;
  const getState = () => BR.state || { selection: new Set(), hoverId: null, marquee: null, placement: null, portDrag: null, scale: 1 };
  const nw = (n) => Number(n.width) || 1;
  const nh = (n) => Number(n.height) || 1;
  const cx = (n) => n.x + nw(n) / 2;
  const cy = (n) => n.y + nh(n) / 2;

  function mount(el) {
    stage = el;
    stage.innerHTML =
      `<defs>${arrowDefs()}</defs>` +
      `<g id="world" transform="translate(0,0) scale(1)">` +
      `<g id="layer-sections"></g><g id="layer-connectors"></g><g id="layer-nodes"></g><g id="layer-overlay"></g>` +
      `</g>`;
    world = stage.querySelector("#world");
  }

  function arrowDefs() {
    const shapes = {
      triangle_arrow: `<path d="M0,0 L10,5 L0,10 z" fill="#64748b"/>`,
      empty_triangle_arrow: `<path d="M0,0 L10,5 L0,10 z" fill="#fff" stroke="#64748b" stroke-width="1.5"/>`,
      line_arrow: `<path d="M0,0 L10,5 L0,10" fill="none" stroke="#64748b" stroke-width="1.8"/>`,
      circle_arrow: `<circle cx="5" cy="5" r="5" fill="#64748b"/>`,
      empty_circle_arrow: `<circle cx="5" cy="5" r="4" fill="#fff" stroke="#64748b" stroke-width="1.5"/>`,
      diamond_arrow: `<path d="M0,5 L5,0 L10,5 L5,10 z" fill="#64748b"/>`,
      empty_diamond_arrow: `<path d="M0,5 L5,0 L10,5 L5,10 z" fill="#fff" stroke="#64748b" stroke-width="1.5"/>`,
      single_arrow: `<path d="M0,0 L10,5 L0,10 z" fill="#64748b"/>`,
      multi_arrow: `<path d="M0,0 L10,5 L0,10 z" fill="#64748b"/><path d="M-6,0 L4,5 L-6,10 z" fill="#64748b"/>`,
      exact_single_arrow: `<path d="M0,0 L10,5 L0,10 z" fill="#64748b"/>`,
      zero_or_multi_arrow: `<circle cx="5" cy="5" r="3" fill="none" stroke="#64748b" stroke-width="1.5"/>`,
      zero_or_single_arrow: `<path d="M0,0 L10,5 L0,10 z" fill="#64748b"/>`,
      single_or_multi_arrow: `<path d="M0,0 L10,5 L0,10 z" fill="#64748b"/><path d="M-6,0 L4,5 L-6,10 z" fill="#64748b" opacity=".6"/>`,
      x_arrow: `<path d="M0,0 L10,10 M10,0 L0,10" stroke="#64748b" stroke-width="1.6"/>`,
    };
    return Object.entries(shapes).map(([id, body]) =>
      `<marker id="arrow-${id}" viewBox="-1 -1 12 12" refX="10" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse" markerUnits="userSpaceOnUse">${body}</marker>`
    ).join("");
  }

  function shapePath(type, x, y, w, h) {
    const r = Math.min(16, w / 4, h / 4);
    if (type === "rect") return `M${x},${y} h${w} v${h} h${-w} z`;
    if (type === "round_rect") return `M${x + r},${y} h${w - 2 * r} a${r},${r} 0 0 1 ${r},${r} v${h - 2 * r} a${r},${r} 0 0 1 ${-r},${r} h${-(w - 2 * r)} a${r},${r} 0 0 1 ${-r},${-r} v${-(h - 2 * r)} a${r},${r} 0 0 1 ${r},${-r} z`;
    if (type === "ellipse") return `M${x},${y + h / 2} a${w / 2},${h / 2} 0 1 0 ${w},0 a${w / 2},${h / 2} 0 1 0 ${-w},0 z`;
    if (type === "diamond") return `M${x + w / 2},${y} L${x + w},${y + h / 2} L${x + w / 2},${y + h} L${x},${y + h / 2} z`;
    if (type === "triangle") return `M${x + w / 2},${y} L${x + w},${y + h} L${x},${y + h} z`;
    if (type === "hexagon") { const k = w * .25; return `M${x + k},${y} L${x + w - k},${y} L${x + w},${y + h / 2} L${x + w - k},${y + h} L${x + k},${y + h} L${x},${y + h / 2} z`; }
    if (type === "star") { const p = starPoints(x + w / 2, y + h / 2, w / 2, h / 2); return `M${p[0]},${p[1]} ${p.slice(2).join(" ")} z`; }
    return shapePath("rect", x, y, w, h);
  }
  function starPoints(cx0, cy0, rx, ry) {
    const out = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5;
      const k = i % 2 ? 0.42 : 1;
      out.push([cx0 + Math.cos(a) * rx * k, cy0 + Math.sin(a) * ry * k]);
    }
    return out.flat();
  }

  function textSvg(n, color, forceCenter) {
    const t = n.text || {};
    const text = String(t.text || "");
    if (!text) return "";
    const fs = Number(t.font_size) || 14;
    const weight = t.font_weight === "bold" ? 700 : 400;
    const align = forceCenter ? "center" : (t.horizontal_align || "center");
    const lines = wrap(text, Math.max(20, nw(n) - 18), fs);
    const lh = fs * 1.35;
    const total = lines.length * lh;
    const valign = t.vertical_align || "mid";
    let y = valign === "top" ? n.y + 10 + fs : valign === "bottom" ? n.y + nh(n) - 10 - total + fs : n.y + nh(n) / 2 - total / 2 + fs * .92;
    const x = align === "left" ? n.x + 10 : align === "right" ? n.x + nw(n) - 10 : n.x + nw(n) / 2;
    const anchor = align === "left" ? "start" : align === "right" ? "end" : "middle";
    return `<text class="node-text" x="${x}" y="${y}" font-size="${fs}" font-weight="${weight}" text-anchor="${anchor}" fill="${esc(color || t.text_color || "#0f172a")}">` +
      lines.map((ln, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : lh}">${esc(ln)}</tspan>`).join("") + "</text>";
  }
  function charW(c, fs) {
    if (c === " ") return fs * 0.33;
    if (/[\u2e80-\u9fff\uf900-\ufaff\uff00-\uffef]/.test(c)) return fs;
    if (/[A-Z0-9]/.test(c)) return fs * 0.63;
    if (/[a-z]/.test(c)) return fs * 0.52;
    return fs * 0.58;
  }
  function textW(s, fs) { return [...String(s)].reduce((n, c) => n + charW(c, fs), 0); }
  function wrap(text, maxW, fs) {
    const lines = [];
    for (const para of String(text).split(/\n/)) {
      if (para === "") { lines.push(""); continue; }
      let line = "", w = 0;
      for (const c of [...para]) {
        const cw = charW(c, fs);
        if (w + cw > maxW && line) { lines.push(line); line = c; w = cw; }
        else { line += c; w += cw; }
      }
      if (line) lines.push(line);
    }
    return lines.length ? lines : [String(text)];
  }

  function styleOf(n) {
    const s = n.style || {};
    const widths = { extra_narrow: 1, narrow: 1.5, medium: 2.5, bold: 4 };
    const dashes = { solid: "", dash: "8 5", dot: "2 4", none: "" };
    return {
      fill: s.fill_color || "#fff", fillOpacity: (s.fill_opacity == null ? 100 : s.fill_opacity) / 100,
      stroke: s.border_style === "none" ? "none" : (s.border_color || "#2563eb"),
      strokeWidth: Number(s.border_width) || widths[s.border_width] || 1.5, dash: dashes[s.border_style] || (s.border_style === "dashed" ? "8 5" : s.border_style === "dotted" ? "2 4" : ""),
      opacity: (s.border_opacity == null ? 100 : s.border_opacity) / 100,
    };
  }

  const NODE_LABEL = { table: "表格", group: "分组", table_uml: "UML 类表", table_er: "ER 表", image: "图片", svg: "SVG", life_line: "生命线", activation: "激活块", combined_fragment: "组合片段", mind_map: "思维导图" };
  function specialBody(n, st) {
    const x = n.x, y = n.y, w = nw(n), h = nh(n), label = esc((n.text && n.text.text) || NODE_LABEL[n.type] || n.type);
    const box = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${st.fill}" fill-opacity="${n.type === "group" || n.type === "combined_fragment" ? ".25" : st.fillOpacity}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}" stroke-dasharray="${n.type === "group" ? "8 4" : st.dash}"/>`;
    if (n.type === "table" || n.type === "table_uml" || n.type === "table_er") {
      const cols = n.type === "table_uml" ? 2 : n.type === "table_er" ? 3 : 3;
      const rows = Math.max(3, Math.min(10, (String((n.text && n.text.text) || "").split("\n").length || 0) + 2));
      let out = box;
      for (let r = 1; r < rows; r++) out += `<line x1="${x}" y1="${y + h * r / rows}" x2="${x + w}" y2="${y + h * r / rows}" stroke="${st.stroke}" stroke-width="1"/>`;
      for (let c = 1; c < cols; c++) out += `<line x1="${x + w * c / cols}" y1="${y}" x2="${x + w * c / cols}" y2="${y + h}" stroke="${st.stroke}" stroke-width="1"/>`;
      out += `<rect x="${x}" y="${y}" width="${w}" height="${h / rows}" fill="${st.fill}" fill-opacity=".55"/>`;
      const cells = String((n.text && n.text.text) || NODE_LABEL[n.type] || "").split("\n");
      out += `<text x="${x + 8}" y="${y + h / rows / 2 + 4}" font-size="12" font-weight="600" fill="#334155">${label}</text>`;
      cells.forEach((line, i) => { if (i === 0) return; String(line).split("|").slice(0, cols).forEach((cell, c) => { if (cell.trim()) out += `<text x="${x + w * c / cols + 7}" y="${y + h * (i + 1) / rows + 15}" font-size="11" fill="#475569">${esc(cell.trim())}</text>`; }); });
      return out;
    }
    if (n.type === "group") {
      return box + `<line x1="${x}" y1="${y + 30}" x2="${x + w}" y2="${y + 30}" stroke="${st.stroke}" stroke-width="1"/><text x="${x + 12}" y="${y + 21}" font-size="13" font-weight="600" fill="#334155">${label}</text>`;
    }
    if (n.type === "image" || n.type === "svg") {
      return box + `<path d="M${x + w * .22},${y + h * .72} L${x + w * .42},${y + h * .45} L${x + w * .55},${y + h * .62} L${x + w * .65},${y + h * .5} L${x + w * .8},${y + h * .72}" fill="none" stroke="#94a3b8" stroke-width="2"/><circle cx="${x + w * .72}" cy="${y + h * .28}" r="6" fill="none" stroke="#94a3b8" stroke-width="2"/><text x="${x + w / 2}" y="${y + h - 12}" text-anchor="middle" font-size="12" fill="#64748b">${label}</text>`;
    }
    if (n.type === "life_line") {
      return `<rect x="${x}" y="${y}" width="${w}" height="46" rx="4" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}"/><text x="${x + w / 2}" y="${y + 28}" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">${label}</text><line x1="${x + w / 2}" y1="${y + 46}" x2="${x + w / 2}" y2="${y + h}" stroke="${st.stroke}" stroke-width="1.5" stroke-dasharray="6 4"/>`;
    }
    if (n.type === "activation") return box;
    if (n.type === "combined_fragment") {
      return box + `<path d="M${x},${y} L${x + 90},${y} L${x + 100},${y + 18} L${x},${y + 18} Z" fill="${st.fill}" stroke="${st.stroke}" stroke-width="1"/><text x="${x + 10}" y="${y + 13}" font-size="11" font-weight="600" fill="#334155">${label}</text>`;
    }
    if (n.type === "mind_map") {
      const cw = Math.min(90, w * .26), ch = 34, cx = x + w / 2, cy = y + h / 2;
      let out = `<rect x="${cx - cw / 2}" y="${cy - ch / 2}" width="${cw}" height="${ch}" rx="8" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}"/><text x="${cx}" y="${cy + 4}" text-anchor="middle" font-size="12" font-weight="600" fill="#334155">${label}</text>`;
      const branches = [[x + 40, y + 40], [x + w - 40, y + 40], [x + 40, y + h - 40], [x + w - 40, y + h - 40]];
      branches.forEach(([bx, by], i) => { out += `<line x1="${cx}" y1="${cy}" x2="${bx}" y2="${by}" stroke="${st.stroke}" stroke-width="1.2"/><circle cx="${bx}" cy="${by}" r="5" fill="#fff" stroke="${st.stroke}" stroke-width="1.2"/><text x="${bx}" y="${by - 9}" text-anchor="middle" font-size="10" fill="#64748b">分支${i + 1}</text>`; });
      return out;
    }
    return box;
  }
  function nodeSvg(n, select) {
    const rot = Number(n.angle) || 0;
    const tf = rot ? `rotate(${rot} ${cx(n)} ${cy(n)})` : "";
    const lock = n.locked ? " locked" : "";
    const sel = select ? " selected" : "";
    const label = esc(n.text && n.text.text ? n.text.text : n.type);
    if (n.type === "paint") return paintSvg(n, sel);
    if (n.type === "connector") return connectorSvg(n, sel);
    const st = styleOf(n);
    let body = "", noText = false;
    if (n.type === "section") {
      body = `<rect x="${n.x}" y="${n.y}" width="${nw(n)}" height="${nh(n)}" rx="12" fill="${st.fill}" fill-opacity=".55" stroke="${st.stroke}" stroke-width="1.5" stroke-dasharray="8 4"/>` +
        `<rect x="${n.x}" y="${n.y}" width="${nw(n)}" height="34" rx="12" fill="${st.fill}" fill-opacity=".8"/>` +
        `<text x="${n.x + 14}" y="${n.y + 23}" font-size="13" font-weight="600" fill="#334155">${esc((n.section && n.section.title) || "分区")}</text>`;
    } else if (n.type === "sticky_note") {
      body = `<rect x="${n.x}" y="${n.y}" width="${nw(n)}" height="${nh(n)}" rx="4" fill="${st.fill}" stroke="#e8c76a"/>` +
        `<path d="M${n.x + nw(n) - 26},${n.y + nh(n)} L${n.x + nw(n)},${n.y + nh(n) - 26} L${n.x + nw(n)},${n.y + nh(n)} z" fill="#f2d98b"/>`;
    } else if (n.type === "text_shape") {
      body = `<rect x="${n.x}" y="${n.y}" width="${nw(n)}" height="${nh(n)}" fill="transparent" stroke="none"/>`;
    } else if (BR.data.SPECIAL_TYPES && BR.data.SPECIAL_TYPES.includes(n.type)) {
      body = specialBody(n, st); noText = true;
    } else {
      const shape = (n.composite_shape && n.composite_shape.type) || "rect";
      body = `<path d="${shapePath(shape, n.x, n.y, nw(n), nh(n))}" fill="${st.fill}" fill-opacity="${st.fillOpacity}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}" stroke-dasharray="${st.dash}" stroke-opacity="${st.opacity}"/>`;
    }
    return `<g class="node${sel}${lock}" data-node-id="${esc(n.id)}" data-type="${esc(n.type)}" transform="${tf}" tabindex="0" role="button" aria-label="${label}">${body}${noText ? "" : textSvg(n, n.text && n.text.text_color)}${n.locked ? lockBadge(n) : ""}</g>`;
  }
  function lockBadge(n) {
    return `<g class="lock-badge" transform="translate(${n.x + nw(n) - 16},${n.y + 8})"><circle r="8" fill="#fff" stroke="#94a3b8"/><g transform="translate(-5,-5) scale(.42)" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${BR.icons ? BR.icons.path("lock") : ""}</g></g>`;
  }
  function paintSvg(n, sel) {
    const p = n.paint || { lines: [] };
    const pts = (p.lines || []).map((q) => `${q.x + n.x},${q.y + n.y}`).join(" ");
    const color = p.color || "#fbbf24";
    return `<g class="node${sel}" data-node-id="${esc(n.id)}" data-type="paint" tabindex="0" role="button" aria-label="画笔">` +
      `<polyline points="${pts}" fill="none" stroke="${esc(color)}" stroke-width="${p.width || 12}" stroke-linecap="round" stroke-linejoin="round" opacity="${p.type === "highlight" ? ".45" : ".85"}"/>` +
      `<rect x="${n.x - 4}" y="${n.y - 4}" width="${nw(n) + 8}" height="${nh(n) + 8}" fill="transparent" stroke="${sel ? "#2563eb" : "transparent"}" stroke-dasharray="4 3"/></g>`;
  }
  function portPoint(n, side, position) {
    if (BR.anchor) return BR.anchor.point(n, side, position);
    const x = n.x, y = n.y, w = nw(n), h = nh(n);
    if (side === "top") return { x: x + w / 2, y };
    if (side === "right") return { x: x + w, y: y + h / 2 };
    if (side === "bottom") return { x: x + w / 2, y: y + h };
    return { x, y: y + h / 2 };
  }
  function endpoint(rec, doc) {
    if (!rec) return { x: 0, y: 0 };
    if (BR.route && BR.route.resolveEndpoint) return BR.route.resolveEndpoint(rec, doc.board, doc.seen).p;
    if (rec.attached_object && rec.attached_object.id) {
      const n = doc.get(rec.attached_object.id);
      if (n) return portPoint(BR.data.worldOf(n), rec.attached_object.snap_to || "right", rec.attached_object.position);
    }
    if (rec.position) return { x: Number(rec.position.x) || 0, y: Number(rec.position.y) || 0 };
    return { x: 0, y: 0 };
  }
  function connectorGeometry(n, board, seen, depth, usePreview) {
    const c = n.connector || {};
    const startRec = c.start, endRec = c.end;
    const a = BR.route && BR.route.resolveEndpoint ? BR.route.resolveEndpoint(startRec, board) : { p: endpoint(startRec, { board, get: (id) => board.nodes.find((x) => x.id === id) }), side: null, id: null };
    const b = BR.route && BR.route.resolveEndpoint ? BR.route.resolveEndpoint(endRec, board) : { p: endpoint(endRec, { board, get: (id) => board.nodes.find((x) => x.id === id) }), side: null, id: null };
    const s = a.p, e = b.p;
    const shape = c.shape || "straight";
    const offset = BR.route ? BR.route.offsetFor(n, board) : 0;
    const r = BR.route ? BR.route.build(n, board, offset, { a, b }) : { d: `M${s.x},${s.y} L${e.x},${e.y}`, points: [s, e] };
    const semantic = [s, e].concat((Array.isArray(c.turning_point) ? c.turning_point : []).map((t) => ({ x: Number(t.x) || 0, y: Number(t.y) || 0 })));
    return { d: r.d, s, e, points: r.points, semantic, mid: { x: (s.x + e.x) / 2, y: (s.y + e.y) / 2 }, offset };
  }
  function connectorSvg(n, sel) {
    const g = connectorGeometry(n, BR.data.board || { nodes: [] });
    const c = n.connector || {};
    const arrow = c.arrow_style || "none";
    const marker = arrow !== "none" ? ` marker-end="url(#arrow-${arrow})"` : "";
    const markerStart = c.arrow_style_start ? ` marker-start="url(#arrow-${c.arrow_style_start})"` : "";
    const color = (n.style && n.style.border_color) || "#64748b";
    const width = Number(n.style && n.style.border_width) || ((n.style && n.style.border_width === "bold") ? 3 : 2);
    const dash = n.style && n.style.border_style === "dashed" ? ' stroke-dasharray="8 5"' : n.style && n.style.border_style === "dotted" ? ' stroke-dasharray="2 4"' : "";
    const label = BR.segmentText ? BR.segmentText.html(n, g, BR.data.board || { nodes: [] }) : "";
    return `<g class="node connector${sel}" data-node-id="${esc(n.id)}" data-type="connector" tabindex="0" role="button" aria-label="连线">` +
      `<path d="${g.d}" fill="none" stroke="transparent" stroke-width="18"/>` +
      `<path class="connector-line" d="${g.d}" fill="none" stroke="${esc(color)}" stroke-width="${width}"${dash}${marker}${markerStart} stroke-linecap="round" stroke-linejoin="round"/>` + label +
      "</g>";
  }

  function portsSvg(n, scale) {
    const sides = ["top", "right", "bottom", "left"];
    return `<g class="ports" data-owner="${esc(n.id)}">` + sides.map((side) => {
      const p = portPoint(n, side);
      if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.y)) return "";
      return `<circle class="port" data-port="${side}" data-owner="${esc(n.id)}" cx="${p.x}" cy="${p.y}" r="${6 / scale}" fill="#fff" stroke="#2563eb" stroke-width="${1.5 / scale}"/>`;
    }).join("") + "</g>";
  }

  function draw() {
    if (!stage || !BR.data.board) return;
    const st = getState();
    const board = BR.data.board;
    const scale = BR.view ? BR.view.state.scale : 1;
    const groups = { section: [], connector: [], main: [] };
    const hidden = BR.connectorTool && BR.connectorTool.draggingId ? BR.connectorTool.draggingId() : null;
    const nodes = board.nodes.map((n) => BR.data.worldOf(n)).filter((n) => !(n.type === "connector" && n.id === hidden));
    for (const n of nodes) {
      if (n.type === "section") groups.section.push(n);
      else if (n.type === "connector") groups.connector.push(n);
      else groups.main.push(n);
    }
    const sort = (arr) => arr.sort((a, b) => (a.z_index || 0) - (b.z_index || 0));
    stage.querySelector("#layer-sections").innerHTML = sort(groups.section).map((n) => nodeSvg(n, st.selection.has(n.id))).join("");
    stage.querySelector("#layer-connectors").innerHTML = sort(groups.connector).map((n) => nodeSvg(n, st.selection.has(n.id))).join("");
    stage.querySelector("#layer-nodes").innerHTML = sort(groups.main).map((n) => nodeSvg(n, st.selection.has(n.id))).join("");
    stage.querySelector("#layer-overlay").innerHTML = junctionMarks(nodes, scale) + intersectionMarks(nodes, scale) + selectionOverlay(nodes, st, scale);
    applyView();
    if (BR.ui) { BR.ui.refreshList(); BR.ui.refreshProperties(); }
  }

  function selectionOverlay(nodes, st, scale) {
    if (!st.selection.size) return "";
    let out = "";
    for (const id of st.selection) {
      const n = nodes.find((x) => x.id === id);
      if (!n) continue;
      if (n.type === "connector" && st.selection.size === 1) {
        const g = connectorGeometry(n, BR.data.board || { nodes: [] });
        if (g.s && g.e && [g.s.x, g.s.y, g.e.x, g.e.y].every(Number.isFinite)) out += `<circle class="conn-handle" data-owner="${esc(n.id)}" data-end="start" cx="${g.s.x}" cy="${g.s.y}" r="6" fill="#fff" stroke="#2563eb" stroke-width="2"/><circle class="conn-handle" data-owner="${esc(n.id)}" data-end="end" cx="${g.e.x}" cy="${g.e.y}" r="6" fill="#fff" stroke="#2563eb" stroke-width="2"/>`;
      }
      if (n.type === "connector") continue;
      if (![n.x, n.y, nw(n), nh(n)].every(Number.isFinite)) continue;
      if (st.selection.size === 1) out += portsSvg(n, scale);
      if (st.selection.size > 1) continue;
      const hs = 8 / scale;
      const corners = [["nw", n.x, n.y], ["ne", n.x + nw(n), n.y], ["sw", n.x, n.y + nh(n)], ["se", n.x + nw(n), n.y + nh(n)]];
      const edges = [["n", n.x + nw(n) / 2, n.y], ["s", n.x + nw(n) / 2, n.y + nh(n)], ["w", n.x, n.y + nh(n) / 2], ["e", n.x + nw(n), n.y + nh(n) / 2]];
      out += `<rect class="sel-outline" x="${n.x}" y="${n.y}" width="${nw(n)}" height="${nh(n)}" fill="none" stroke="#2563eb" stroke-width="${1.5 / scale}" stroke-dasharray="${4 / scale} ${3 / scale}"/>`;
      out += corners.map(([h, x, y]) => `<rect class="handle" data-handle="${h}" data-owner="${esc(n.id)}" x="${x - hs / 2}" y="${y - hs / 2}" width="${hs}" height="${hs}" fill="#fff" stroke="#2563eb" stroke-width="${1.2 / scale}" rx="${1.5 / scale}"/>`).join("");
      out += edges.map(([h, x, y]) => `<circle class="handle edge-handle" data-handle="${h}" data-owner="${esc(n.id)}" cx="${x}" cy="${y}" r="${hs / 2}" fill="#fff" stroke="#2563eb" stroke-width="${1.2 / scale}"/>`).join("");
    }
    if (st.selection.size > 1) {
      const bs = bounds({ nodes }, st.selection);
      out += `<rect class="sel-outline" x="${bs.x}" y="${bs.y}" width="${bs.w}" height="${bs.h}" fill="none" stroke="#2563eb" stroke-width="${1.5 / scale}" stroke-dasharray="${5 / scale} ${4 / scale}"/>`;
    }
    return out;
  }
  function bounds(board, ids) {
    let x1 = Infinity, y1 = Infinity, x2 = -Infinity, y2 = -Infinity;
    board.nodes.forEach((raw) => { if (!ids.has(raw.id)) return; const n = BR.data.worldOf(raw); x1 = Math.min(x1, n.x); y1 = Math.min(y1, n.y); x2 = Math.max(x2, n.x + nw(n)); y2 = Math.max(y2, n.y + nh(n)); });
    if (x1 === Infinity) return { x: 0, y: 0, w: 0, h: 0 };
    return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  function applyView() {
    if (!BR.view || !world) return;
    const v = BR.view.state;
    world.setAttribute("transform", `translate(${v.tx},${v.ty}) scale(${v.scale})`);
    if (BR.ui) BR.ui.refreshToolbar();
  }
  function intersectionMarks(nodes, scale) {
    const cs = nodes.filter((n) => n.type === "connector");
    if (cs.length < 2) return "";
    const marks = new Map();
    const geom = cs.map((c) => connectorGeometry(c, BR.data.board || { nodes: [] }));
    geom.forEach((g, ci) => {
      const verts = g.semantic || [g.s, g.e];
      for (let i = 1; i < g.points.length; i++) {
        const a = g.points[i - 1], b = g.points[i];
        const h = Math.abs(a.y - b.y) < 0.75, v = Math.abs(a.x - b.x) < 0.75;
        if (!h && !v) continue;
        for (let cj = ci + 1; cj < geom.length; cj++) {
          const g2 = geom[cj];
          for (let j = 1; j < g2.points.length; j++) {
            const c = g2.points[j - 1], d = g2.points[j];
            const h2 = Math.abs(c.y - d.y) < 0.75, v2 = Math.abs(c.x - d.x) < 0.75;
            if (!((h && v2) || (v && h2))) continue;
            const x = v ? a.x : c.x, y = h ? a.y : c.y;
            const inSeg = (p, q, k, axis) => k >= Math.min(p[axis], q[axis]) - 0.6 && k <= Math.max(p[axis], q[axis]) + 0.6;
            if (!(inSeg(a, b, x, "x") && inSeg(a, b, y, "y") && inSeg(c, d, x, "x") && inSeg(c, d, y, "y"))) continue;
            const key = `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`;
            const near = (pts) => pts.some((p) => Math.hypot(p.x - x, p.y - y) < 2);
            const solid = near(verts) || near(g2.semantic || [g2.s, g2.e]);
            const prev = marks.get(key);
            if (!prev) marks.set(key, { x, y, solid });
            else if (solid) prev.solid = true;
          }
        }
      }
    });
    geom.forEach((g, ci) => {
      [g.s, g.e].forEach((pt) => {
        if (!pt) return;
        geom.forEach((g2, cj) => {
          if (ci === cj) return;
          for (let i = 1; i < g2.points.length; i++) {
            const a = g2.points[i - 1], b = g2.points[i];
            const h = Math.abs(a.y - b.y) < 0.75, v = Math.abs(a.x - b.x) < 0.75;
            if (!h && !v) continue;
            const on = h ? (Math.abs(pt.y - a.y) < 1.5 && pt.x >= Math.min(a.x, b.x) - 0.6 && pt.x <= Math.max(a.x, b.x) + 0.6)
              : (Math.abs(pt.x - a.x) < 1.5 && pt.y >= Math.min(a.y, b.y) - 0.6 && pt.y <= Math.max(a.y, b.y) + 0.6);
            if (!on) continue;
            const key = `${Math.round(pt.x * 10) / 10},${Math.round(pt.y * 10) / 10}`;
            marks.set(key, { x: pt.x, y: pt.y, solid: true });
          }
        });
      });
    });
    const r = 4 / scale;
    return [...marks.values()].filter((m) => Number.isFinite(m.x) && Number.isFinite(m.y)).map((m) => `<circle class="cross-mark${m.solid ? " solid" : " empty"}" data-cross="${m.solid ? "solid" : "empty"}" data-x="${m.x}" data-y="${m.y}" cx="${m.x}" cy="${m.y}" r="${r}" fill="${m.solid ? "#2563eb" : "none"}" stroke="#2563eb" stroke-width="${1.3 / scale}" pointer-events="none"/>`).join("");
  }
  function junctionMarks(nodes, scale) {
    const map = new Map(), conns = nodes.filter((n) => n.type === "connector" && n.connector), lines = [];
    conns.forEach((n) => lines.push({ id: n.id, points: connectorGeometry(n, BR.data.board || { nodes }).points }));
    conns.forEach((n) => {
      const g = connectorGeometry(n, BR.data.board || { nodes });
      const add = (x, y, extra) => {
        const key = `${Math.round(x * 10) / 10},${Math.round(y * 10) / 10}`;
        const m = map.get(key) || { x, y, count: 0 };
        m.count += extra; map.set(key, m);
      };
      ["start", "end"].forEach((k) => {
        const rec = n.connector[k];
        if (!rec || rec.attached_object) return;
        const pt = rec.seg_ref ? (k === "start" ? g.s : g.e) : rec.position;
        if (!pt) return;
        add(pt.x, pt.y, 1);
        if (!rec.seg_ref) return;
        lines.forEach((ln) => {
          if (ln.id === n.id) return;
          for (let i = 1; i < ln.points.length; i++) {
            const a = ln.points[i - 1], b = ln.points[i];
            const on = (Math.abs(a.y - b.y) < 0.75 && Math.abs(pt.y - a.y) < 1.2 && pt.x >= Math.min(a.x, b.x) - 0.8 && pt.x <= Math.max(a.x, b.x) + 0.8) || (Math.abs(a.x - b.x) < 0.75 && Math.abs(pt.x - a.x) < 1.2 && pt.y >= Math.min(a.y, b.y) - 0.8 && pt.y <= Math.max(a.y, b.y) + 0.8);
            if (on) { const n0 = ln.points[0], nl = ln.points[ln.points.length - 1]; const atEnd = Math.hypot(pt.x - n0.x, pt.y - n0.y) < 1.2 || Math.hypot(pt.x - nl.x, pt.y - nl.y) < 1.2; if (!atEnd) add(pt.x, pt.y, 1); break; }
          }
        });
      });
      (Array.isArray(n.connector.turning_point) ? n.connector.turning_point : []).forEach((t) => add(Number(t.x) || 0, Number(t.y) || 0, 1));
    });
    const r = 5 / scale;
    return [...map.values()].filter((m) => m.count >= 2 && Number.isFinite(m.x) && Number.isFinite(m.y)).map((m) => `<circle class="junction-mark solid" data-junction="solid" data-count="${m.count}" data-x="${m.x}" data-y="${m.y}" cx="${m.x}" cy="${m.y}" r="${r}" fill="#2563eb" stroke="#fff" stroke-width="${1.2 / scale}"/>`).join("");
  }
  function refresh() { draw(); }

  function connectorAt(p, limit) {
    const board = BR.data.board || { nodes: [] };
    let best = null;
    board.nodes.filter((n) => n.type === "connector" && n.connector).forEach((n) => {
      const g = connectorGeometry(n, board);
      for (let i = 1; i < g.points.length; i++) {
        const a = g.points[i - 1], b = g.points[i], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l));
        const d = Math.hypot(p.x - (a.x + dx * t), p.y - (a.y + dy * t));
        if (d <= limit && (!best || d < best.d)) best = { d, node: n };
      }
    });
    return best ? best.node : null;
  }
  BR.render = { mount, draw, refresh, connectorGeometry, connectorAt, portPoint, bounds, nodeSvg, applyView, shapePath, textSvg, textW };
})();
