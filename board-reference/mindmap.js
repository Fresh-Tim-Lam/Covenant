/* M4 思维导图：树边 parent_id、7 布局投影、分支渲染与树操作。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const X_GAP = 64, Y_GAP = 18, NODE_PAD = 10, ROOT_FS = 15, NODE_FS = 13, MAX_DEPTH = 6, MAX_CHILDREN = 50, MAX_NODES = 500;
  const LAYOUTS = ["left_right", "up_down", "tree_left", "tree_right", "tree_balance", "horizontal_time_line", "vertical_time_line"];
  const NTYPES = ["mind_map_text", "mind_map_full_round_rect", "mind_map_round_rect"];
  const LINES = ["curve", "right_angle", "round_angle"];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const isMindMap = (n) => !!(n && n.type === "mind_map");
  const isRoot = (n, board) => { const b = board || BR.data.board; const p = n && n.parent_id && b ? b.nodes.find((x) => x.id === n.parent_id) : null; return isMindMap(n) && (!n.parent_id || !p || p.type !== "mind_map"); };
  const nm = (n) => n && n.mind_map_node;
  const rt = (n) => n && n.mind_map_root;
  const children = (n) => BR.data.board ? BR.data.board.nodes.filter((x) => x.parent_id === n.id && isMindMap(x)).sort((a, b) => (Number(a.mind_map_node && a.mind_map_node.z_index) || 0) - (Number(b.mind_map_node && b.mind_map_node.z_index) || 0)) : [];
  const rootOf = (n) => { let cur = n, seen = new Set(); while (cur && cur.parent_id && BR.data.get(cur.parent_id) && BR.data.get(cur.parent_id).type === "mind_map" && !seen.has(cur.parent_id)) { seen.add(cur.parent_id); cur = BR.data.get(cur.parent_id); } return cur; };
  const visible = (n) => { let p = n.parent_id, seen = new Set(); while (p && !seen.has(p)) { seen.add(p); const par = BR.data.get(p); if (!par || par.type !== "mind_map") break; if (par.collapsed || (par.mind_map_node && par.mind_map_node.collapsed)) return false; p = par.parent_id; } return true; };
  function measure(n) {
    const fs = isRoot(n) ? ROOT_FS : NODE_FS, txt = (n.text && n.text.text) || "新分支";
    n.width = Math.max(64, Math.round(BR.render.textW(txt, fs) + 2 * NODE_PAD));
    n.height = Math.max(34, fs + 2 * NODE_PAD);
    n.text = Object.assign({}, n.text || {}, { text: txt, font_size: fs });
  }
  function initNode(node) {
    if (node.mind_map_root) return;
    if (!node.mind_map_root) { node.mind_map_root = { layout: "left_right", type: "mind_map_round_rect", line_style: "round_angle", collapsed: false }; }
  }
  function initRoot(node) { node.mind_map_root = { layout: "left_right", type: "mind_map_round_rect", line_style: "round_angle", collapsed: false }; node.text = Object.assign({}, node.text || {}, { text: "中心主题" }); measure(node); }
  function initChild(node) { delete node.mind_map_root; node.mind_map_node = { parent_id: node.parent_id, type: "mind_map_round_rect", z_index: 0, layout_position: "right", collapsed: false }; measure(node); }
  function normalize(n, board) {
    if (!isMindMap(n)) return;
    if (isRoot(n, board)) { if (!n.mind_map_root) n.mind_map_root = {}; const r = n.mind_map_root; r.layout = LAYOUTS.includes(r.layout) ? r.layout : "left_right"; r.type = NTYPES.includes(r.type) ? r.type : "mind_map_round_rect"; r.line_style = LINES.includes(r.line_style) ? r.line_style : "round_angle"; r.collapsed = !!r.collapsed; delete n.mind_map_node; if (!n.text || !n.text.text) n.text = Object.assign({}, n.text || {}, { text: "中心主题" }); measure(n); }
    else { delete n.mind_map_root; if (!n.mind_map_node) n.mind_map_node = {}; const c = n.mind_map_node; c.type = NTYPES.includes(c.type) ? c.type : "mind_map_round_rect"; c.z_index = Number.isFinite(Number(c.z_index)) ? Number(c.z_index) : 0; c.collapsed = !!c.collapsed; c.layout_position = ["up", "down", "left", "right"].includes(c.layout_position) ? c.layout_position : "right"; if (!n.text || !n.text.text) n.text = Object.assign({}, n.text || {}, { text: "新分支" }); measure(n); }
  }
  function normalizeBoard(board) {
    const roots = board.nodes.filter((n) => isMindMap(n) && (!n.parent_id || !(board.nodes.find((x) => x.id === n.parent_id) && board.nodes.find((x) => x.id === n.parent_id).type === "mind_map")));
    board.nodes.filter(isMindMap).forEach((n) => normalize(n, board));
    roots.forEach((root) => { const seen = new Set(); const walk = (n, depth) => { if (depth > MAX_DEPTH) { n.parent_id = root.id; } const cs = board.nodes.filter((x) => x.parent_id === n.id && isMindMap(x)).sort((a, b) => (a.mind_map_node.z_index || 0) - (b.mind_map_node.z_index || 0)); cs.forEach((c, i) => { if (seen.has(c.id)) return; seen.add(c.id); c.mind_map_node.z_index = i; walk(c, depth + 1); }); }; if (!seen.has(root.id)) seen.add(root.id); walk(root, 0); }); }
  function extent(n) {
    const cs = visible(n) ? children(n) : [];
    if (!cs.length) return { thick: n.height, depth: n.width, chain: m => m };
    const ex = cs.map(extent), sum = ex.reduce((a, b) => a + b.thick, 0) + (cs.length - 1) * Y_GAP;
    return { thick: Math.max(n.height, sum), depth: n.width + X_GAP + Math.max(...ex.map((e) => e.depth)) };
  }
  function layout(rootId) {
    const root = BR.data.get(rootId); if (!isMindMap(root)) return false;
    const layout = rt(root).layout || "left_right";
    const placeStack = (parent, list, side, horizontal, timeline) => {
      if (!list.length) return;
      const ex = list.map(extent), total = ex.reduce((a, e) => a + e.thick, 0) + (list.length - 1) * Y_GAP;
      let cursor = horizontal ? -(total / 2) : -(total / 2);
      list.forEach((c, i) => {
        const childWorld = { x: 0, y: 0 };
        if (horizontal) {
          childWorld.x = parent.x + side * (parent.width / 2 + X_GAP + c.width / 2);
          childWorld.y = parent.y + cursor + ex[i].thick / 2;
          cursor += ex[i].thick + Y_GAP;
        } else {
          childWorld.x = parent.x + cursor + ex[i].thick / 2;
          childWorld.y = parent.y + side * (parent.height / 2 + Y_GAP + c.height / 2);
          cursor += ex[i].thick + Y_GAP;
        }
        c.x = childWorld.x; c.y = childWorld.y;
        const grand = children(c);
        if (grand.length) {
          if (layout === "horizontal_time_line" || layout === "vertical_time_line") placeTimeline(c, grand, horizontal);
          else if (timeline) placeTimeline(c, grand, horizontal);
          else {
            if (layout === "tree_balance" && isRoot(c)) { const left = [], right = []; grand.forEach((g, idx) => (idx % 2 ? left : right).push(g)); placeStack(c, right, 1, true); placeStack(c, left, -1, true); }
            else placeStack(c, grand, layout === "up_down" ? (nm(c).layout_position === "up" ? -1 : 1) : (layout === "left_right" ? (nm(c).layout_position === "left" ? -1 : 1) : (layout === "tree_left" ? -1 : 1)), horizontal);
          }
        }
      });
    };
    const placeTimeline = (parent, list, horizontal) => {
      let cur = { x: parent.x, y: parent.y };
      list.forEach((c) => {
        if (horizontal) { c.x = cur.x + parent.width / 2 + X_GAP + c.width / 2; c.y = parent.y; cur = { x: c.x, y: c.y }; }
        else { c.x = parent.x; c.y = cur.y + parent.height / 2 + Y_GAP + c.height / 2; cur = { x: c.x, y: c.y }; }
        const g = children(c); if (g.length) placeTimeline(c, g, horizontal);
      });
    };
    root.x = Number(root.x) || 0; root.y = Number(root.y) || 0;
    root.width = root.width; root.height = root.height;
    const first = children(root);
    if (!first.length) return true;
    if (layout === "horizontal_time_line" || layout === "vertical_time_line") { placeTimeline(root, first, layout === "horizontal_time_line"); }
    else if (layout === "up_down") {
      const up = first.filter((c) => nm(c).layout_position === "up"), down = first.filter((c) => nm(c).layout_position !== "up");
      placeStack(root, down, 1, false); placeStack(root, up, -1, false);
    } else if (layout === "tree_left") placeStack(root, first, -1, true);
    else if (layout === "tree_right") placeStack(root, first, 1, true);
    else if (layout === "tree_balance") {
      const sized = first.map((c) => ({ c, s: extent(c).thick })), total = sized.reduce((a, b) => a + b.s, 0); let acc = 0; const right = [], left = [];
      sized.forEach(({ c, s }) => { if (acc + s / 2 <= total / 2) { right.push(c); acc += s; } else left.push(c); });
      placeStack(root, right, 1, true); placeStack(root, left, -1, true);
    } else {
      const left = first.filter((c) => nm(c).layout_position === "left"), right = first.filter((c) => nm(c).layout_position !== "left");
      placeStack(root, right, 1, true); placeStack(root, left, -1, true);
    }
    const rootWorld = BR.data.worldOf(root);
    const abs = new Map();
    const collect = (n) => { abs.set(n.id, { x: n.x, y: n.y }); children(n).forEach(collect); };
    // layout above used absolute coords rooted at root.x/y (world); convert to relative
    collect(root);
    const rootAbs = abs.get(root.id);
    const all = [root, ...descendants(root)];
    all.forEach((n) => { if (n.id === root.id) return; const pa = abs.get(n.parent_id); const na = abs.get(n.id); if (pa && na) { n.x = Math.round(na.x - pa.x); n.y = Math.round(na.y - pa.y); } });
    return true;
  }
  function descendants(n) { const out = []; const walk = (x) => children(x).forEach((c) => { out.push(c); walk(c); }); walk(n); return out; }
  function commit(rootId, mutate) {
    const root = typeof rootId === "string" ? BR.data.get(rootId) : rootId; if (!root) return false;
    if (BR.history && BR.history.pushNow) BR.history.pushNow();
    const r = mutate(root); if (r === false) return false;
    normalizeBoard(BR.data.board); layout(root.id);
    BR.data.save(); if (BR.render) BR.render.draw();
    return true;
  }
  function addChild(id) {
    const n = BR.data.get(id); if (!isMindMap(n) || n.locked) return false;
    if (descendants(rootOf(n)).length + 2 > 500) { BR.ui.toast("导图节点超过 500"); return false; }
    if (children(n).length >= MAX_CHILDREN) { BR.ui.toast("子节点超过 50"); return false; }
    const root = rootOf(n); let newId = null;
    commit(root.id, () => { const c = BR.data.createNode("mind_map", { x: n.x + 80, y: n.y, width: 100, height: 36 }); delete c.mind_map_root; c.parent_id = n.id; c.text = Object.assign({}, c.text || {}, { text: "新分支" }); c.mind_map_node = { parent_id: n.id, type: "mind_map_round_rect", z_index: children(n).length, layout_position: "right", collapsed: false }; BR.data.add(c); newId = c.id; measure(c); });
    if (newId) { BR.canvas.selectOnly(newId); if (BR.ui) BR.ui.editText(newId); }
    return newId;
  }
  function addSibling(id) {
    const n = BR.data.get(id); if (!isMindMap(n) || n.locked) return false;
    if (isRoot(n)) return addChild(id);
    const p = BR.data.get(n.parent_id), root = rootOf(n); let newId = null;
    commit(root.id, () => { const c = BR.data.createNode("mind_map", { x: n.x, y: n.y + 60, width: 100, height: 36 }); delete c.mind_map_root; c.parent_id = p.id; c.text = Object.assign({}, c.text || {}, { text: "新分支" }); c.mind_map_node = { parent_id: p.id, type: "mind_map_round_rect", z_index: (Number(nm(n).z_index) || 0) + 1, layout_position: nm(n).layout_position || "right", collapsed: false }; BR.data.add(c); newId = c.id; measure(c); });
    if (newId) { BR.canvas.selectOnly(newId); if (BR.ui) BR.ui.editText(newId); }
    return newId;
  }
  function removeNode(id, skipCommit) { const n = BR.data.get(id); if (!n) return false; const root = rootOf(n); const doIt = () => { BR.data.remove(id); if (n.id !== root.id) layout(root.id); else if (BR.render) BR.render.draw(); }; if (skipCommit) { doIt(); BR.data.save(); BR.render.draw(); return true; } const r = commit(root.id, doIt); return r; }
  function reparent(id, newParentId, index) {
    const n = BR.data.get(id), p = BR.data.get(newParentId); if (!n || !p || !isMindMap(n) || !isMindMap(p) || id === newParentId || n.locked) return false;
    let cur = p, seen = new Set([id]); while (cur) { if (cur.id === id) { BR.ui.toast("不能挂到自身后代"); return false; } if (seen.has(cur.id)) break; seen.add(cur.id); cur = cur.parent_id ? BR.data.get(cur.parent_id) : null; }
    let d = 0, c = p; while (c && c.parent_id) { d++; c = BR.data.get(c.parent_id); }
    const subDepth = (function dep(x) { return 1 + Math.max(0, ...children(x).map(dep)); })(n);
    if (d + subDepth > MAX_DEPTH) { BR.ui.toast("超过最大深度 6"); return false; }
    if (children(p).filter((x) => x.id !== id).length >= MAX_CHILDREN) { BR.ui.toast("子节点超过 50"); return false; }
    const root = rootOf(p);
    return commit(root.id, () => { n.parent_id = p.id; n.mind_map_node = Object.assign({}, nm(n) || {}, { parent_id: p.id, z_index: index == null ? children(p).length : index }); children(p).forEach((c, i) => { if (c.id !== n.id) c.mind_map_node.z_index = i >= (index == null ? 999 : index) ? (c.mind_map_node.z_index || 0) + 1 : (c.mind_map_node.z_index || 0); }); });
  }
  function toggleCollapse(id) { const n = BR.data.get(id); if (!isMindMap(n)) return false; const root = rootOf(n); return commit(root.id, () => { if (isRoot(n) && root.id === n.id) rt(n).collapsed = !rt(n).collapsed; else if (!isRoot(n)) nm(n).collapsed = !nm(n).collapsed; }); }
  function setLayout(id, v) { const n = BR.data.get(id); if (!isRoot(n) || !LAYOUTS.includes(v)) return false; return commit(n.id, () => { rt(n).layout = v; }); }
  function setLineStyle(id, v) { const n = BR.data.get(id); if (!isRoot(n) || !LINES.includes(v)) return false; return commit(n.id, () => { rt(n).line_style = v; }); }
  function setType(id, v) { const n = BR.data.get(id); if (!isMindMap(n) || !NTYPES.includes(v)) return false; const root = rootOf(n); return commit(root.id, () => { if (isRoot(n)) rt(n).type = v; else nm(n).type = v; measure(n); }); }
  function afterText(id) { const n = BR.data.get(id); if (!isMindMap(n)) return; const root = rootOf(n); const node = n; measure(node); normalizeBoard(BR.data.board); layout(root.id); BR.data.save(); BR.render.draw(); }
  function render(n, st) {
    if (!isMindMap(n)) return "";
    n = Object.assign({}, n);
    if (isRoot(n) && !n.mind_map_root) n.mind_map_root = { type: "mind_map_round_rect" };
    const kind = (isRoot(n) ? rt(n).type : nm(n).type) || "mind_map_round_rect";
    const txt = (n.text && n.text.text) || (isRoot(n) ? "中心主题" : "新分支");
    let body = "";
    if (kind === "mind_map_text") body = `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" fill="transparent" stroke="none"/>`;
    else if (kind === "mind_map_full_round_rect") body = `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="${n.height / 2}" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}"/><text x="${n.x + n.width / 2}" y="${n.y + n.height / 2 + 4}" text-anchor="middle" font-size="${isRoot(n) ? ROOT_FS : NODE_FS}" font-weight="${isRoot(n) ? 600 : 400}" fill="#0f172a">${esc(txt)}</text>`;
    else body = `<rect x="${n.x}" y="${n.y}" width="${n.width}" height="${n.height}" rx="8" fill="${st.fill}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}"/><text x="${n.x + n.width / 2}" y="${n.y + n.height / 2 + 4}" text-anchor="middle" font-size="${isRoot(n) ? ROOT_FS : NODE_FS}" font-weight="${isRoot(n) ? 600 : 400}" fill="#0f172a">${esc(txt)}</text>`;
    const cs = children(n);
    if (cs.length) body += `<g class="mindmap-collapse" data-owner="${esc(n.id)}" transform="translate(${n.x + n.width + 8},${n.y + n.height / 2})" pointer-events="all" style="cursor:pointer"><circle r="9" fill="#fff" stroke="#2563eb"/><text x="0" y="4" text-anchor="middle" font-size="11" fill="#2563eb">${(isRoot(n) ? rt(n).collapsed : nm(n).collapsed) ? "▸" : "▾"}</text></g>`;
    return body;
  }
  function branchPath(parent, child, style) {
    const pw = BR.data.worldOf(parent), cw = BR.data.worldOf(child);
    const x1 = pw.x + parent.width, y1 = pw.y + parent.height / 2, x2 = cw.x, y2 = cw.y + child.height / 2;
    if (x2 <= x1) { const lx = pw.x, rx = cw.x + child.width; if (style === "curve") return `M${lx},${y1} C${lx - 30},${y1} ${rx + 30},${y2} ${rx},${y2}`; if (style === "right_angle") return `M${lx},${y1} H${(lx + rx) / 2} V${y2} H${rx}`; return `M${lx},${y1} H${(lx + rx) / 2 - 8} Q${(lx + rx) / 2},${y1} ${(lx + rx) / 2},${y1 + (y2 > y1 ? 8 : -8)} V${y2 - (y2 > y1 ? 8 : -8)} Q${(lx + rx) / 2},${y2} ${(lx + rx) / 2 + 8},${y2} H${rx}`; }
    if (style === "curve") return `M${x1},${y1} C${x1 + 30},${y1} ${x2 - 30},${y2} ${x2},${y2}`;
    if (style === "right_angle") return `M${x1},${y1} H${(x1 + x2) / 2} V${y2} H${x2}`;
    return `M${x1},${y1} H${(x1 + x2) / 2 - 8} Q${(x1 + x2) / 2},${y1} ${(x1 + x2) / 2},${y1 + (y2 > y1 ? 8 : -8)} V${y2 - (y2 > y1 ? 8 : -8)} Q${(x1 + x2) / 2},${y2} ${(x1 + x2) / 2 + 8},${y2} H${x2}`;
  }
  function branchesHtml() {
    if (!BR.data.board) return "";
    let out = "";
    BR.data.board.nodes.filter((n) => isMindMap(n) && isRoot(n)).forEach((root) => {
      const style = (rt(root) && rt(root).line_style) || "round_angle";
      const walk = (p) => { if ((p.mind_map_root && p.mind_map_root.collapsed) || (p.mind_map_node && p.mind_map_node.collapsed)) return; children(p).forEach((c) => { out += `<path class="mindmap-branch" data-parent="${esc(p.id)}" data-child="${esc(c.id)}" d="${branchPath(p, c, style)}" fill="none" stroke="#94a3b8" stroke-width="1.6" pointer-events="none"/>`; walk(c); }); };
      walk(root);
    });
    return out;
  }
  function afterAddRoot(node) {
    const rootId = node.id;
    const ids = [];
    const c1 = BR.data.createNode("mind_map", { x: node.x + 120, y: node.y - 30, width: 100, height: 36 }); delete c1.mind_map_root; c1.parent_id = rootId; c1.text = Object.assign({}, c1.text || {}, { text: "分支 1" }); c1.mind_map_node = { parent_id: rootId, type: "mind_map_round_rect", z_index: 0, layout_position: "right", collapsed: false }; BR.data.add(c1); ids.push(c1.id);
    const c2 = BR.data.createNode("mind_map", { x: node.x + 120, y: node.y + 30, width: 100, height: 36 }); delete c2.mind_map_root; c2.parent_id = rootId; c2.text = Object.assign({}, c2.text || {}, { text: "分支 2" }); c2.mind_map_node = { parent_id: rootId, type: "mind_map_round_rect", z_index: 1, layout_position: "right", collapsed: false }; BR.data.add(c2); ids.push(c2.id);
    normalizeBoard(BR.data.board); layout(rootId); BR.data.save(); BR.render.draw();
    return ids;
  }
  BR.mindmap = { X_GAP, Y_GAP, MAX_DEPTH, MAX_CHILDREN, MAX_NODES, LAYOUTS, NTYPES, LINES, isMindMap, isRoot, children, descendants, rootOf, visible, measure, initNode, initRoot, initChild, normalize, normalizeBoard, layout, commit, addChild, addSibling, removeNode, reparent, toggleCollapse, setLayout, setLineStyle, setType, afterText, branchesHtml, render, afterAddRoot };
})();
