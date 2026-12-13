/* M5 时序：life_line 8 类型 / activation attach / combined_fragment 操作数。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const HEAD_H = 46, LIFELINE_MIN = 120, ACT_W = 24, ACT_MIN_H = 24, DETACH_X = 80, DEFAULT_SIZE = 360;
  const LTYPES = ["boundary", "control", "entity", "data_base", "queue", "collection", "actor_lifeline", "object_lifeline"];
  const OPERATORS = ["alt", "opt", "loop", "par", "break", "critical", "neg", "assert", "ignore", "consider"];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const isLifeline = (n) => !!(n && n.type === "life_line");
  const isActivation = (n) => !!(n && n.type === "activation");
  function init(n) { if (isLifeline(n)) { n.lifeline = Object.assign({ type: "object_lifeline", size: DEFAULT_SIZE }, n.lifeline || {}); n.lifeline.size = Math.max(LIFELINE_MIN, Math.min(4000, Number(n.lifeline.size) || DEFAULT_SIZE)); n.width = 100; n.height = n.lifeline.size; n.text = Object.assign({}, n.text || {}, { text: (n.text && n.text.text) || "对象" }); } if (isActivation(n)) { n.width = ACT_W; n.height = Math.max(ACT_MIN_H, Number(n.height) || 120); } }
  function normalize(n, board) {
    if (isLifeline(n)) { if (!n.lifeline) n.lifeline = {}; n.lifeline.type = LTYPES.includes(n.lifeline.type) ? n.lifeline.type : "object_lifeline"; n.lifeline.size = Math.max(LIFELINE_MIN, Math.min(4000, Math.round(Number(n.lifeline.size) || n.height || DEFAULT_SIZE))); n.height = n.lifeline.size; if (!n.text || !n.text.text) n.text = Object.assign({}, n.text || {}, { text: "生命线" }); }
    if (isActivation(n)) { const b = board || BR.data.board; const p = n.parent_id && b ? b.nodes.find((x) => x.id === n.parent_id) : null; if (!p || !isLifeline(p)) { if (n.parent_id) { n.parent_id = null; } } else { n.width = ACT_W; n.x = Math.round((p.width - n.width) / 2); n.y = Math.max(0, Math.min(p.height - HEAD_H - ACT_MIN_H, Number(n.y) || 0)); } }
  }
  function normalizeBoard(board) { board.nodes.forEach((n) => { if (isLifeline(n) || isActivation(n)) normalize(n, board); }); }
  function initFragment(n) {
    if (n.type !== "combined_fragment") return;
    if (!n.table) BR.table.init(n, "combined_fragment");
    const t = BR.table.normalize(n);
    t.title = "alt"; t.row_sizes = [Math.max(24, Math.round((n.height - 0) / 2)), Math.max(24, Math.round((n.height) / 2))]; t.row_sizes[1] = Math.max(24, n.height - t.row_sizes[0]); t.col_sizes = [120, Math.max(40, n.width - 120)]; t.cells = [];
    BR.table.normalize(n);
  }
  function addActivation(id, y0, h0) {
    const n = BR.data.get(id); if (!isLifeline(n)) return null;
    if (BR.history && BR.history.pushNow) BR.history.pushNow();
    const yy = Math.max(0, Math.min(n.height - HEAD_H - ACT_MIN_H, Math.round(Number(y0) || 20))); const hh = Math.max(ACT_MIN_H, Math.min(n.height - HEAD_H - yy, Math.round(Number(h0) || 120))); const a = BR.data.createNode("activation", { x: Math.round((n.width - ACT_W) / 2), y: yy, width: ACT_W, height: hh });
    a.parent_id = id; a.z_index = (Number(n.z_index) || 0) + 1; a.text = Object.assign({}, a.text || {}, { text: "" });
    BR.data.add(a); BR.data.update(id, {}); BR.data.save(); BR.render.draw(); return a.id;
  }
  function afterResize(id) { const n = BR.data.get(id); if (isLifeline(n)) { if (BR.history && BR.history.pushNow) BR.history.pushNow(); n.lifeline.size = Math.max(LIFELINE_MIN, Math.round(n.height)); n.height = n.lifeline.size; BR.data.board.nodes.filter((x) => x.parent_id === id && isActivation(x)).forEach((a) => { a.x = Math.round((n.width - a.width) / 2); a.y = Math.max(0, Math.min(n.height - HEAD_H - ACT_MIN_H, a.y)); }); BR.data.save(); BR.render.draw(); } }
  function headIcon(type, cx, cy) {
    if (type === "actor_lifeline") return `<circle cx="${cx}" cy="${cy - 8}" r="5" fill="none" stroke="#0f172a"/><path d="M${cx},${cy - 3} v8 M${cx - 6},${cy + 1} h12 M${cx},${cy + 5} l-5,6 M${cx},${cy + 5} l5,6" fill="none" stroke="#0f172a" stroke-width="1.4"/>`;
    if (type === "boundary") return `<circle cx="${cx + 3}" cy="${cy}" r="8" fill="none" stroke="#0f172a"/><path d="M${cx - 6},${cy - 8} v16" stroke="#0f172a"/>`;
    if (type === "control") return `<circle cx="${cx}" cy="${cy}" r="8" fill="none" stroke="#0f172a"/><path d="M${cx - 3},${cy - 11} l3,-4 l3,4" fill="none" stroke="#0f172a"/>`;
    if (type === "entity") return `<circle cx="${cx}" cy="${cy}" r="8" fill="none" stroke="#0f172a"/><path d="M${cx - 9},${cy + 8} h18" stroke="#0f172a"/>`;
    if (type === "data_base") return `<ellipse cx="${cx}" cy="${cy - 7}" rx="9" ry="4" fill="none" stroke="#0f172a"/><path d="M${cx - 9},${cy - 7} v14 a9,4 0 0 0 18,0 v-14" fill="none" stroke="#0f172a"/>`;
    if (type === "queue") return `<rect x="${cx - 9}" y="${cy - 8}" width="18" height="16" fill="none" stroke="#0f172a"/><path d="M${cx - 9},${cy - 3} h18 M${cx - 4},${cy - 8} v16" stroke="#0f172a"/>`;
    if (type === "collection") return `<rect x="${cx - 9}" y="${cy - 6}" width="16" height="14" fill="none" stroke="#0f172a"/><rect x="${cx - 5}" y="${cy - 10}" width="16" height="14" fill="#fff" stroke="#0f172a"/>`;
    return `<rect x="${cx - 9}" y="${cy - 7}" width="18" height="14" rx="2" fill="none" stroke="#0f172a"/>`;
  }
  function renderLifeline(n, st) {
    const t = n.lifeline || { type: "object_lifeline", size: n.height || DEFAULT_SIZE }, cx = n.x + n.width / 2;
    const name = (n.text && n.text.text) || "生命线";
    return `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${HEAD_H}" rx="4" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}" data-lifeline-type="${t.type}"/>` +
      headIcon(t.type, n.x + 20, n.y + HEAD_H / 2) + `<text x="${n.x + 38}" y="${n.y + HEAD_H / 2 + 4}" font-size="12" fill="#0f172a">${esc(name)}</text>` +
      `<line class="lifeline-line" x1="${cx}" y1="${n.y + HEAD_H}" x2="${cx}" y2="${n.y + (t.size || n.height)}" stroke="#64748b" stroke-width="1.4" stroke-dasharray="6 4"/>` +
      `<circle cx="${cx}" cy="${n.y + (t.size || n.height)}" r="3" fill="#64748b"/>`;
  }
  function renderActivation(n, st) { const orig = BR.data.get(n.id) || n; return `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" fill="${st.fill || "#dbeafe"}" stroke="${st.stroke || "#2563eb"}" stroke-width="${st.strokeWidth || 1.5}" data-owner-lifeline="${esc(orig.parent_id || "")}"/>`; }
  function renderFragment(n, st) {
    const t = BR.table.normalize(n), x = n.x, y = n.y, w = n.width, h = n.height;
    const colX = [x]; t.col_sizes.forEach((v) => colX.push(colX[colX.length - 1] + v));
    const rowY = [y]; t.row_sizes.forEach((v) => rowY.push(rowY[rowY.length - 1] + v));
    const op = t.title || "alt";
    const tw = Math.max(36, BR.render.textW(op, 11) + 18);
    let out = `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${st.fill}" fill-opacity=".12" stroke="${st.stroke}" stroke-width="${st.strokeWidth || 1.5}" stroke-dasharray="8 4"/>`;
    out += `<g class="fragment-tab" data-operator="${esc(op)}"><path d="M${x},${y} h${tw} l0,18 l-8,8 h${-tw + 8} z" fill="#e0e7ff" stroke="#64748b" stroke-width="1"/><text x="${x + 8}" y="${y + 14}" font-size="11" font-weight="600" fill="#334155">${esc(op)}</text></g>`;
    for (let r = 1; r < t.row_sizes.length; r++) out += `<line class="fragment-operand-sep" x1="${x}" y1="${rowY[r]}" x2="${x + w}" y2="${rowY[r]}" stroke="#64748b" stroke-width="1" stroke-dasharray="6 4"/>`;
    if (colX[1]) out += `<line x1="${colX[1]}" y1="${y + 18}" x2="${colX[1]}" y2="${y + h}" stroke="#64748b" stroke-width="1"/>`;
    for (let r = 1; r <= t.row_sizes.length; r++) for (let c = 1; c <= t.col_sizes.length; c++) out += `<rect class="table-cell" data-cell="${r},${c}" x="${colX[c - 1]}" y="${rowY[r - 1]}" width="${t.col_sizes[c - 1]}" height="${t.row_sizes[r - 1]}" fill="transparent" pointer-events="all" style="cursor:text"/>`;
    (t.cells || []).forEach((c) => { const txt = c.text && c.text.text; if (!txt) return; const cx = colX[c.col_index - 1] + 6, cy = rowY[c.row_index - 1] + 15; out += `<text x="${cx}" y="${cy}" font-size="11" fill="#0f172a" pointer-events="none">${esc(String(txt).slice(0, 60))}</text>`; });
    return out;
  }
  function render(n, st) {
    if (isLifeline(n)) return renderLifeline(n, st);
    if (isActivation(n)) return renderActivation(n, st);
    if (n.type === "combined_fragment") return renderFragment(n, st);
    return "";
  }
  function fragmentView(n) { const t = BR.table.normalize(n); return { operator: t.title || "alt", operands: Math.max(1, t.row_sizes.length), guardWidth: t.col_sizes[0] || 120 }; }
  function attachOps() { return { axis: "y", x: "center", detachX: DETACH_X, headHeight: HEAD_H }; }
  BR.sequence = { HEAD_H, LIFELINE_MIN, ACT_W, ACT_MIN_H, DETACH_X, LTYPES, OPERATORS, isLifeline, isActivation, init, normalize, normalizeBoard, initFragment, addActivation, afterResize, render, fragmentView, attachOps };
})();
