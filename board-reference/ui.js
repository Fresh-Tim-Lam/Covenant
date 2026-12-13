/* 飞书画板参照实现 · UI：左侧类型/元素列表、悬浮工具栏、文本/导入导出/缩放。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const $ = (s) => document.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const TYPE_LABEL = { composite_shape: "形状", text_shape: "文字", sticky_note: "便签", connector: "连线", paint: "画笔", section: "分区" };
  const SHAPE_LABEL = { rect: "矩形", round_rect: "圆角矩形", ellipse: "椭圆", diamond: "菱形", triangle: "三角形", hexagon: "六边形", star: "五角星" };
  let listSig = "", toolbarTarget = null, hoverTimer = 0, hideTimer = 0, pinned = false, els = {};
  function mount() {
    els = {
      stage: $("#stage"), wrap: $("#canvas-wrap"), marquee: $("#marquee"), toolbar: $("#node-toolbar"),
      typeGroups: $("#type-groups"), list: $("#element-list"), count: $("#element-count"), search: $("#element-search"),
      status: $("#status-text"), selInfo: $("#selection-info"), zoomInfo: $("#zoom-info"), zoomValue: $("#zoom-value"),
      dialog: $("#text-dialog"), textInput: $("#text-input"), help: $("#help-dialog"), toast: $("#toast"),
      propDialog: $("#prop-dialog"), propText: $("#prop-text"), propFill: $("#prop-fill"), propStroke: $("#prop-stroke"), propWidth: $("#prop-width"), propLine: $("#prop-line"), propArrowStart: $("#prop-arrow-start"), propArrowEnd: $("#prop-arrow-end"), propRows: $("#prop-rows"), propCols: $("#prop-cols"), propColSizes: $("#prop-colsizes"), propMembers: $("#prop-members"), propDepth: $("#prop-depth"), propImgUrl: $("#prop-img-url"), propImgUpload: $("#prop-img-upload"), propImgFit: $("#prop-img-fit"), propImgAlt: $("#prop-img-alt"), propImgStatus: $("#prop-img-status"), propSvgCode: $("#prop-svg-code"), propSvgUpload: $("#prop-svg-upload"), propSvgFit: $("#prop-svg-fit"), propSvgStatus: $("#prop-svg-status"), propMmLayout: $("#prop-mm-layout"), propMmLine: $("#prop-mm-line"), propMmType: $("#prop-mm-type"), propMmCount: $("#prop-mm-count"), propMmDepth: $("#prop-mm-depth"), propLfType: $("#prop-lf-type"), propLfSize: $("#prop-lf-size"), propActY: $("#prop-act-y"), propActH: $("#prop-act-h"), propFragOp: $("#prop-frag-op"), propX: $("#prop-x"), propY: $("#prop-y"), propW: $("#prop-w"), propH: $("#prop-h"),
    };
    buildTypes();
    els.typeGroups.querySelector('[data-type="select"]')?.classList.add("active");
    bindCanvasUI();
    bindControls();
    bindProperty();
    BR.data.subscribe(() => { refreshList(); refreshProperties(); });
    refreshList(); refreshZoom(); refreshProperties();  }
  function buildTypes() {
    const groups = [
      ["工具", [{ type: "select", label: "选取", icon: "cursor" }]],
      ...["基础", "内容", "箭头", "符号"].map((g) => [g + "形状", BR.data.SHAPES.filter((s) => (s.group || "基础") === g).map((s) => ({ type: "composite_shape", shape: s.type, label: s.label, icon: s.icon }))]),
      ["文字 / 便签", [
        { type: "text_shape", label: "文字", icon: "text" },
        { type: "sticky_note", label: "便签", icon: "sticky" },
      ]],
      ["复杂节点", [
        { type: "table", label: "表格", icon: "table" },
        { type: "group", label: "分组", icon: "group" },
        { type: "table_uml", label: "UML 类表", icon: "table" },
        { type: "table_er", label: "ER 表", icon: "table" },
        { type: "image", label: "图片", icon: "image" },
        { type: "svg", label: "SVG", icon: "svg" },
        { type: "life_line", label: "生命线", icon: "lifeLine" },
        { type: "activation", label: "激活块", icon: "activation" },
        { type: "combined_fragment", label: "组合片段", icon: "fragment" },
        { type: "mind_map", label: "思维导图", icon: "mindMap" },
      ]],
      ["连线 / 分区", [
        { type: "connector", label: "连线", icon: "connector" },
        { type: "section", label: "分区", icon: "section" },
      ]],
      ["画笔", BR.data.brushes.map((b) => ({ type: "paint", paintType: b.type, label: b.label, icon: b.icon }))],
    ];
    els.typeGroups.innerHTML = groups.map(([title, items]) =>
      `<div class="type-group"><div class="type-group-title">${esc(title)}</div>` +
      items.map((it) => `<button type="button" class="type-row" draggable="true" data-type="${esc(it.type)}" data-shape="${esc(it.shape || "")}" data-paint="${esc(it.paintType || "")}" data-label="${esc(it.label)}"><span class="type-icon">${BR.icons.svg(it.icon, 16)}</span><span>${esc(it.label)}</span></button>`).join("") +
      `</div>`
    ).join("");
    els.typeGroups.querySelectorAll(".type-row").forEach((btn) => {
      btn.addEventListener("click", () => chooseTool(btn));
      btn.addEventListener("dragstart", (ev) => {
        const spec = specOf(btn);
        ev.dataTransfer.setData("application/x-board-node", JSON.stringify(spec));
        ev.dataTransfer.effectAllowed = "copy";
      });
    });
  }
  function onToolCancel() { els.typeGroups.querySelectorAll(".type-row").forEach((b) => b.classList.toggle("active", b.dataset.type === "select")); }
  function specOf(btn) {
    const type = btn.dataset.type, shape = btn.dataset.shape || undefined, paintType = btn.dataset.paint || undefined;
    return { type, shape, paintType, label: btn.dataset.label };
  }
  function chooseTool(btn) { const spec = specOf(btn);
    if (BR.connectorTool && BR.connectorTool.state() !== "idle") BR.connectorTool.exit();
    els.typeGroups.querySelectorAll(".type-row").forEach((b) => b.classList.toggle("active", b === btn));
    if (spec.type === "select") { BR.canvas.setMode("select"); status("选取：左键拖框选中完全包含的元素；Shift 加选；右键拖拽平移"); BR.canvas.redraw(); return; }
    if (spec.type === "paint") { BR.canvas.setMode("paint", spec.paintType); status(`画笔（${spec.label}）：按住左键拖动绘制，松手成笔；可连续绘制，右键/Esc 退出`); BR.canvas.redraw(); return; }
    else if (spec.type === "connector") { BR.canvas.setMode("connector"); status("连线：点击第一端点开始，完成后继续点击下一根（连续画线）；右键/Esc 退出"); }
    else { BR.canvas.setMode("place", spec); status(`放置 ${spec.label}：两次点击确定对角，第一点后预览跟随鼠标；Esc 退出`); BR.canvas.redraw(); }
  }
  function bindCanvasUI() {
    els.wrap.addEventListener("dragover", (ev) => { ev.preventDefault(); ev.dataTransfer.dropEffect = "copy"; });
    els.wrap.addEventListener("drop", (ev) => {
      ev.preventDefault();
      const raw = ev.dataTransfer.getData("application/x-board-node");
      if (!raw) return;
      let spec; try { spec = JSON.parse(raw); } catch (e) { return; }
      const r = els.wrap.getBoundingClientRect();
      const p = BR.canvas.view.unproject(ev.clientX - r.left, ev.clientY - r.top);
      BR.canvas.setMode("select");
      BR.canvas.placeNode(spec, p);
      status(`已放置 ${spec.label}`);
    });
    els.stage.addEventListener("pointerover", (ev) => {
      const el = ev.target.closest && ev.target.closest("[data-node-id]");
      if (!el) return;
      if (pinned) return;
      const id = el.getAttribute("data-node-id");
      const n = BR.data.get(id);
      if (n && n.type === "section" && BR.state.selection.size && !BR.state.selection.has(id)) return;
      clearTimeout(hideTimer);
      clearTimeout(hoverTimer);
      hoverTimer = window.setTimeout(() => showToolbar(id, false), 120);
    });
    els.stage.addEventListener("pointerout", (ev) => {
      const to = ev.relatedTarget;
      if (to && (to.closest && (to.closest("#node-toolbar") || to.closest("[data-node-id]")))) return;
      if (pinned) return;
      clearTimeout(hoverTimer);
      hideTimer = window.setTimeout(() => { if (!pinned) hideToolbar(); }, 180);
    });
    els.stage.addEventListener("click", (ev) => {
      if (BR.canvas.state.connectorTool || (BR.connectorTool && BR.connectorTool.isPending())) return;
      if (BR.canvas.state.suppressClick) { BR.canvas.state.suppressClick = false; return; }
      const el = ev.target.closest && ev.target.closest("[data-node-id]");
      if (el) {
        const id = el.getAttribute("data-node-id"); clearTimeout(hoverTimer);
        showToolbar(id, true);
      } else if (!ev.shiftKey) hideToolbar();
    });
    els.toolbar.addEventListener("pointerenter", () => { clearTimeout(hideTimer); clearTimeout(hoverTimer); });
    els.toolbar.addEventListener("pointerleave", () => { if (!pinned) hideTimer = window.setTimeout(hideToolbar, 180); });
    els.toolbar.addEventListener("click", onToolbarClick);
    els.wrap.addEventListener("pointerdown", (ev) => { if (!pinned && !(ev.target.closest && ev.target.closest("#node-toolbar"))) hideToolbar(); }, true);
    els.dialog.addEventListener("close", () => {
      if (els.dialog.dataset.mode === "cell") {
        if (els.dialog.returnValue === "ok") BR.data.tableOps.setCell(els.dialog.dataset.ownerId, Number(els.dialog.dataset.cellR), Number(els.dialog.dataset.cellC), els.textInput.value);
        delete els.dialog.dataset.mode; delete els.dialog.dataset.ownerId; delete els.dialog.dataset.cellR; delete els.dialog.dataset.cellC;
        return;
      }
      if (els.dialog.dataset.mode === "segment") {
        if (els.dialog.returnValue === "ok") BR.data.setSegmentText(els.dialog.dataset.ownerId, Number(els.dialog.dataset.segU), els.textInput.value);
        delete els.dialog.dataset.mode; delete els.dialog.dataset.ownerId; delete els.dialog.dataset.segU;
        return;
      }
      if (els.dialog.returnValue === "ok") {
        const id = els.dialog.dataset.nodeId;
        const n = id ? BR.data.get(id) : null;
        if (n) {
          const text = els.textInput.value;
          if (BR.mindmap && BR.mindmap.isMindMap(n) && BR.history && BR.history.pushNow) BR.history.pushNow();
          if (n.type === "section") { BR.data.update(id, { section: Object.assign({}, n.section, { title: text || "分区" }) }); BR.data.save(); BR.render.draw(); return; }
          const fs = Number(n.text && n.text.font_size) || 14;
          const maxLine = Math.max(0, ...text.split(/\n/).map((line) => BR.render.textW(line, fs)));
          const width = Math.max(n.width, Math.min(620, Math.ceil(maxLine) + 24));
          BR.data.update(id, { text, width });
          BR.data.save();
          BR.render.draw();
          if (BR.mindmap && BR.mindmap.isMindMap(n)) BR.mindmap.afterText(id);
        }
      }
    });
  }
  function showToolbar(id, pin) {
    const n = BR.data.get(id); if (!n) return;
    toolbarTarget = id;
    pinned = !!pin; els.toolbar.hidden = false;
    els.toolbar.dataset.target = id;
    els.toolbar.querySelector('[data-action="edit"]').hidden = n.type === "paint";
    els.toolbar.querySelector('[data-action="connect"]').hidden = n.type === "paint" || n.type === "connector";
    const gb = els.toolbar.querySelector('[data-action="group"]'), ugb = els.toolbar.querySelector('[data-action="ungroup"]'); if (gb) gb.hidden = true; if (ugb) ugb.hidden = n.type !== "group";
    const lockBtn = els.toolbar.querySelector('[data-action="lock"]'); BR.icons.set(lockBtn, n.locked ? "unlock" : "lock");
    lockBtn.setAttribute("aria-label", n.locked ? "解锁" : "锁定");
    positionToolbar(n);
    if (pin) els.toolbar.querySelector("button").focus({ preventScroll: true });
  }
  function positionToolbar(n) {
    if (!n) return;
    const wb = BR.data.worldOf(n);
    let b = { x: wb.x, y: wb.y, w: n.width, h: n.height };
    if (n.type === "connector") {
      const g = BR.render.connectorGeometry(n, BR.data.board);
      b = { x: Math.min(g.s.x, g.e.x), y: Math.min(g.s.y, g.e.y), w: Math.abs(g.e.x - g.s.x) || 1, h: Math.abs(g.e.y - g.s.y) || 1 };
    }
    const bs = BR.canvas.view.project(b.x, b.y);
    const be = BR.canvas.view.project(b.x + b.w, b.y + b.h);
    const w = els.toolbar.offsetWidth || 176;
    const h = els.toolbar.offsetHeight || 32;
    const left = Math.max(8, Math.min(els.wrap.clientWidth - w - 8, (bs.x + be.x) / 2 - w / 2));
    let top = bs.y - h - 10;
    if (top < 8) top = be.y + 10;
    els.toolbar.style.left = `${left}px`;
    els.toolbar.style.top = `${top}px`;
    els.toolbar.style.transformOrigin = `${Math.max(0, Math.min(w, (bs.x + be.x) / 2 - left))}px bottom`;
  }
  function hideToolbar() {
    els.toolbar.hidden = true; toolbarTarget = null; pinned = false; delete els.toolbar.dataset.target;
  }
  function showToolbarForSelection() {
    const ids = [...BR.state.selection];
    if (ids.length === 1) showToolbar(ids[0], true);
    else if (ids.length > 1) {
      const b = BR.render.bounds(BR.data.board, BR.state.selection);
      showToolbar(ids[0], false);
      const gb = els.toolbar.querySelector('[data-action="group"]'), ugb = els.toolbar.querySelector('[data-action="ungroup"]'); if (gb) gb.hidden = false; if (ugb) ugb.hidden = true;
      const bs = BR.canvas.view.project(b.x, b.y), be = BR.canvas.view.project(b.x + b.w, b.y + b.h);
      els.toolbar.style.left = `${Math.max(8, (bs.x + be.x) / 2 - 88)}px`;
      els.toolbar.style.top = `${Math.max(8, bs.y - 42)}px`;
      pinned = false; toolbarTarget = null;
    }
  }
  function onToolbarClick(ev) {
    const b = ev.target.closest && ev.target.closest("button[data-action]");
    if (!b) return;
    const action = b.dataset.action;
    const ids = BR.state.selection.size ? [...BR.state.selection] : toolbarTarget ? [toolbarTarget] : [];
    if (!ids.length) return;
    if (action === "group") { const g = BR.data.groupSelection(ids); if (g) { BR.canvas.selectOnly(g.id); BR.ui.showToolbarForSelection(); } return; }
    if (action === "ungroup") { const g = ids.map(BR.data.get).find((n) => n && n.type === "group"); if (g && BR.data.ungroup(g.id)) { BR.canvas.clearSelection(); BR.data.save(); BR.render.draw(); hideToolbar(); } return; }
    if (action === "edit") { BR.ui.openProperty(ids[0]); return; }
    if (action === "connect") { const br = b.getBoundingClientRect(), wrap = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.unproject(br.left + br.width / 2 - wrap.left, br.top + br.height / 2 - wrap.top); BR.canvas.selectOnly(ids[0]); BR.canvas.setMode("connector"); BR.connectorTool.startEntry(ids[0], null, s); hideToolbar(); status("已选起点：点击目标元素完成；点空白/Esc 取消"); return; }
    if (action === "delete") {
      const locked = ids.map(BR.data.get).filter((n) => n && (n.locked || BR.data.isLockedByAncestor(n.id)));
      if (locked.length) { status(`已锁定 ${locked.length} 个节点，无法删除`); toast("锁定节点不能删除"); return; }
      ids.forEach((id) => BR.data.remove(id));
      BR.canvas.clearSelection(); BR.data.save(); BR.render.draw(); hideToolbar(); return;
    }
    if (action === "lock") {
      ids.forEach((id) => { const n = BR.data.get(id); if (n) BR.data.update(id, { locked: !n.locked }); });
      BR.data.save(); BR.render.draw(); status(ids.length > 1 ? "已切换锁定状态" : (BR.data.get(ids[0]).locked ? "已锁定" : "已解锁")); return;
    }
    if (action === "front" || action === "back") {
      BR.data.shiftZ(ids, action);
      BR.render.draw(); status(action === "front" ? "已置顶" : "已置底"); return;
    }
    if (action === "duplicate") { if (BR.canvas.duplicateSelection()) status("已复制"); hideToolbar(); }
  }
  function editText(id) {
    const n = BR.data.get(id); if (!n) return; if (n.locked || BR.data.isLockedByAncestor(n.id)) { toast("已锁定，先解锁再编辑"); return; }
    delete els.dialog.dataset.mode; delete els.dialog.dataset.ownerId; delete els.dialog.dataset.segU;
    const title = document.getElementById("text-title"); if (title) title.textContent = "编辑文字";
    els.textInput.placeholder = "输入节点文字";
    const value = n.type === "section" ? (n.section && n.section.title) || "分区" : (n.text && n.text.text) || "";
    els.dialog.dataset.nodeId = id; els.textInput.value = value; els.dialog.showModal(); els.textInput.focus();
  }
  function editSegmentText(id, segU, entryU) {
    const n = BR.data.get(id); if (!n || n.type !== "connector" || !BR.segmentText) return;
    if (n.locked || BR.data.isLockedByAncestor(n.id)) { toast("已锁定，先解锁再编辑"); return; }
    const info = BR.segmentText.segmentBounds(n, BR.data.board);
    const idx = BR.segmentText.segIndexAt(n, BR.data.board, Number(segU));
    if (idx < 0 || !info.segments[idx]) return;
    const seg = info.segments[idx];
    const entries = (n.connector.segment_texts || []).slice().sort((x, y) => x.u - y.u);
    const targetU = Number.isFinite(entryU) ? entryU : seg.u0;
    const cur = entries.find((e) => Math.abs(Number(e.u) - targetU) < 1e-6);
    const title = document.getElementById("text-title");
    if (title) title.textContent = `编辑文字 · 第 ${idx + 1} 段（共 ${info.segments.length} 段）`;
    els.textInput.placeholder = `输入第 ${idx + 1} 段文字（留空则清除）`;
    els.dialog.dataset.mode = "segment"; els.dialog.dataset.ownerId = id; els.dialog.dataset.segU = String(targetU);
    els.dialog.dataset.nodeId = "";
    els.textInput.value = cur ? cur.text : "";
    els.dialog.showModal(); els.textInput.focus(); els.textInput.setSelectionRange(els.textInput.value.length, els.textInput.value.length);
  }
  function editCell(id, r, c) {
    const n = BR.data.get(id); if (!n || !BR.table || !BR.table.isTable(n)) return;
    if (n.locked || BR.data.isLockedByAncestor(n.id)) { toast("已锁定，先解锁再编辑"); return; }
    const t = BR.table.normalize(n), rec = (t.cells || []).find((x) => x.row_index === r && x.col_index === c);
    const title = document.getElementById("text-title"); if (title) title.textContent = `编辑单元格 ${r},${c}`;
    els.textInput.placeholder = `输入单元格 ${r},${c} 文字（留空则清除）`;
    els.dialog.dataset.mode = "cell"; els.dialog.dataset.ownerId = id; els.dialog.dataset.cellR = String(r); els.dialog.dataset.cellC = String(c);
    els.dialog.dataset.nodeId = "";
    els.textInput.value = rec && rec.text ? rec.text.text || "" : "";
    els.dialog.showModal(); els.textInput.focus(); els.textInput.setSelectionRange(els.textInput.value.length, els.textInput.value.length);
  }
  let propId = null, propOld = null, pendingPayload = null, pendingClear = null;
  function openProperty(id) {
    const n = BR.data.get(id); if (!n || n.type === "paint") return;
    propId = id; const s = n.style || {}, w = BR.data.worldOf(n);
    const conn = n.connector || {};
    if (n.type === "connector") { els.propArrowStart.innerHTML = BR.data.ARROWS.map((a) => `<option value="${a.id}">${a.label}</option>`).join(""); els.propArrowEnd.innerHTML = els.propArrowStart.innerHTML; els.propArrowStart.value = conn.arrow_style_start || "none"; els.propArrowEnd.value = conn.arrow_style || "none"; }
    document.querySelectorAll(".arrow-field").forEach((el) => { el.hidden = n.type !== "connector"; });
    const isTbl = !!(BR.table && BR.table.isTable(n)), tb = isTbl ? BR.table.normalize(n) : null;
    document.querySelectorAll(".table-field").forEach((el) => { el.hidden = !isTbl; });
    if (isTbl) { els.propRows.value = tb.row_sizes.length; els.propCols.value = tb.col_sizes.length; els.propColSizes.value = tb.col_sizes.join(","); }
    const pkind = BR.payload ? BR.payload.kind(n) : null;
    document.querySelectorAll(".image-field").forEach((el) => { el.hidden = pkind !== "image"; }); document.querySelectorAll(".svg-field").forEach((el) => { el.hidden = pkind !== "svg"; });
    pendingPayload = null; pendingClear = null;
    if (pkind === "image") {
      const im = n.image || {}; els.propImgUrl.value = im.url || ""; els.propImgFit.value = im.fit || "contain"; els.propImgAlt.value = im.alt || "";
      els.propImgStatus.value = im.natural ? `${im.natural.w}×${im.natural.h}` : im.token ? "token 未解析" : im.url ? "待加载" : "空";
      els.propImgUrl.disabled = !!n.locked; els.propImgFit.disabled = !!n.locked; els.propImgAlt.disabled = !!n.locked;
    }
    if (pkind === "svg") {
      const sv = n.svg || {}; els.propSvgCode.value = sv.svg_code || ""; els.propSvgFit.value = sv.fit || "contain";
      els.propSvgStatus.value = sv.svg_code ? `${String(sv.svg_code.length)} 字符` : "空";
      els.propSvgCode.disabled = !!n.locked; els.propSvgFit.disabled = !!n.locked;
    }
    const isMm = !!(BR.mindmap && BR.mindmap.isMindMap(n)), mmRoot = isMm && BR.mindmap.isRoot(n);
    document.querySelectorAll(".mindmap-field").forEach((el) => { el.hidden = !isMm; });
    if (isMm) {
      const root = BR.mindmap.rootOf(n), all = [root, ...BR.mindmap.descendants(root)];
      els.propMmLayout.value = (root.mind_map_root && root.mind_map_root.layout) || "left_right";
      els.propMmLine.value = (root.mind_map_root && root.mind_map_root.line_style) || "round_angle";
      els.propMmType.value = (mmRoot ? root.mind_map_root.type : n.mind_map_node.type) || "mind_map_round_rect";
      els.propMmCount.value = all.length; let dep = 0; const walk = (x, d) => { dep = Math.max(dep, d); BR.mindmap.children(x).forEach((c) => walk(c, d + 1)); }; walk(root, 0); els.propMmDepth.value = dep;
      els.propMmLayout.disabled = !mmRoot || n.locked; els.propMmLine.disabled = !mmRoot || n.locked; els.propMmType.disabled = !!n.locked;
    }
    const lf = n.type === "life_line", act = n.type === "activation", frag = n.type === "combined_fragment";
    document.querySelectorAll(".lifeline-field").forEach((el) => { el.hidden = !lf; }); document.querySelectorAll(".activation-field").forEach((el) => { el.hidden = !act; }); document.querySelectorAll(".fragment-field").forEach((el) => { el.hidden = !frag; });
    if (lf) { els.propLfType.value = (n.lifeline && n.lifeline.type) || "object_lifeline"; els.propLfSize.value = (n.lifeline && n.lifeline.size) || n.height; els.propLfType.disabled = !!n.locked; els.propLfSize.disabled = !!n.locked; }
    if (act) { els.propActY.value = Math.round(n.y); els.propActH.value = Math.round(n.height); }
    if (frag && BR.sequence) { els.propFragOp.innerHTML = BR.sequence.OPERATORS.map((o) => `<option value="${o}">${o}</option>`).join("") + '<option value="__custom">自定义…</option>'; const op = (n.table && n.table.title) || "alt"; els.propFragOp.value = BR.sequence.OPERATORS.includes(op) ? op : "__custom"; }
    const isGrp = n.type === "group"; document.querySelectorAll(".group-field").forEach((el) => { el.hidden = !isGrp; }); if (isGrp) { els.propMembers.value = BR.data.membersOf(n.id).length; els.propDepth.value = BR.data.depthOf(n.id); }
    propOld = n.type === "connector" ? JSON.parse(JSON.stringify(conn)) : null;
    els.propText.value = n.type === "section" ? (n.section && n.section.title) || "分区" : (n.text && n.text.text) || "";
    els.propFill.value = s.fill_color || "#ffffff";
    els.propStroke.value = s.border_color || "#2563eb";
    els.propWidth.value = Number(s.border_width) || 2;
    els.propLine.value = s.border_style === "dashed" || s.border_style === "dotted" ? s.border_style : "solid";
    els.propX.value = Math.round(w.x); els.propY.value = Math.round(w.y);
    els.propW.value = Math.round(n.width); els.propH.value = Math.round(n.height);
    renderSegmentList(n);
    els.propDialog.showModal();
  }
  function renderSegmentList(n) {
    const box = document.getElementById("prop-segments"); if (!box) return;
    box.innerHTML = "";
    if (n.type !== "connector" || !BR.segmentText) return;
    const info = BR.segmentText.segmentBounds(n, BR.data.board);
    if (info.degenerate) { box.textContent = "连线退化，暂不能编辑分段文本"; return; }
    const entries = (n.connector.segment_texts || []).slice().sort((a, b) => a.u - b.u);
    if (!info.segments.length) return;
    info.segments.forEach((seg, i) => {
      const cur = entries.filter((e) => Number(e.u) >= seg.u0 - 1e-9 && Number(e.u) < seg.u1 - 1e-9);
      const preview = cur.length ? cur.map((e) => String(e.text).replace(/\n/g, " ").slice(0, 12)).join(" / ") : "（空）";
      const row = document.createElement("div"); row.className = "prop-segment-row";
      row.innerHTML = `<span>第 ${i + 1} 段</span><span class="seg-preview">u ${seg.u0.toFixed(3)}–${seg.u1.toFixed(3)} · ${BR.esc ? BR.esc(preview) : preview}</span><button type="button" class="prop-seg-edit" data-owner="${n.id}" data-seg-u="${seg.u0}">编辑</button>`;
      box.appendChild(row);
    });
  }
  function applyProperty() {
    const n = BR.data.get(propId); if (!n) return;
    if (BR.sequence && (n.type === "life_line" || n.type === "activation" || n.type === "combined_fragment")) {
      if (n.locked) { toast("节点已锁定，先解锁再编辑"); return; }
      if (n.type === "life_line") { const size = Math.max(120, Math.min(4000, Number(els.propLfSize.value) || n.height)); const t = els.propLfType.value; BR.data.update(propId, { lifeline: Object.assign({}, n.lifeline, { type: t, size }), height: size, text: els.propText.value || n.text.text }); }
      else if (n.type === "activation") { BR.data.update(propId, { y: Math.max(0, Number(els.propActY.value) || 0), height: Math.max(24, Number(els.propActH.value) || n.height), text: String(els.propText.value || "") }); }
      else { let op = els.propFragOp.value; if (op === "__custom") op = prompt("自定义操作符", (n.table && n.table.title) || "alt") || "alt"; BR.data.tableOps.setTitle(propId, op); BR.data.update(propId, { text: String(els.propText.value || "") }); }
      BR.data.save(); BR.render.draw(); return;
    }
    if (BR.mindmap && BR.mindmap.isMindMap(n)) {
      if (n.locked) { toast("节点已锁定，先解锁再编辑"); return; }
      const root = BR.mindmap.rootOf(n);
      if (BR.mindmap.isRoot(n)) { if (els.propMmLayout.value !== root.mind_map_root.layout) BR.mindmap.setLayout(n.id, els.propMmLayout.value); if (els.propMmLine.value !== root.mind_map_root.line_style) BR.mindmap.setLineStyle(n.id, els.propMmLine.value); }
      if (els.propMmType.value !== (BR.mindmap.isRoot(n) ? root.mind_map_root.type : n.mind_map_node.type)) BR.mindmap.setType(n.id, els.propMmType.value);
      return;
    }
    if (BR.payload && BR.payload.isPayload(n)) {
      if (n.locked) { toast("节点已锁定，先解锁再编辑"); return; }
      const k = BR.payload.kind(n);
      if (pendingClear === k) { BR.payload.setContent(propId, k === "image" ? { url: "", token: "" } : { svg_code: "" }); pendingClear = null; pendingPayload = null; return; }
      const patch = k === "image" ? { url: els.propImgUrl.value, fit: els.propImgFit.value, alt: els.propImgAlt.value } : { svg_code: els.propSvgCode.value, fit: els.propSvgFit.value };
      if (pendingPayload && pendingPayload.kind === k) Object.assign(patch, k === "image" ? { url: pendingPayload.url } : { svg_code: pendingPayload.svg_code });
      BR.payload.setContent(propId, patch); BR.data.update(propId, { text: String(els.propText.value || "") }); BR.data.save(); BR.render.draw(); pendingPayload = null; return;
    }
    if (BR.table && BR.table.isTable(n)) {
      BR.data.tableOps.apply(propId, { title: els.propText.value, rows: els.propRows.value, cols: els.propCols.value, colSizes: String(els.propColSizes.value || "").split(",").map((v) => Number(v.trim())).filter((v) => Number.isFinite(v)) });
      const n2 = BR.data.get(propId) || n;
      const st2 = Object.assign({}, n2.style, { fill_color: els.propFill.value, border_color: els.propStroke.value, border_width: String(Math.max(1, Number(els.propWidth.value) || 2)), border_style: els.propLine.value });
      BR.data.update(propId, { style: st2, text: String(els.propText.value || "") }); BR.data.save(); BR.render.draw(); return;
    }
    const style = Object.assign({}, n.style, { fill_color: els.propFill.value, border_color: els.propStroke.value, border_width: String(Math.max(1, Number(els.propWidth.value) || 2)), border_style: els.propLine.value });
    const patch = { style };
    if (n.type === "section") patch.section = Object.assign({}, n.section, { title: els.propText.value || "分区" });
    else if (n.type === "connector") {
      patch.text = Object.assign({}, n.text, { text: els.propText.value });
      patch.connector = Object.assign({}, n.connector, { arrow_style: els.propArrowEnd.value || "none", arrow_style_start: els.propArrowStart.value === "none" ? undefined : els.propArrowStart.value });
    }
    else patch.text = els.propText.value;
    if (n.type !== "connector") {
      const off = BR.data.parentOffset(n.id);
      const x = Math.round(Number(els.propX.value) || 0), y = Math.round(Number(els.propY.value) || 0);
      patch.x = x - off.x; patch.y = y - off.y;
      patch.width = Math.max(24, Math.round(Number(els.propW.value) || n.width));
      patch.height = Math.max(24, Math.round(Number(els.propH.value) || n.height));
    }
    BR.data.update(propId, patch);
    if (n.type === "section") BR.data.settleAll();
    BR.data.save(); BR.render.draw();
  }
  function bindProperty() {
    function readPayloadFile(file, isSvg) {
      if (!file) return;
      if (isSvg) {
        if (!/\.svg$/i.test(file.name) && file.type !== "image/svg+xml") { toast("请选择 SVG 文件"); return; }
        if (file.size > 200 * 1024) { toast("SVG 文件超过 200KB"); return; }
        const r = new FileReader(); r.onload = () => { pendingPayload = { kind: "svg", svg_code: String(r.result || "") }; if (els.propSvgStatus) els.propSvgStatus.value = "待提交：" + file.name; }; r.readAsText(file);
        return;
      }
      if (!/^image\//.test(file.type) && !/\.(png|jpe?g|gif|webp)$/i.test(file.name)) { toast("请选择 PNG/JPG/GIF/WebP 图片"); return; }
      if (file.size > 2 * 1024 * 1024) { toast("图片超过 2MB"); return; }
      const r = new FileReader(); r.onload = () => { pendingPayload = { kind: "image", url: String(r.result || "") }; if (els.propImgStatus) els.propImgStatus.value = "待提交：" + file.name; }; r.readAsDataURL(file);
    }
    if (els.propImgUpload) els.propImgUpload.addEventListener("change", () => readPayloadFile(els.propImgUpload.files && els.propImgUpload.files[0], false));
    if (els.propSvgUpload) els.propSvgUpload.addEventListener("change", () => readPayloadFile(els.propSvgUpload.files && els.propSvgUpload.files[0], true));
    if (els.propImgClear) els.propImgClear.addEventListener("click", () => { pendingClear = "image"; pendingPayload = null; if (els.propImgStatus) els.propImgStatus.value = "待清除"; });
    if (els.propSvgClear) els.propSvgClear.addEventListener("click", () => { pendingClear = "svg"; pendingPayload = null; if (els.propSvgStatus) els.propSvgStatus.value = "待清除"; });

    const restore = () => { if (propOld && propId) { const n = BR.data.get(propId); if (n && n.type === "connector") { BR.data.update(propId, { connector: JSON.parse(JSON.stringify(propOld)) }); BR.render.draw(); } } };
    els.propDialog.addEventListener("close", () => {
      if (els.propDialog.returnValue === "ok") applyProperty();
      else restore();
      propId = null; propOld = null;
    });
    const previewArrow = () => {
      if (!propId) return; const n = BR.data.get(propId); if (!n || n.type !== "connector") return;
      BR.data.update(propId, { connector: Object.assign({}, n.connector, { arrow_style: els.propArrowEnd.value || "none", arrow_style_start: els.propArrowStart.value === "none" ? undefined : els.propArrowStart.value }) });
      BR.render.draw();
    };
    document.getElementById("prop-segments").addEventListener("click", (ev) => {
      const b = ev.target.closest && ev.target.closest(".prop-seg-edit"); if (!b) return;
      const owner = b.dataset.owner, u = Number(b.dataset.segU);
      els.propDialog.close("cancel");
      setTimeout(() => editSegmentText(owner, u), 0);
    });
    els.propArrowStart.addEventListener("change", previewArrow);
    els.propArrowEnd.addEventListener("change", previewArrow);
    $("#prop-cancel").addEventListener("click", () => els.propDialog.close("cancel"));
    $("#prop-ok").addEventListener("click", () => els.propDialog.close("ok"));
    for (const [dlg, val] of [[els.dialog, "cancel"], [els.propDialog, "cancel"], [els.help, "cancel"]]) dlg.addEventListener("pointerdown", (ev) => { if (ev.target === dlg) dlg.close(val); });
  }
  function bindControls() {
    $("#zoom-in").addEventListener("click", () => zoomBy(1.2));
    $("#zoom-out").addEventListener("click", () => zoomBy(1 / 1.2));
    $("#zoom-fit").addEventListener("click", () => BR.canvas.fit());
    els.zoomValue.addEventListener("click", () => { BR.canvas.view.state.scale = 1; BR.canvas.fit(); });
    $("#btn-import").addEventListener("click", () => $("#file-input").click());
    $("#file-input").addEventListener("change", async (ev) => {
      const f = ev.target.files && ev.target.files[0]; if (!f) return;
      try {
        const text = await f.text();
        BR.data.importJSON(text);
        BR.data.save(); BR.canvas.clearSelection(); BR.canvas.fit(); status("已导入 JSON");
      } catch (e) { toast(`导入失败：${e.message}`); }
      ev.target.value = "";
    });
    $("#btn-export").addEventListener("click", exportFile);
    $("#btn-help").addEventListener("click", () => els.help.showModal());
    els.search.addEventListener("input", () => refreshList());
    $("#btn-undo").addEventListener("click", () => BR.history && BR.history.undo());
    $("#btn-redo").addEventListener("click", () => BR.history && BR.history.redo());
  }
  function zoomBy(f) {
    const r = els.wrap.getBoundingClientRect();
    const before = BR.canvas.view.unproject(r.width / 2, r.height / 2);
    const scale = Math.max(0.2, Math.min(4, BR.canvas.view.state.scale * f));
    BR.canvas.view.state.scale = scale;
    BR.canvas.view.state.tx = r.width / 2 - before.x * scale;
    BR.canvas.view.state.ty = r.height / 2 - before.y * scale;
    BR.render.draw(); refreshZoom();
  }
  function exportFile() {
    const blob = new Blob([BR.data.exportJSON()], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "board-reference.json";
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    status("已导出 JSON");
  }
  function refreshList() {
    if (!els.list || !BR.data.board) return;
    const q = (els.search.value || "").trim().toLowerCase();
    const nodes = BR.data.board.nodes.filter((n) => !q || nodeLabel(n).toLowerCase().includes(q) || n.id.toLowerCase().includes(q));
    const sig = nodes.map((n) => `${n.id}:${n.type}:${n.text && n.text.text}:${n.composite_shape ? n.composite_shape.type : ""}:${n.locked}`).join("|");
    if (sig === listSig) { els.count.textContent = String(BR.data.board.nodes.length); updateSelectedRows(); return; }
    listSig = sig;
    els.count.textContent = String(BR.data.board.nodes.length);
    if (!nodes.length) { els.list.innerHTML = `<div class="element-empty">暂无元素</div>`; return; }
    const groups = new Map();
    nodes.forEach((n) => { const k = groupOf(n); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(n); });
    els.list.innerHTML = [...groups.entries()].map(([title, arr]) =>
      `<div class="type-group"><div class="type-group-title">${esc(title)}</div>` +
      arr.map((n) => `<button type="button" class="element-item" data-id="${esc(n.id)}"><span class="etype-icon">${BR.icons.svg(BR.icons.forNode(n), 16)}</span><span>${esc(nodeLabel(n))}</span><span class="etype">${esc(nodeTypeLabel(n))}</span></button>`).join("") +
      `</div>`
    ).join("");
    els.list.querySelectorAll(".element-item").forEach((btn) => {
      btn.addEventListener("click", (ev) => {
        const id = btn.dataset.id;
        if (ev.shiftKey) BR.canvas.toggleSelect(id); else BR.canvas.selectOnly(id);
        showToolbar(id, true);
        const n = BR.data.get(id); if (n) { const p = BR.canvas.view.project(n.x + n.width / 2, n.y + n.height / 2); els.wrap.scrollTo && 0; }
      });
    });
    updateSelectedRows();
  }
  function updateSelectedRows() { els.list.querySelectorAll(".element-item").forEach((b) => b.classList.toggle("selected", BR.state.selection.has(b.dataset.id))); }
  function nodeLabel(n) {
    if (n.type === "connector") return "连线";
    if (n.type === "paint") return n.paint && n.paint.type === "marker" ? "马克笔" : "高亮笔";
    const t = n.text && n.text.text ? n.text.text : "";
    return t ? t.slice(0, 22) : (n.type === "section" ? (n.section && n.section.title) || "分区" : nodeTypeLabel(n));
  }
  function nodeTypeLabel(n) {
    if (n.type === "composite_shape") return SHAPE_LABEL[n.composite_shape && n.composite_shape.type] || "形状";
    return TYPE_LABEL[n.type] || n.type;
  }
  function groupOf(n) { return n.type === "composite_shape" ? "基础图形" : n.type === "sticky_note" || n.type === "text_shape" ? "文字 / 便签" : n.type === "connector" || n.type === "section" ? "连线 / 分区" : "画笔"; }
  function refreshProperties() {
    const count = BR.state.selection.size;
    els.selInfo.textContent = count ? `已选 ${count} 个元素` : "";
    updateSelectedRows();
  }
  function refreshToolbar() {
    if (toolbarTarget) { const n = BR.data.get(toolbarTarget); if (n) positionToolbar(n); else hideToolbar(); }
    else if (pinned && BR.state.selection.size === 1) { const n = BR.data.get([...BR.state.selection][0]); if (n) positionToolbar(n); }
  }
  function refreshZoom() {
    const p = Math.round((BR.canvas.view.state.scale || 1) * 100);
    els.zoomInfo.textContent = `${p}%`;
    els.zoomValue.textContent = `${p}%`;
  }
  function setModeHint(state) {
    if (state.mode === "select") {
      els.typeGroups.querySelectorAll(".type-row").forEach((b) => b.classList.toggle("active", b.dataset.type === "select"));
      els.stage.style.cursor = "default";
    }
  }
  function onHover() {}
  function onCreated(n) { refreshList(); refreshProperties(); status(`已创建 ${nodeTypeLabel(n)}`); }
  function status(text) { els.status.textContent = text; }
  let toastTimer = 0;
  function toast(text) { els.toast.textContent = text; els.toast.classList.add("show"); clearTimeout(toastTimer); toastTimer = setTimeout(() => els.toast.classList.remove("show"), 1800); }
  BR.ui = { mount, refreshList, refreshProperties, refreshToolbar, refreshZoom, hideToolbar, showToolbarForSelection, setModeHint, onHover, onCreated, editText, status, toast, onToolCancel, openProperty, editText, editSegmentText, editCell };
  window.addEventListener("resize", () => { if (toolbarTarget) { const n = BR.data.get(toolbarTarget); if (n) positionToolbar(n); } });
})();
