/* 右键菜单：空白 / 元素 / 连线；原生 contextmenu + 轻量 DOM。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  let wrap, menu = null, submenu = null, target = null, point = { x: 0, y: 0 }, clipboard = null, gridOn = true, contextSegU = null, contextCell = null;
  const ARROWS = () => BR.data.ARROWS;
  const FLOWS = () => BR.data.FLOWS;
  function mount(wrapEl) {
    wrap = wrapEl;
    document.addEventListener("pointerdown", (e) => { if (menu && !menu.contains(e.target) && !submenu?.contains(e.target)) close(); }, true);
    document.addEventListener("keydown", onKey);
    wrap.addEventListener("contextmenu", onContext);
  }
  function onContext(ev) {
    ev.preventDefault();
    const cs = BR.connectorTool && BR.connectorTool.state();
    if (cs && cs !== "idle") { BR.connectorTool.cancel(); return; }
    if (BR.canvas && BR.canvas.state.rightPan && BR.canvas.state.rightPan.active) return;
    if (BR.canvas && BR.canvas.state.rightMenuSuppress) { BR.canvas.state.rightMenuSuppress = false; return; }
    if (BR.sectionTool && BR.sectionTool.cancel()) return;
    const r = wrap.getBoundingClientRect();
    point = { x: ev.clientX - r.left, y: ev.clientY - r.top };
    const el = ev.target.closest && ev.target.closest("[data-node-id]");
    let n = el ? BR.data.get(el.getAttribute("data-node-id")) : null;
    if (!n && BR.render.connectorAt) { const w = BR.canvas.view.unproject(point.x, point.y); const c = BR.render.connectorAt(w, 12); if (c) n = BR.data.get(c.id); }
    target = n;
    contextCell = null;
    if (n && BR.table && BR.table.isTable(n)) { const cellEl = ev.target.closest && ev.target.closest("[data-cell]"); if (cellEl) { const parts = cellEl.getAttribute("data-cell").split(","); contextCell = { owner: n.id, r: Number(parts[0]), c: Number(parts[1]) }; } }
    contextSegU = null;
    if (n && n.type === "connector" && BR.segmentText) {
      try {
        const w = BR.canvas.view.unproject(point.x, point.y), g = BR.render.connectorGeometry(n, BR.data.board);
        const u = BR.route.polylineUAt(g.points, w.x, w.y), idx = BR.segmentText.segIndexAt(n, BR.data.board, u);
        const info = BR.segmentText.segmentBounds(n, BR.data.board);
        if (idx >= 0 && info.segments[idx]) contextSegU = info.segments[idx].u0;
      } catch (e) { contextSegU = null; }
    }
    if (n) {
      if (!BR.state.selection.has(n.id)) BR.canvas.selectOnly(n.id);
      BR.ui.hideToolbar();
    }
    open(n);
  }
  function open(n) {
    close();
    menu = document.createElement("div");
    menu.id = "cvn-context";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", n ? `元素操作 ${n.id}` : "画布操作");
    let items = n ? (n.type === "connector" ? connectorItems(n) : (BR.table && BR.table.isTable(n) ? tableItems(n) : elementItems(n))) : blankItems();
    if (BR.state.selection.size >= 2) items = items.concat([{ sep: true }, { key: "group", label: "成组 Ctrl+G", icon: "group" }]);
    if (n && n.type === "group") items = items.concat([{ sep: true }, { key: "ungroup", label: "解组 Ctrl+Shift+G", icon: "group" }]);
    if (n && n.type === "life_line" && BR.sequence) items = items.concat([{ sep: true }, { key: "addActivation", label: "添加激活块", icon: "plus" }]);
    if (n && n.type === "combined_fragment" && BR.sequence) items = items.concat([{ sep: true }, { key: "fragAddOperand", label: "添加操作数（下方）", icon: "plus" }, { key: "fragDelOperand", label: "删除本操作数", icon: "minus" }]);
    if (n && BR.mindmap && BR.mindmap.isMindMap(n)) items = items.concat([{ sep: true }, { key: "mmChild", label: "添加子节点 Tab", icon: "plus" }, { key: "mmSibling", label: "添加兄弟 Enter", icon: "plus" }, { key: "mmCollapse", label: "折叠/展开 Space", icon: "minus" }]);
    if (n && BR.payload && BR.payload.isPayload(n)) items = items.concat([{ sep: true }, { key: "payloadReplace", label: "替换内容…", icon: "edit" }, { key: "payloadClear", label: "清除内容", icon: "delete" }]);
    menu.innerHTML = items.map((it) => it.sep ? `<div class="cvn-ctx-sep" role="separator"></div>` : `<button type="button" role="menuitem" tabindex="-1" data-key="${esc(it.key)}" data-sub="${esc(it.sub || "")}">${BR.icons.svg(it.icon, 16)}<span class="cvn-ctx-label">${esc(it.label)}</span>${it.sub ? BR.icons.svg("chevron", 14) : ""}</button>`).join("");
    wrap.appendChild(menu);
    const rect = menu.getBoundingClientRect();
    menu.style.left = `${Math.max(6, Math.min(wrap.clientWidth - rect.width - 6, point.x))}px`;
    menu.style.top = `${Math.max(6, Math.min(wrap.clientHeight - rect.height - 6, point.y))}px`;
    menu.querySelectorAll("button").forEach((b) => {
      b.addEventListener("click", (e) => onItem(b.dataset.key, e));
      b.addEventListener("pointerenter", () => { if (b.dataset.sub) openSub(b.dataset.sub); else closeSub(); });
    });
    menu.addEventListener("keydown", onMenuKey);
    menu.querySelector("button")?.focus({ preventScroll: true });
  }
  function blankItems() {
    return [
      { key: "paste", label: "粘贴", icon: "paste" }, { key: "selectAll", label: "全选", icon: "selectAll" },
      { sep: true }, { key: "fit", label: "适合视图", icon: "fit" }, { key: "grid", label: `网格：${gridOn ? "开" : "关"}`, icon: "grid" },
    ];
  }
  function elementItems(n) {
    return [
      { key: "edit", label: "编辑", icon: "edit" }, { key: "copy", label: "复制", icon: "copy" },
      { sep: true }, { key: "lock", label: n.locked ? "解锁" : "锁定", icon: n.locked ? "unlock" : "lock" },
      { key: "front", label: "置顶", icon: "front" }, { key: "back", label: "置底", icon: "back" },
      { sep: true }, { key: "delete", label: "删除", icon: "delete" },
    ];
  }
  function tableItems(n) {
    const base = elementItems(n).slice();
    if (contextCell && contextCell.owner === n.id) {
      const r = contextCell.r, c = contextCell.c;
      base.splice(2, 0,
        { key: "insRow", label: "在下方插入行", icon: "plus" },
        { key: "delRow", label: "删除本行", icon: "minus" },
        { key: "insCol", label: "在右侧插入列", icon: "plus" },
        { key: "delCol", label: "删除本列", icon: "minus" },
        { sep: true },
        { key: "mergeR", label: "向右合并", icon: "shapeRect" },
        { key: "mergeD", label: "向下合并", icon: "shapeRect" },
        { key: "unmerge", label: "取消合并", icon: "shapeRect" });
    }
    return base;
  }
  function connectorItems(n) {
    return [
      { key: "edit", label: "编辑文字", icon: "edit" },
      { key: "segmentEdit", label: "编辑分段文本…", icon: "edit" },
      { key: "arrow", label: `箭头样式：${arrowLabel(n.connector?.arrow_style)}`, icon: "arrow", sub: "arrow" },
      { key: "flow", label: `走线：${flowLabel(n.connector?.shape)}`, icon: "flow", sub: "flow" },
      { sep: true }, { key: "copy", label: "复制", icon: "copy" }, { key: "delete", label: "删除", icon: "delete" },
    ];
  }
  function arrowLabel(id) { return (ARROWS().find((a) => a.id === (id || "none")) || ARROWS()[0]).label; }
  function flowLabel(id) { return (FLOWS().find((f) => f.id === (id || "straight")) || FLOWS()[0]).label; }
  function onItem(key, ev) {
    ev.preventDefault();
    const n = target;
    if (key === "paste") { paste(); return close(); }
    if (key === "selectAll") { BR.state.selection = new Set(BR.data.board.nodes.filter((x) => x.type !== "section").map((x) => x.id)); BR.render.draw(); return close(); }
    if (key === "fit") { BR.canvas.fit(); return close(); }
    if (key === "grid") { gridOn = !gridOn; wrap.classList.toggle("cvn-no-grid", !gridOn); return close(); }
    if (!n) return close();
    if (key === "edit") { BR.ui.editText(n.id); return close(); }
    if (key === "addActivation") { close(); BR.sequence.addActivation(n.id); return; }
    if (key === "fragAddOperand") { close(); const cell = contextCell || { r: 1 }; BR.data.tableOps.insertRow(n.id, Math.max(1, cell.r + 1)); return; }
    if (key === "fragDelOperand") { close(); const cell = contextCell || { r: 1 }; BR.data.tableOps.deleteRow(n.id, Math.max(1, cell.r)); return; }
    if (key === "mmChild") { close(); BR.mindmap.addChild(n.id); return; }
    if (key === "mmSibling") { close(); BR.mindmap.addSibling(n.id); return; }
    if (key === "mmCollapse") { close(); BR.mindmap.toggleCollapse(n.id); return; }
    if (key === "payloadReplace") { close(); BR.ui.openProperty(n.id); setTimeout(() => { const f = n.type === "image" ? document.getElementById("prop-img-url") : document.getElementById("prop-svg-code"); if (f) f.focus(); }, 0); return; }
    if (key === "payloadClear") { close(); if (n.locked) { BR.ui.toast("节点已锁定，先解锁再编辑"); return; } BR.payload.setContent(n.id, n.type === "image" ? { url: "", token: "" } : { svg_code: "" }); return; }
    if (key === "group") { const g = BR.data.groupSelection([...BR.state.selection]); close(); if (g) { BR.canvas.selectOnly(g.id); BR.ui.showToolbarForSelection(); } return; }
    if (key === "ungroup") { const g = n.type === "group" ? n : null; close(); if (g && BR.data.ungroup(g.id)) { BR.canvas.clearSelection(); BR.data.save(); BR.render.draw(); } return; }
    if (key === "segmentEdit") { const u = contextSegU; close(); BR.ui.editSegmentText(n.id, Number(u)); return; }
    if (["insRow","delRow","insCol","delCol","mergeR","mergeD","unmerge"].includes(key)) {
      const cell = contextCell; if (!cell || cell.owner !== n.id) return close();
      const ops = BR.data.tableOps;
      if (key === "insRow") ops.insertRow(n.id, cell.r);
      if (key === "delRow") ops.deleteRow(n.id, cell.r);
      if (key === "insCol") ops.insertCol(n.id, cell.c);
      if (key === "delCol") ops.deleteCol(n.id, cell.c);
      if (key === "mergeR") ops.merge(n.id, cell.r, cell.c, "right");
      if (key === "mergeD") ops.merge(n.id, cell.r, cell.c, "down");
      if (key === "unmerge") ops.unmerge(n.id, cell.r, cell.c);
      return close();
    }
    if (key === "copy") {
      const ids = BR.state.selection.has(n.id) ? [...BR.state.selection] : [n.id];
      const nodes = ids.map(BR.data.get).filter(Boolean);
      if (!BR.canvas.duplicateSelection()) return close();
      clipboard = nodes.map((x) => JSON.parse(JSON.stringify(x)));
      BR.ui.status(`已复制 ${ids.length} 个对象`);
      return close();
    }
    if (key === "lock") { if (n.locked && n.type === "section") {} BR.data.update(n.id, { locked: !n.locked }); BR.data.save(); BR.render.draw(); return close(); }
    if (key === "front" || key === "back") { BR.data.shiftZ([n.id], key); BR.render.draw(); return close(); }
    if (key === "delete") {
      const ids = BR.state.selection.has(n.id) ? [...BR.state.selection] : [n.id];
      const locked = ids.map(BR.data.get).filter((x) => x && x.locked);
      if (locked.length) { BR.ui.toast("锁定节点不能删除"); return close(); }
      ids.forEach((id) => BR.data.remove(id)); BR.canvas.clearSelection(); BR.data.save(); BR.render.draw(); return close();
    }
    if (key === "arrow" || key === "flow") { openSub(key); return; }
  }
  function openSub(kind) {
    closeSub();
    const n = target; if (!n) return;
    submenu = document.createElement("div");
    submenu.id = "cvn-context-sub";
    submenu.setAttribute("role", "menu");
    submenu.setAttribute("aria-label", kind === "arrow" ? "箭头样式" : "走线样式");
    const list = kind === "arrow" ? ARROWS().map((a) => ({ key: `a:${a.id}`, label: a.label, icon: "arrow", checked: arrowLabel(n.connector?.arrow_style) === a.label })) : FLOWS().map((f) => ({ key: `f:${f.id}`, label: f.label, icon: "flow", checked: flowLabel(n.connector?.shape) === f.label }));
    submenu.innerHTML = list.map((it) => `<button type="button" role="menuitem" tabindex="-1" data-key="${esc(it.key)}">${BR.icons.svg(it.icon, 15)}<span class="cvn-ctx-label">${esc(it.label)}</span>${it.checked ? BR.icons.svg("check", 14) : ""}</button>`).join("");
    menu.appendChild(submenu);
    const mr = menu.getBoundingClientRect(), sr = submenu.getBoundingClientRect();
    const left = mr.right + sr.width > wrap.clientWidth ? -sr.width - 2 : mr.width - 4;
    submenu.style.left = `${left}px`;
    submenu.style.top = `${kind === "arrow" ? 0 : 36}px`;
    submenu.querySelectorAll("button").forEach((b) => b.addEventListener("click", () => {
      const v = b.dataset.key.slice(2);
      if (kind === "arrow") BR.data.update(n.id, { connector: Object.assign({}, n.connector, { arrow_style: v }) });
      else BR.data.update(n.id, { connector: Object.assign({}, n.connector, { shape: v }) });
      BR.data.save(); BR.render.draw(); close();
    }));
    submenu.addEventListener("keydown", onSubKey);
    submenu.querySelector("button")?.focus({ preventScroll: true });
  }
  function closeSub() { submenu?.remove(); submenu = null; }
  function close() { closeSub(); menu?.remove(); menu = null; }
  function onMenuKey(ev) {
    const handled = ["ArrowDown", "ArrowUp", "Home", "End", "ArrowRight", "ArrowLeft", "Escape", "Enter", " ", "Tab"];
    if (!handled.includes(ev.key)) return;
    ev.preventDefault(); ev.stopPropagation();
    const items = [...menu.querySelectorAll(":scope > button")];
    const i = items.indexOf(document.activeElement);
    if (ev.key === "ArrowDown") items[(i + 1) % items.length]?.focus();
    else if (ev.key === "ArrowUp") items[(i - 1 + items.length) % items.length]?.focus();
    else if (ev.key === "Home") items[0]?.focus();
    else if (ev.key === "End") items[items.length - 1]?.focus();
    else if (ev.key === "ArrowRight" && items[i]?.dataset.sub) openSub(items[i].dataset.sub);
    else if (ev.key === "ArrowLeft") { closeSub(); items[i]?.focus(); }
    else if (ev.key === "Enter" || ev.key === " ") items[i]?.click();
    else if (ev.key === "Tab") items[(i + (ev.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
    else if (ev.key === "Escape") close();
  }
  function onSubKey(ev) {
    const handled = ["ArrowDown", "ArrowUp", "Home", "End", "ArrowLeft", "Escape", "Enter", " ", "Tab"];
    if (!handled.includes(ev.key)) return;
    ev.preventDefault(); ev.stopPropagation();
    const items = [...submenu.querySelectorAll("button")];
    const i = items.indexOf(document.activeElement);
    if (ev.key === "ArrowDown") items[(i + 1) % items.length]?.focus();
    else if (ev.key === "ArrowUp") items[(i - 1 + items.length) % items.length]?.focus();
    else if (ev.key === "Home") items[0]?.focus();
    else if (ev.key === "End") items[items.length - 1]?.focus();
    else if (ev.key === "ArrowLeft") { closeSub(); menu?.querySelector("button[data-sub]")?.focus(); }
    else if (ev.key === "Enter" || ev.key === " ") items[i]?.click();
    else if (ev.key === "Tab") items[(i + (ev.shiftKey ? -1 : 1) + items.length) % items.length]?.focus();
    else if (ev.key === "Escape") close();
  }
  function onKey(ev) {
    if (ev.key !== "Escape" || !menu) return;
    ev.preventDefault(); ev.stopPropagation(); close();
  }
  function paste() {
    if (!clipboard) { BR.ui.toast("剪贴板为空"); return; }
    const list = Array.isArray(clipboard) ? clipboard : [clipboard];
    const guard = BR.data.copyGuard(list);
    if (!guard.ok) { BR.ui.toast(guard.reason); return; }
    const wx = (point.x - BR.view.state.tx) / BR.view.state.scale, wy = (point.y - BR.view.state.ty) / BR.view.state.scale;
    const ids = [];
    list.forEach((src, i) => {
      const n = JSON.parse(JSON.stringify(src));
      n.id = BR.data.uid(n.type); n.x = Math.round(wx + i * 24); n.y = Math.round(wy + i * 24);
      if (n.connector) {
        const a = n.connector.start && n.connector.start.attached_object, b = n.connector.end && n.connector.end.attached_object;
        if (a && b) { n.connector.start = JSON.parse(JSON.stringify(src.connector.start)); n.connector.end = JSON.parse(JSON.stringify(src.connector.end)); }
        else { n.connector.start = { position: { x: n.x, y: n.y } }; n.connector.end = { position: { x: n.x + 160, y: n.y + 80 } }; }
      }
      const sec = BR.data.sectionAt(n.x, n.y);
      if (sec) { const sw = BR.data.worldOf(sec); n.parent_id = sec.id; n.x -= sw.x; n.y -= sw.y; } else delete n.parent_id;
      n.z_index = BR.data.maxZ() + 1;
      BR.data.add(n); ids.push(n.id);
    });
    if (BR.anchor) BR.anchor.spreadAll();
    BR.data.save(); BR.canvas.state.selection = new Set(ids); BR.render.draw(); BR.ui.status(`已粘贴 ${ids.length} 个对象`);
  }
  BR.context = { mount, close, getClipboard: () => clipboard, setClipboard: (v) => { clipboard = v; } };
})();
