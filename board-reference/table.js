/* 表格 M1：table 数据不变量、单一 tableOps、SVG 渲染。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const TITLE_H = 36, MIN_ROW = 24, MIN_COL = 40, MAX_ROWS = 50, MAX_COLS = 20, CELL_PAD = 6, CELL_FS = 12;
  const FAMILY = ["table", "table_uml", "table_er", "combined_fragment"];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const isTable = (n) => !!(n && FAMILY.includes(n.type));
  function colsFor(type) { return type === "table_uml" || type === "combined_fragment" ? 2 : 3; }
  function defaultTitle(type) { return type === "table_uml" ? "类" : type === "table_er" ? "实体" : type === "combined_fragment" ? "alt" : "表格"; }
  function splitSizes(total, count, min) {
    const n = Math.max(1, count), out = new Array(n).fill(Math.floor(total / n));
    out[n - 1] = total - out.slice(0, -1).reduce((a, b) => a + b, 0);
    return out.map((v) => Math.max(min, Math.round(v)));
  }
  function fixSum(arr, total, min) {
    const a = arr.map((v) => Math.max(min, Math.round(Number(v) || min)));
    const sum = a.reduce((x, y) => x + y, 0);
    if (!sum) return splitSizes(total, a.length, min);
    const scale = total / sum;
    let acc = 0;
    return a.map((v, i) => { if (i === a.length - 1) return Math.max(min, Math.round(total - acc)); const q = Math.max(min, Math.round(v * scale)); acc += q; return q; });
  }
  function init(n, type) {
    if (!isTable(n)) return;
    if (n.table) { normalize(n); return; }
    const cols = colsFor(n.type || type), title = defaultTitle(n.type || type);
    const bodyH = Math.max(MIN_ROW, n.height - TITLE_H);
    n.table = { title, row_sizes: splitSizes(bodyH, 3, MIN_ROW), col_sizes: splitSizes(n.width, cols, MIN_COL), cells: [] };
    if (!(n.text && String(n.text.text || "").trim())) n.text = Object.assign({}, n.text || {}, { text: title });
    normalize(n);
  }
  function normalize(n) {
    if (!isTable(n)) return null;
    if (!n.table || typeof n.table !== "object") { const t = n.table; n.table = null; init(n, n.type); if (!n.table) return null; }
    const t = n.table;
    t.title = String(t.title == null ? "" : t.title).slice(0, 500);
    n.text = Object.assign({}, n.text || {}, { text: t.title });
    let rows = Array.isArray(t.row_sizes) && t.row_sizes.length ? t.row_sizes.slice(0, MAX_ROWS) : splitSizes(Math.max(MIN_ROW, n.height - TITLE_H), 3, MIN_ROW);
    let cols = Array.isArray(t.col_sizes) && t.col_sizes.length ? t.col_sizes.slice(0, MAX_COLS) : splitSizes(n.width, colsFor(n.type), MIN_COL);
    const bodyH = Math.max(MIN_ROW, n.height - (t.title ? TITLE_H : 0));
    t.row_sizes = fixSum(rows, bodyH, MIN_ROW);
    t.col_sizes = fixSum(cols, Math.max(MIN_COL, n.width), MIN_COL);
    const R = t.row_sizes.length, C = t.col_sizes.length;
    const cells = Array.isArray(t.cells) ? t.cells : [];
    const seen = new Map();
    cells.forEach((c) => {
      if (!c || typeof c !== "object") return;
      const r = Math.round(Number(c.row_index)), cc = Math.round(Number(c.col_index));
      if (!(r >= 1 && r <= R && cc >= 1 && cc <= C)) return;
      const key = r + "," + cc;
      const text = Object.assign({}, (c.text && typeof c.text === "object" ? c.text : { text: String(c.text || "") }));
      text.text = String(text.text == null ? "" : text.text).slice(0, 500);
      if (!(text.text || (c.style && c.style.fill_color) || c.merge_info)) return;
      const rec = { row_index: r, col_index: cc, text };
      if (c.style && c.style.fill_color) rec.style = { fill_color: String(c.style.fill_color) };
      if (c.merge_info) {
        const rs = Math.max(1, Math.min(R - r + 1, Math.round(Number(c.merge_info.row_span) || 1)));
        const cs = Math.max(1, Math.min(C - cc + 1, Math.round(Number(c.merge_info.col_span) || 1)));
        if (rs > 1 || cs > 1) rec.merge_info = { row_span: rs, col_span: cs };
      }
      seen.set(key, rec);
    });
    let list = [...seen.values()].sort((a, b) => a.row_index - b.row_index || a.col_index - b.col_index);
    const covered = new Set(), anchors = [];
    list.forEach((rec) => {
      const key = rec.row_index + "," + rec.col_index;
      if (covered.has(key)) { delete rec.merge_info; return; }
      if (rec.merge_info) {
        let ok = true;
        for (let r = rec.row_index; r < rec.row_index + rec.merge_info.row_span && ok; r++) for (let c = rec.col_index; c < rec.col_index + rec.merge_info.col_span; c++) { if (r !== rec.row_index || c !== rec.col_index) { if (covered.has(r + "," + c) || anchors.some((a) => a.row_index <= r && r < a.row_index + a.merge_info.row_span && a.col_index <= c && c < a.col_index + a.merge_info.col_span)) ok = false; } }
        if (!ok) delete rec.merge_info;
        else anchors.push(rec);
      }
    });
    anchors.forEach((a) => { for (let r = a.row_index; r < a.row_index + a.merge_info.row_span; r++) for (let c = a.col_index; c < a.col_index + a.merge_info.col_span; c++) if (r !== a.row_index || c !== a.col_index) covered.add(r + "," + c); });
    t.cells = list.filter((c) => !covered.has(c.row_index + "," + c.col_index));
    if (!t.meta) t.meta = { version: 1 };
    return t;
  }
  function migrate(n) {
    if (!isTable(n) || n.table) return normalize(n);
    const text = String((n.text && n.text.text) || "");
    if (!text.trim()) { init(n, n.type); return normalize(n); }
    const lines = text.split(/\r?\n/).slice(0, 10);
    const colCount = Math.max(1, Math.min(3, Math.max(...lines.map((l) => l.split("|").length), 1)));
    const title = String(lines[0] || defaultTitle(n.type));
    n.table = { title, row_sizes: splitSizes(Math.max(MIN_ROW, n.height - TITLE_H), Math.max(3, Math.min(10, lines.length)), MIN_ROW), col_sizes: splitSizes(n.width, colCount, MIN_COL), cells: [] };
    lines.forEach((line, li) => { line.split("|").slice(0, colCount).forEach((cell, ci) => { if (cell.trim()) n.table.cells.push({ row_index: li + 1, col_index: ci + 1, text: { text: cell.trim() } }); }); });
    return normalize(n);
  }
  function cellAt(t, r, c) { return (t.cells || []).find((x) => x.row_index === r && x.col_index === c); }
  function update(id, fn) {
    const n = BR.data.get(id); if (!isTable(n)) return false;
    if (n.locked) { if (BR.ui) BR.ui.toast("表格已锁定，先解锁再编辑"); return false; }
    const t = normalize(n);
    if (BR.history && BR.history.pushNow) BR.history.pushNow();
    if (fn(t, n) === false) return false;
    normalize(n); n.text = Object.assign({}, n.text || {}, { text: t.title || "" });
    BR.data.update(id, { table: t, text: t.title || "" }); BR.data.save(); BR.render.draw();
    return true;
  }
  const ops = {
    isTable,
    init,
    normalize,
    migrate,
    titles: defaultTitle,
    setTitle(id, title) { return update(id, (t) => { t.title = String(title == null ? "" : title).slice(0, 500); }); },
    setCell(id, r, c, value) {
      return update(id, (t) => {
        const R = t.row_sizes.length, C = t.col_sizes.length, rr = Math.round(r), cc = Math.round(c);
        if (!(rr >= 1 && rr <= R && cc >= 1 && cc <= C)) return false;
        const i = t.cells.findIndex((x) => x.row_index === rr && x.col_index === cc), text = String(value == null ? "" : value).replace(/\r/g, "").slice(0, 500).trim();
        if (!text) { if (i >= 0) t.cells.splice(i, 1); }
        else if (i >= 0) t.cells[i].text = Object.assign({}, t.cells[i].text, { text });
        else t.cells.push({ row_index: rr, col_index: cc, text: { text } });
      });
    },
    insertRow(id, r) { return update(id, (t) => { const rr = Math.max(1, Math.min(t.row_sizes.length, Math.round(r))); const h = Math.max(MIN_ROW, Math.round(t.row_sizes.reduce((a, b) => a + b, 0) / t.row_sizes.length)); t.row_sizes.splice(rr, 0, h); t.cells.forEach((c) => { if (c.row_index > rr) c.row_index++; }); t.cells.forEach((c) => { if (c.merge_info && c.row_index <= rr && rr < c.row_index + c.merge_info.row_span) c.merge_info.row_span++; }); }); },
    deleteRow(id, r) { return update(id, (t) => { if (t.row_sizes.length <= 1) return false; const rr = Math.max(1, Math.min(t.row_sizes.length, Math.round(r))); t.cells = t.cells.filter((c) => c.row_index !== rr); t.cells.forEach((c) => { if (c.row_index > rr) c.row_index--; if (c.merge_info && c.row_index <= rr && rr < c.row_index + c.merge_info.row_span) { c.merge_info.row_span--; if (c.merge_info.row_span <= 1) delete c.merge_info; } }); t.row_sizes.splice(rr - 1, 1); }); },
    insertCol(id, c) { return update(id, (t) => { const cc = Math.max(1, Math.min(t.col_sizes.length, Math.round(c))); const w = Math.max(MIN_COL, Math.round(t.col_sizes.reduce((a, b) => a + b, 0) / t.col_sizes.length)); t.col_sizes.splice(cc, 0, w); t.cells.forEach((x) => { if (x.col_index > cc) x.col_index++; if (x.merge_info && x.col_index <= cc && cc < x.col_index + x.merge_info.col_span) x.merge_info.col_span++; }); }); },
    deleteCol(id, c) { return update(id, (t) => { if (t.col_sizes.length <= 1) return false; const cc = Math.max(1, Math.min(t.col_sizes.length, Math.round(c))); t.cells = t.cells.filter((x) => x.col_index !== cc); t.cells.forEach((x) => { if (x.col_index > cc) x.col_index--; if (x.merge_info && x.col_index <= cc && cc < x.col_index + x.merge_info.col_span) { x.merge_info.col_span--; if (x.merge_info.col_span <= 1) delete x.merge_info; } }); t.col_sizes.splice(cc - 1, 1); }); },
    merge(id, r, c, dir) {
      return update(id, (t) => {
        let anchor = cellAt(t, r, c);
        if (!anchor) { anchor = { row_index: r, col_index: c, text: { text: "" } }; t.cells.push(anchor); }
        if (dir === "right") {
          if (c + 1 > t.col_sizes.length) return false;
          const nb = cellAt(t, r, c + 1);
          if (nb && String((nb.text && nb.text.text) || "").trim()) { if (BR.ui) BR.ui.toast("相邻单元格有内容，不能合并"); return false; }
          anchor.merge_info = { row_span: (anchor.merge_info && anchor.merge_info.row_span) || 1, col_span: ((anchor.merge_info && anchor.merge_info.col_span) || 1) + 1 };
        } else {
          if (r + 1 > t.row_sizes.length) return false;
          const nb = cellAt(t, r + 1, c);
          if (nb && String((nb.text && nb.text.text) || "").trim()) { if (BR.ui) BR.ui.toast("相邻单元格有内容，不能合并"); return false; }
          anchor.merge_info = { row_span: ((anchor.merge_info && anchor.merge_info.row_span) || 1) + 1, col_span: (anchor.merge_info && anchor.merge_info.col_span) || 1 };
        }
      });
    },
    unmerge(id, r, c) { return update(id, (t) => { const rec = cellAt(t, r, c); if (!rec || !rec.merge_info) return false; delete rec.merge_info; }); },
    setGrid(id, rows, cols) {
      return update(id, (t) => {
        const R = Math.max(1, Math.min(MAX_ROWS, Math.round(Number(rows) || t.row_sizes.length)));
        const C = Math.max(1, Math.min(MAX_COLS, Math.round(Number(cols) || t.col_sizes.length)));
        while (t.row_sizes.length < R) t.row_sizes.push(Math.max(MIN_ROW, Math.round(t.row_sizes.reduce((a, b) => a + b, 0) / t.row_sizes.length)));
        while (t.row_sizes.length > R) t.row_sizes.pop();
        while (t.col_sizes.length < C) t.col_sizes.push(Math.max(MIN_COL, Math.round(t.col_sizes.reduce((a, b) => a + b, 0) / t.col_sizes.length)));
        while (t.col_sizes.length > C) t.col_sizes.pop();
        t.cells = t.cells.filter((x) => x.row_index <= R && x.col_index <= C);
      });
    },
    setColSizes(id, sizes) { return update(id, (t) => { if (!Array.isArray(sizes) || sizes.length !== t.col_sizes.length) return false; t.col_sizes = sizes.map((v) => Math.max(MIN_COL, Math.round(Number(v) || MIN_COL))); }); },
    apply(id, patch) {
      return update(id, (t) => {
        if (patch.title != null) t.title = String(patch.title).slice(0, 500);
        if (patch.rows != null || patch.cols != null) {
          const R = Math.max(1, Math.min(MAX_ROWS, Math.round(Number(patch.rows) || t.row_sizes.length)));
          const C = Math.max(1, Math.min(MAX_COLS, Math.round(Number(patch.cols) || t.col_sizes.length)));
          while (t.row_sizes.length < R) t.row_sizes.push(Math.max(MIN_ROW, Math.round(t.row_sizes.reduce((a, b) => a + b, 0) / t.row_sizes.length)));
          while (t.row_sizes.length > R) t.row_sizes.pop();
          while (t.col_sizes.length < C) t.col_sizes.push(Math.max(MIN_COL, Math.round(t.col_sizes.reduce((a, b) => a + b, 0) / t.col_sizes.length)));
          while (t.col_sizes.length > C) t.col_sizes.pop();
          t.cells = t.cells.filter((x) => x.row_index <= R && x.col_index <= C);
        }
        if (Array.isArray(patch.colSizes) && patch.colSizes.length === t.col_sizes.length) t.col_sizes = patch.colSizes.map((v) => Math.max(MIN_COL, Math.round(Number(v) || MIN_COL)));
      });
    },
    fit(id, width, height, oldW0, oldH0) { return update(id, (t) => { const oldW = Number(oldW0) || Number(BR.data.get(id).width) || 1, oldH = Number(oldH0) || Number(BR.data.get(id).height) || 1; t.col_sizes = t.col_sizes.map((v) => Math.max(MIN_COL, Math.round(v * width / oldW))); t.row_sizes = t.row_sizes.map((v) => Math.max(MIN_ROW, Math.round(v * Math.max(1, height - (t.title ? TITLE_H : 0)) / Math.max(1, oldH - (t.title ? TITLE_H : 0))))); }); }
  };
  BR.data.tableOps = ops;
  BR.table = { TITLE_H, MIN_ROW, MIN_COL, isTable, init, normalize, migrate, titles: defaultTitle, render, ops };
  function tableGeom(n) {
    const t = normalize(n), title = !!t.title, x = n.x, y = n.y, w = n.width, h = n.height, top = y + (title ? TITLE_H : 0);
    const colX = [x]; t.col_sizes.forEach((v) => colX.push(colX[colX.length - 1] + v));
    const rowY = [top]; t.row_sizes.forEach((v) => rowY.push(rowY[rowY.length - 1] + v));
    const anchors = {}, covered = new Set();
    (t.cells || []).forEach((c) => { if (c.merge_info) { anchors[c.row_index + "," + c.col_index] = c; for (let r = c.row_index; r < c.row_index + c.merge_info.row_span; r++) for (let cc = c.col_index; cc < c.col_index + c.merge_info.col_span; cc++) if (r !== c.row_index || cc !== c.col_index) covered.add(r + "," + cc); } });
    return { t, title, x, y, w, h, top, colX, rowY, anchors, covered };
  }
  function cellRect(g, r, c) {
    const a = g.anchors[r + "," + c];
    const r2 = a ? r + a.merge_info.row_span : r + 1, c2 = a ? c + a.merge_info.col_span : c + 1;
    return { x: g.colX[c - 1], y: g.rowY[r - 1], w: g.colX[Math.min(g.colX.length - 1, c2 - 1)] - g.colX[c - 1], h: g.rowY[Math.min(g.rowY.length - 1, r2 - 1)] - g.rowY[r - 1] };
  }
  function wrapText(text, maxW, maxH) {
    const fs = CELL_FS, lineH = fs + 4, maxLines = Math.max(1, Math.floor((maxH - 2 * CELL_PAD) / lineH));
    const lines = []; String(text || "").split(/\r?\n/).forEach((para) => {
      let line = "";
      for (const ch of para) { if (BR.render.textW(line + ch, fs) > maxW) { lines.push(line); line = ch; } else line += ch; if (lines.length > maxLines) break; }
      if (line) lines.push(line);
    });
    if (lines.length > maxLines) { lines.length = maxLines; lines[maxLines - 1] = lines[maxLines - 1].slice(0, -1) + "…"; }
    return lines;
  }
  function render(n, st) {
    const g = tableGeom(n), t = g.t, out = [];
    out.push(`<rect x="${g.x}" y="${g.y}" width="${g.w}" height="${g.h}" rx="4" fill="${st.fill}" fill-opacity="${st.fillOpacity}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}"/>`);
    if (g.title) out.push(`<rect class="table-title-bar" x="${g.x}" y="${g.y}" width="${g.w}" height="${TITLE_H}" fill="${st.fill}" fill-opacity=".65"/><text class="table-title" data-owner="${esc(n.id)}" x="${g.x + 10}" y="${g.y + 23}" font-size="13" font-weight="600" fill="#334155">${esc(t.title)}</text>`);
    const R = t.row_sizes.length, C = t.col_sizes.length;
    for (let r = 1; r <= R; r++) for (let c = 1; c <= C; c++) {
      if (g.covered.has(r + "," + c)) continue;
      const rec = (t.cells || []).find((x) => x.row_index === r && x.col_index === c), rc = cellRect(g, r, c);
      const fill = rec && rec.style && rec.style.fill_color ? rec.style.fill_color : "transparent";
      out.push(`<rect class="table-cell" data-cell="${r},${c}" x="${rc.x}" y="${rc.y}" width="${rc.w}" height="${rc.h}" fill="${fill}" pointer-events="all" style="cursor:text"/>`);
    }
    for (let r = 1; r < R; r++) out.push(`<line class="table-grid" pointer-events="none" x1="${g.x}" y1="${g.rowY[r]}" x2="${g.x + g.w}" y2="${g.rowY[r]}" stroke="${st.stroke}" stroke-width="1"/>`);
    for (let c = 1; c < C; c++) out.push(`<line class="table-grid" pointer-events="none" x1="${g.colX[c]}" y1="${g.top}" x2="${g.colX[c]}" y2="${g.y + g.h}" stroke="${st.stroke}" stroke-width="1"/>`);
    Object.keys(g.anchors).forEach((key) => { const rec = g.anchors[key], rc = cellRect(g, rec.row_index, rec.col_index); out.push(`<rect x="${rc.x}" y="${rc.y}" width="${rc.w}" height="${rc.h}" fill="${st.fill}" fill-opacity=".95" stroke="none" pointer-events="none"/>`); });
    (t.cells || []).forEach((rec) => {
      const text = String((rec.text && rec.text.text) || ""); if (!text.trim()) return;
      const rc = cellRect(g, rec.row_index, rec.col_index);
      const lines = wrapText(text, rc.w - 2 * CELL_PAD, rc.h - 2 * CELL_PAD), lh = CELL_FS + 4;
      const startY = rc.y + (rc.h - lines.length * lh) / 2 + CELL_FS;
      const x = rc.x + CELL_PAD, span = rec.merge_info ? rec.merge_info.col_span : 1;
      lines.forEach((line, i) => out.push(`<text class="table-cell-text" data-cell="${rec.row_index},${rec.col_index}" data-span="${span}" x="${x}" y="${startY + i * lh}" font-size="${CELL_FS}" fill="#0f172a" paint-order="stroke" stroke="#fff" stroke-width="2" pointer-events="none">${esc(line)}</text>`));
    });
    return out.join("");
  }
})();
