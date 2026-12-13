/* 飞书画板参照实现 · 数据层：board-v1 节点模型 / localStorage / 导入导出。
 * 与 Feishu OpenAPI board-v1 对齐：基础属性 x/y/width/height/angle/locked/z_index/text/style，
 * 专属属性 composite_shape/connector/section/paint/sticky_note。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const VERSION = "covenant/board-reference/v1";
  const STORAGE_KEY = "covenant.board-reference.v1";
  const SETTINGS_KEY = "covenant.board-reference.settings.v1";
  const REGION_TYPES = ["section", "group", "life_line"];
  const DETACH_RATIO = 0.5, MAX_DEPTH = 5, GROUP_MIN_SIZE = 24;
  const settings = { ownershipMode: "first" };
  try { const saved = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "null"); if (saved && (saved.ownershipMode === "first" || saved.ownershipMode === "later")) settings.ownershipMode = saved.ownershipMode; } catch (e) { /* ignore */ }

  const SHAPES = [
    { type: "rect", label: "矩形", icon: "shapeRect", group: "基础" },
    { type: "round_rect", label: "圆角矩形", icon: "shapeRound", group: "基础" },
    { type: "ellipse", label: "椭圆", icon: "shapeEllipse", group: "基础" },
    { type: "circle", label: "圆形", icon: "shapeEllipse", group: "基础" },
    { type: "diamond", label: "菱形", icon: "shapeDiamond", group: "基础" },
    { type: "triangle", label: "三角形", icon: "shapeTriangle", group: "基础" },
    { type: "right_triangle", label: "直角三角形", icon: "shapeTriangle", group: "基础" },
    { type: "hexagon", label: "六边形", icon: "shapeHexagon", group: "基础" },
    { type: "pentagon", label: "五边形", icon: "shapeHexagon", group: "基础" },
    { type: "star", label: "五角星", icon: "shapeStar", group: "基础" },
    { type: "cross", label: "十字", icon: "shapeRect", group: "基础" },
    { type: "octagon", label: "八边形", icon: "shapeHexagon", group: "基础" },
    { type: "parallelogram", label: "平行四边形", icon: "shapeRect", group: "基础" },
    { type: "trapezoid", label: "梯形", icon: "shapeRect", group: "基础" },
    { type: "cylinder", label: "圆柱", icon: "shapeRect", group: "基础" },
    { type: "cube", label: "立方体", icon: "shapeRect", group: "基础" },
    { type: "cloud", label: "云", icon: "shapeRect", group: "基础" },
    { type: "heart", label: "心形", icon: "shapeRect", group: "基础" },
    { type: "moon", label: "月亮", icon: "shapeRect", group: "基础" },
    { type: "sun", label: "太阳", icon: "shapeStar", group: "基础" },
    { type: "lightning", label: "闪电", icon: "shapeTriangle", group: "基础" },
    { type: "wave", label: "波浪", icon: "shapeRect", group: "基础" },
    { type: "shield", label: "盾牌", icon: "shapeRect", group: "基础" },
    { type: "speech_bubble", label: "对话气泡", icon: "shapeRound", group: "内容" },
    { type: "thought_bubble", label: "思考气泡", icon: "shapeRound", group: "内容" },
    { type: "document", label: "文档", icon: "shapeRect", group: "内容" },
    { type: "folder", label: "文件夹", icon: "shapeRect", group: "内容" },
    { type: "page", label: "页面", icon: "shapeRect", group: "内容" },
    { type: "note", label: "便签", icon: "shapeRect", group: "内容" },
    { type: "card", label: "卡片", icon: "shapeRect", group: "内容" },
    { type: "banner", label: "横幅", icon: "shapeRect", group: "内容" },
    { type: "ribbon", label: "丝带", icon: "shapeRect", group: "内容" },
    { type: "pin", label: "图钉", icon: "shapeRect", group: "内容" },
    { type: "flag", label: "旗帜", icon: "shapeRect", group: "内容" },
    { type: "target", label: "靶心", icon: "shapeEllipse", group: "内容" },
    { type: "gear", label: "齿轮", icon: "shapeStar", group: "内容" },
    { type: "arrow_right", label: "右箭头", icon: "shapeTriangle", group: "箭头" },
    { type: "arrow_left", label: "左箭头", icon: "shapeTriangle", group: "箭头" },
    { type: "arrow_up", label: "上箭头", icon: "shapeTriangle", group: "箭头" },
    { type: "arrow_down", label: "下箭头", icon: "shapeTriangle", group: "箭头" },
    { type: "double_arrow", label: "双向箭头", icon: "shapeTriangle", group: "箭头" },
    { type: "chevron", label: "折角箭头", icon: "shapeTriangle", group: "箭头" },
    { type: "plus", label: "加号", icon: "plus", group: "符号" },
    { type: "minus", label: "减号", icon: "minus", group: "符号" },
    { type: "times", label: "乘号", icon: "times", group: "符号" },
    { type: "check", label: "对勾", icon: "check", group: "符号" },
    { type: "question", label: "问号", icon: "question", group: "符号" },
    { type: "exclamation", label: "感叹号", icon: "exclamation", group: "符号" }
  ];
  const ARROWS = [
    { id: "none", label: "无箭头" },
    { id: "triangle_arrow", label: "三角形箭头" },
    { id: "empty_triangle_arrow", label: "空心三角形箭头" },
    { id: "line_arrow", label: "线性箭头" },
    { id: "circle_arrow", label: "圆形箭头" },
    { id: "empty_circle_arrow", label: "空心圆形箭头" },
    { id: "diamond_arrow", label: "菱形箭头" },
    { id: "empty_diamond_arrow", label: "空心菱形箭头" },
    { id: "single_arrow", label: "单箭头" },
    { id: "multi_arrow", label: "多箭头" },
    { id: "exact_single_arrow", label: "精确箭头" },
    { id: "zero_or_multi_arrow", label: "零或多箭头" },
    { id: "zero_or_single_arrow", label: "零或单箭头" },
    { id: "single_or_multi_arrow", label: "单或多箭头" },
  ];
  const FLOWS = [
    { id: "straight", label: "直线" },
    { id: "right_angled_polyline", label: "直角折线" },
    { id: "polyline", label: "折线" },
    { id: "curve", label: "曲线" },
  ];
  const brushes = [
    { type: "highlight", label: "高亮笔", icon: "highlight" },
    { type: "marker", label: "马克笔", icon: "marker" },
  ];
  let seq = 1;
  const uid = (prefix) => `${prefix}_${Date.now().toString(36)}_${(seq++).toString(36)}`;
  const clamp = (n, a, b) => Math.max(a, Math.min(b, n));
  const nowText = () => ({ text: "", font_weight: "regular", font_size: 14, horizontal_align: "center", vertical_align: "mid" });
  const baseStyle = (fill) => ({ fill_color: fill || "#ffffff", fill_opacity: 100, border_style: "solid", border_width: "narrow", border_color: "#2563eb", border_opacity: 100 });

  const SPECIAL_TYPES = ["table", "group", "table_uml", "table_er", "image", "svg", "life_line", "activation", "combined_fragment", "mind_map"];
  function defaultSize(type, shape) {
    if (type === "table") return [420, 180];
    if (type === "table_uml" || type === "table_er") return [340, 200];
    if (type === "group") return [320, 220];
    if (type === "image" || type === "svg") return [260, 180];
    if (type === "life_line") return [100, 360];
    if (type === "activation") return [24, 120];
    if (type === "combined_fragment") return [360, 240];
    if (type === "mind_map") return [360, 240];
    if (type === "section") return [360, 240];
    if (type === "sticky_note") return [180, 140];
    if (type === "text_shape") return [180, 44];
    if (type === "paint") return [1, 1];
    if (shape === "ellipse" || shape === "circle" || shape === "star" || shape === "sun") return [120, 120];
    if (shape === "pentagon" || shape === "octagon" || shape === "gear" || shape === "target") return [140, 140];
    if (shape === "arrow_right" || shape === "arrow_left" || shape === "arrow_up" || shape === "arrow_down" || shape === "double_arrow" || shape === "chevron") return [170, 90];
    if (shape === "plus" || shape === "minus" || shape === "times" || shape === "check" || shape === "question" || shape === "exclamation") return [110, 110];
    if (shape === "cylinder" || shape === "cube") return [150, 130];
    if (shape === "lightning") return [100, 150];
    if (shape === "banner" || shape === "ribbon") return [220, 110];
    if (shape === "diamond" || shape === "hexagon") return [160, 100];
    return [170, 88];
  }

  function createNode(type, opts) {
    const o = Object.assign({ x: 80, y: 80, text: "" }, opts || {});
    const shape = type === "composite_shape" ? o.shape || "rect" : undefined;
    const [w, h] = o.size || defaultSize(type, shape);
    const palette = ["#e8f1ff", "#e7f7ef", "#fff6dc", "#f3e8ff", "#ffe9e6"];
    const fill = o.fill || palette[Math.floor(Math.random() * palette.length)];
    const node = {
      id: o.id || uid(type === "composite_shape" ? shape : type),
      type,
      parent_id: null,
      x: o.x,
      y: o.y,
      width: o.width || w,
      height: o.height || h,
      angle: o.angle || 0,
      locked: !!o.locked,
      z_index: o.z_index == null ? maxZ() + 1 : o.z_index,
      text: Object.assign(nowText(), { text: o.text || "" }),
      style: Object.assign(baseStyle(fill), o.style || {}),
    };
    if (type === "composite_shape") node.composite_shape = { type: shape };
    if (type === "sticky_note") { node.sticky_note = { show_author_info: true }; node.style.fill_color = o.fill || "#fff3b0"; }
    if (type === "section") { node.section = { title: o.title || "分区" }; node.style.fill_color = o.fill || "#eef4ff"; node.style.border_color = "#8ab4f8"; }
    if (type === "group") { node.style.fill_color = o.fill || "#eef4ff"; node.style.fill_opacity = 10; node.style.border_color = "#2563eb"; node.style.border_style = "dashed"; node.text.text = o.text || "分组"; }
    if (type === "text_shape") { node.style.border_style = "none"; node.style.fill_color = "transparent"; }
    if (type === "paint") {
      node.paint = { type: o.paintType || "highlight", lines: o.lines || [], width: o.paintWidth || (o.paintType === "marker" ? 6 : 18), color: o.color || (o.paintType === "marker" ? "#2563eb" : "#fbbf24") };
      node.style = baseStyle("transparent"); node.style.border_style = "none";
      const pts = node.paint.lines;
      if (!o.linesRelative && pts.length) {
        const xs = pts.map((p) => Number(p.x) || 0), ys = pts.map((p) => Number(p.y) || 0);
        node.x = Math.min(...xs); node.y = Math.min(...ys);
        node.width = Math.max(2, Math.max(...xs) - node.x); node.height = Math.max(2, Math.max(...ys) - node.y);
        node.paint.lines = pts.map((q) => ({ x: (Number(q.x) || 0) - node.x, y: (Number(q.y) || 0) - node.y }));
      } else node.paint.lines = pts.map((q) => ({ x: Number(q.x) || 0, y: Number(q.y) || 0 }));
    }
    if (SPECIAL_TYPES.includes(type)) { node.style.fill_color = type === "activation" ? "#dbeafe" : "transparent"; node.style.border_color = "#64748b"; node.style.border_width = "narrow"; }
    if (type === "connector") {
      node.connector = {
        start: o.start || { position: { x: o.x, y: o.y } },
        end: o.end || { position: { x: o.x + 180, y: o.y + 80 } },
        shape: o.flow || "straight",
        arrow_style: o.arrow || "triangle_arrow",
        arrow_style_end: o.arrowEnd || undefined,
        turning_point: o.turning_point || [],
        segment_texts: [],
      };
      node.style.border_color = o.color || "#64748b";
      node.style.fill_color = "transparent";
    }
    if (BR.table && BR.table.isTable(node)) BR.table.init(node, type);
    if (BR.payload && (type === "image" || type === "svg")) BR.payload.init(node);
    if (BR.mindmap && type === "mind_map") BR.mindmap.initRoot(node);
    if (BR.sequence && (type === "life_line" || type === "activation")) BR.sequence.init(node);
    if (BR.sequence && type === "combined_fragment") BR.sequence.initFragment(node);
    return node;
  }

  function sampleBoard() {
    const nodes = [];
    const add = (n) => { n.z_index = nodes.length + 1; nodes.push(n); return n; };
    const a = add(createNode("composite_shape", { id: "shape_a", shape: "round_rect", x: 100, y: 160, width: 190, height: 92, text: "需求澄清", fill: "#e8f1ff" }));
    const b = add(createNode("composite_shape", { id: "shape_b", shape: "diamond", x: 390, y: 140, width: 180, height: 120, text: "方案评审", fill: "#fff6dc" }));
    const c = add(createNode("composite_shape", { id: "shape_c", shape: "ellipse", x: 660, y: 160, width: 150, height: 92, text: "交付", fill: "#e7f7ef" }));
    add(createNode("text_shape", { id: "text_title", x: 96, y: 72, width: 300, height: 42, text: "飞书画板 · 核心能力参照" }));
    add(createNode("sticky_note", { id: "note_1", x: 100, y: 340, width: 170, height: 120, text: "便签：先框选，再拖拽" }));
    add(createNode("section", { id: "section_1", x: 60, y: 40, width: 860, height: 470, title: "流程设计" }));
    add(createNode("connector", {
      id: "conn_1",
      start: { attached_object: { id: "shape_a", snap_to: "right" } },
      end: { attached_object: { id: "shape_b", snap_to: "left" } },
      arrow: "triangle_arrow", flow: "right_angled_polyline", color: "#64748b",
    }));
    add(createNode("connector", {
      id: "conn_2",
      start: { attached_object: { id: "shape_b", snap_to: "right" } },
      end: { attached_object: { id: "shape_c", snap_to: "left" } },
      arrow: "triangle_arrow", flow: "straight", color: "#64748b",
    }));
    add(createNode("paint", { id: "paint_1", paintType: "highlight", lines: [{ x: 90, y: 630 }, { x: 250, y: 630 }, { x: 405, y: 635 }], color: "#fde68a" }));
    add(createNode("composite_shape", { id: "shape_star", shape: "star", x: 650, y: 540, width: 110, height: 110, text: "重点", fill: "#ffe9e6" }));
    return { version: VERSION, whiteboard: { id: "wb_reference_001", title: "飞书画板参照", theme: 1 }, nodes };
  }

  function segPointIn(boardLike, rec) {
    const ref = rec && rec.seg_ref;
    if (!ref || !BR.render || !BR.route) return null;
    const host = boardLike.nodes.find((n) => n.id === ref.connector_id && n.type === "connector" && n.connector);
    if (!host) return null;
    const u = Number(ref.u);
    if (!Number.isFinite(u) || u < 0 || u > 1) return null;
    const g = BR.render.connectorGeometry(host, boardLike);
    if (!g.points || g.points.length < 2 || BR.route.polylineLength(g.points) < 0.5) return null;
    return BR.route.polylinePointAt(g.points, u);
  }
  function refTargets(n) {
    const out = [];
    if (n && n.type === "connector" && n.connector) ["start", "end"].forEach((k) => { const r = n.connector[k]; if (r && r.seg_ref && r.seg_ref.connector_id) out.push(r.seg_ref.connector_id); });
    return out;
  }
  function wouldCycleIn(b, childId, hostId) {
    if (!childId || !hostId) return false;
    const byId = new Map(b.nodes.map((n) => [n.id, n]));
    const stack = [hostId], seen = new Set();
    while (stack.length) {
      const id = stack.pop();
      if (id === childId) return true;
      if (seen.has(id)) continue;
      seen.add(id);
      const n = byId.get(id);
      if (n) refTargets(n).forEach((x) => stack.push(x));
    }
    return false;
  }
  function wouldCycle(childId, hostId) { return board ? wouldCycleIn(board, childId, hostId) : false; }
  function copyGuard(nodes) {
    const list = Array.isArray(nodes) ? nodes : [nodes].filter(Boolean);
    const reason = "不能复制：连线端点未完全固定在元素上（自由端/段绑定），已拒绝整批";
    const bad = list.some((n) => n && n.type === "connector" && (!n.connector || ["start", "end"].some((k) => { const rec = n.connector[k]; return !rec || !rec.attached_object || rec.seg_ref; })));
    return { ok: !bad, reason: bad ? reason : "" };
  }
  function normalizeSegmentTexts(connector) {
    const UQ = 1e-6, src = connector && Array.isArray(connector.segment_texts) ? connector.segment_texts : [];
    const out = [];
    src.forEach((e) => {
      if (!e || typeof e !== "object") return;
      let u = Number(e.u);
      if (!Number.isFinite(u)) return;
      u = Math.round(Math.max(0, Math.min(1 - UQ, u)) / UQ) * UQ;
      let text = String(e.text == null ? "" : e.text);
      text = text.split(/\r?\n/).slice(0, 10).join("\n").slice(0, 500).trim();
      if (!text) return;
      if (out.some((x) => Math.abs(x.u - u) < UQ)) return;
      out.push({ u, text });
    });
    out.sort((a, b) => a.u - b.u);
    connector.segment_texts = out.slice(0, 64);
    return connector.segment_texts;
  }
  function setSegmentText(id, u, text) {
    const n = get(id); if (!n || n.type !== "connector" || !n.connector) return false;
    if (n.locked) { if (BR.ui) BR.ui.toast("连线已锁定，先解锁再编辑"); return false; }
    const UQ = 1e-6, q = Math.round(Math.max(0, Math.min(1 - UQ, Number(u) || 0)) / UQ) * UQ;
    let value = String(text == null ? "" : text).replace(/\r/g, "");
    const lines = value.split("\n");
    if (lines.length > 10 || value.length > 500) { value = lines.slice(0, 10).join("\n").slice(0, 500); if (BR.ui) BR.ui.toast("分段文字已截断到 500 字符 / 10 行"); }
    value = value.trim();
    const list = (Array.isArray(n.connector.segment_texts) ? n.connector.segment_texts : []).map((e) => ({ u: Number(e.u), text: String(e.text || "") }));
    const i = list.findIndex((e) => Math.abs(e.u - q) < UQ);
    if (!value) { if (i >= 0) list.splice(i, 1); }
    else if (i >= 0) list[i] = { u: q, text: value };
    else { if (list.length >= 64) { if (BR.ui) BR.ui.toast("每条连线最多 64 条分段文字"); return false; } list.push({ u: q, text: value }); }
    const conn = Object.assign({}, n.connector, { segment_texts: list });
    normalizeSegmentTexts(conn);
    update(id, { connector: conn }); save(); if (BR.render) BR.render.draw();
    return true;
  }
  function normalizeSegRefs(b) {
    let count = 0;
    b.nodes.forEach((n) => {
      if (n.type !== "connector" || !n.connector) return;
      ["start", "end"].forEach((k) => {
        const rec = n.connector[k];
        if (!rec || !rec.seg_ref) return;
        const p = segPointIn(b, rec);
        if (!p) { delete rec.seg_ref; count++; }
        else rec.position = { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
      });
    });
    let changed = true;
    while (changed) {
      changed = false;
      b.nodes.forEach((n) => {
        if (n.type !== "connector" || !n.connector) return;
        ["start", "end"].forEach((k) => {
          const rec = n.connector[k];
          if (!rec || !rec.seg_ref) return;
          if (wouldCycleIn(b, n.id, rec.seg_ref.connector_id)) { delete rec.seg_ref; count++; changed = true; }
        });
      });
    }
    return count;
  }
  function normalize(board) {
    if (!board || typeof board !== "object" || !Array.isArray(board.nodes)) throw new Error("JSON 需包含 nodes 数组");
    const b = {
      version: VERSION,
      whiteboard: Object.assign({ id: "wb_imported", title: "导入的画板", theme: 1 }, board.whiteboard || {}),
      nodes: board.nodes.filter((n) => n && n.type).map((n) => {
        const type = String(n.type);
        const shape = n.composite_shape && n.composite_shape.type;
        const created = createNode(type, {
          id: n.id, x: Number(n.x) || 0, y: Number(n.y) || 0,
          width: Number(n.width) || undefined, height: Number(n.height) || undefined,
          angle: Number(n.angle) || 0, locked: !!n.locked, z_index: Number(n.z_index) || 0,
          text: n.text && typeof n.text === "object" ? n.text.text : n.text,
          shape, fill: n.style && n.style.fill_color, style: n.style,
          title: n.section && n.section.title, paintType: n.paint && n.paint.type,
          lines: n.paint && n.paint.lines, linesRelative: true, color: n.paint && n.paint.color,
          start: n.connector && n.connector.start, end: n.connector && n.connector.end,
          flow: n.connector && n.connector.shape, arrow: n.connector && n.connector.arrow_style,
          turning_point: n.connector && n.connector.turning_point,
        });
        if (n.parent_id) created.parent_id = n.parent_id;
        if (n.text && typeof n.text === "object") created.text = Object.assign(nowText(), n.text);
        if (n.style && typeof n.style === "object") created.style = Object.assign(created.style, n.style);
        if (n.connector) created.connector = Object.assign(created.connector, n.connector);
        if (n.table) created.table = JSON.parse(JSON.stringify(n.table));
        if (n.image && BR.payload) created.image = BR.payload.normalizeImage(n.image);
        if (n.svg && BR.payload) created.svg = BR.payload.normalizeSvg(n.svg);
        if (n.mind_map_root) created.mind_map_root = JSON.parse(JSON.stringify(n.mind_map_root));
        if (n.mind_map_node) created.mind_map_node = JSON.parse(JSON.stringify(n.mind_map_node));
        if (n.lifeline) created.lifeline = Object.assign({}, n.lifeline);
        if (n.sticky_note) created.sticky_note = Object.assign(created.sticky_note || {}, n.sticky_note);
        if (n.paint) created.paint = Object.assign(created.paint || {}, n.paint);
        return created;
      }),
    };
    b.nodes.forEach((n, i) => { if (!n.z_index) n.z_index = i + 1; });
    const out = migrateContainers(b);
    normalizeSegRefs(out);
    out.nodes.forEach((n) => {
      if (n.type === "connector" && n.connector) normalizeSegmentTexts(n.connector);
      if (BR.table && BR.table.isTable(n)) {
        const legacyText = String((n.text && n.text.text) || "");
        const looksLegacy = !n.table || (n.table.cells.length === 0 && n.table.title === BR.table.titles(n.type) && legacyText && legacyText !== n.table.title);
        if (looksLegacy) { delete n.table; BR.table.migrate(n); } else BR.table.normalize(n);
      }
    });
    if (BR.mindmap) BR.mindmap.normalizeBoard(out);
    if (BR.sequence) BR.sequence.normalizeBoard(out);
    out.nodes.filter((g) => g.type === "group").forEach((g) => { const ms = out.nodes.filter((n) => n.parent_id === g.id); if (ms.length) { const min = Math.min(...ms.map((n) => Number(n.z_index) || 0)); if ((Number(g.z_index) || 0) >= min) g.z_index = min - 1; } });
    return out;
  }
  function migrateContainers(b) {
    const regions = b.nodes.filter((n) => REGION_TYPES.includes(n.type));
    const area = (n) => n.width * n.height;
    const contains = (r, n) => { const cx = n.x + n.width / 2, cy = n.y + n.height / 2; return cx >= r.x && cx <= r.x + r.width && cy >= r.y && cy <= r.y + r.height; };
    const sorted = regions.slice().sort((x, y) => area(y) - area(x));
    for (const r of sorted) {
      if (r.type !== "group" || r.parent_id) continue;
      const parent = sorted.filter((p) => p !== r && contains(p, r) && !(p.width <= r.width && p.height <= r.height)).filter((p) => p.width * p.height > r.width * r.height).sort((x, y) => area(x) - area(y))[0];
      if (parent) { r.parent_id = parent.id; r.x -= parent.x; r.y -= parent.y; }
    }
    for (const n of b.nodes) {
      if (REGION_TYPES.includes(n.type) || n.type === "connector" || n.parent_id) continue;
      const parentNode = n.parent_id ? b.nodes.find((x) => x.id === n.parent_id) : null; if (parentNode && parentNode.type === "mind_map") continue;
      const cands = sorted.filter((r) => contains(r, n)).sort((x, y) => area(x) - area(y));
      const parent = cands[0];
      if (parent) { n.parent_id = parent.id; n.x -= parent.x; n.y -= parent.y; }
    }
    for (const n of b.nodes) {
      let p = n.parent_id, seen = new Set([n.id]);
      while (p && !seen.has(p)) { seen.add(p); const par = b.nodes.find((x) => x.id === p); p = par && par.parent_id; }
      if (p) { delete n.parent_id; }
    }
    return b;
  }

  let board = null;
  let listeners = [];
  function emit() { if (board) board.__routeOffsets = null; listeners.forEach((fn) => { try { fn(board); } catch (e) { console.error(e); } }); }
  function maxZ() { return board ? board.nodes.reduce((m, n) => Math.max(m, Number(n.z_index) || 0), 0) : 0; }
  function get(id) { return board && board.nodes.find((n) => n.id === id); }
  function worldOf(node) {
    let x = node.x, y = node.y, p = node.parent_id;
    const seen = new Set([node.id]);
    while (p && !seen.has(p)) {
      const s = get(p); if (!s) break;
      seen.add(p); x += s.x; y += s.y; p = s.parent_id;
    }
    return Object.assign({}, node, { x, y, parent_id: null });
  }
  function parentOffset(id) {
    const n = get(id); const p = n && n.parent_id ? get(n.parent_id) : null;
    return p ? { x: worldOf(p).x, y: worldOf(p).y } : { x: 0, y: 0 };
  }
  function sectionAt(x, y, excludeId) {
    if (!board) return null;
    return board.nodes.filter((n) => REGION_TYPES.includes(n.type) && n.id !== excludeId && x >= worldOf(n).x && x <= worldOf(n).x + n.width && y >= worldOf(n).y && y <= worldOf(n).y + n.height).sort((a, b) => a.width * a.height - b.width * b.height)[0] || null;
  }
  function overlapInfo(w, sw) {
    const x1 = Math.max(w.x, sw.x), y1 = Math.max(w.y, sw.y), x2 = Math.min(w.x + w.width, sw.x + sw.width), y2 = Math.min(w.y + w.height, sw.y + sw.height);
    const area = Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
    const cx = w.x + w.width / 2, cy = w.y + w.height / 2;
    return { area, center: cx >= sw.x && cx <= sw.x + sw.width && cy >= sw.y && cy <= sw.y + sw.height };
  }
  function settleContainer(id) {
    const n = get(id);
    if (!n || n.type === "connector") return null;
    if (n.parent_id) { const par = get(n.parent_id); if (par && par.type === "mind_map") return n; if (par && par.type === "life_line") { if (n.type === "activation") { const w0 = worldOf(n); if (Math.abs(Number(n.x) - (par.width - n.width) / 2) > 80 || n.y < 0 || n.y > par.height - 46 - 24) { delete n.parent_id; n.x = Math.round(w0.x); n.y = Math.round(w0.y); if (BR.ui) BR.ui.toast("激活块已脱离生命线"); } else { n.x = Math.round((par.width - n.width) / 2); n.y = Math.max(0, Math.min(par.height - 46 - 24, Number(n.y) || 0)); } return n; } delete n.parent_id; n.x = Math.round(w0.x); n.y = Math.round(w0.y); return n; } }
    const w = worldOf(n), area = Math.max(1, w.width * w.height);
    const cands = [];
    board.nodes.forEach((s, idx) => {
      if (!REGION_TYPES.includes(s.type) || s.id === n.id) return;
      if (s.type === "life_line" && n.type !== "activation") return;
      let p = s.parent_id, seen = new Set([s.id]);
      while (p && !seen.has(p)) { if (p === n.id) return; seen.add(p); const ps = get(p); p = ps && ps.parent_id; }
      const sw = worldOf(s), hit = overlapInfo(w, sw);
      const ratio = hit.area / area;
      if (REGION_TYPES.includes(n.type) && ratio < 0.995) return;
      if (s.type === "group" && !(hit.center || ratio >= DETACH_RATIO)) return;
      if (hit.area <= 0) return;
      cands.push({ sec: s, sw, ratio, z: Number(s.z_index) || 0, idx, rank: s.type === "group" ? 1 : 0 });
    });
    if (!cands.length) {
      if (n.parent_id) { delete n.parent_id; n.x = Math.round(w.x); n.y = Math.round(w.y); }
      return n;
    }
    const max = Math.max(...cands.map((c) => c.ratio));
    const full = cands.filter((c) => c.ratio >= 0.995);
    const top = full.length ? full : cands.filter((c) => max - c.ratio < 0.05);
    const chosen = top.sort((a, b) => b.rank - a.rank || b.z - a.z || b.idx - a.idx)[0];
    if (chosen.sec.type === "life_line" && n.type === "activation") { n.parent_id = chosen.sec.id; n.width = 24; n.x = Math.round((chosen.sec.width - 24) / 2); n.y = Math.max(0, Math.min(chosen.sec.height - 46 - 24, Math.round(w.y - chosen.sw.y - 46))); return n; }
    if (depthOf(chosen.sec.id) + 1 > MAX_DEPTH) {
      if (n.parent_id) { delete n.parent_id; n.x = Math.round(w.x); n.y = Math.round(w.y); }
      return n;
    }
    n.parent_id = chosen.sec.id;
    n.x = Math.round(w.x - chosen.sw.x); n.y = Math.round(w.y - chosen.sw.y);
    return n;
  }
  function depthOf(id) {
    let d = 0, p = get(id) && get(id).parent_id, seen = new Set();
    while (p && !seen.has(p)) { seen.add(p); d += 1; const s = get(p); p = s && s.parent_id; }
    return d;
  }
  function settleAll() {
    if (!board) return;
    const all = settings.ownershipMode === "later";
    board.nodes.slice().forEach((n) => { if (n.type !== "connector" && (all || !n.parent_id)) settleContainer(n.id); });
  }
  function isLockedByAncestor(id) {
    let p = get(id) && get(id).parent_id, seen = new Set([id]);
    while (p && !seen.has(p)) { seen.add(p); const n = get(p); if (n && n.locked) return true; p = n && n.parent_id; }
    return false;
  }
  function membersOf(id) { return board ? board.nodes.filter((n) => n.parent_id === id) : []; }
  function descendantsOf(id) { const out = [], stack = [id], seen = new Set(); while (stack.length) { const cur = stack.pop(); membersOf(cur).forEach((n) => { if (seen.has(n.id)) return; seen.add(n.id); out.push(n); stack.push(n.id); }); } return out; }
  function collectSubtree(ids) {
    if (!board) return [];
    const set = new Set(ids), roots = ids.filter((id) => { let p = get(id) && get(id).parent_id, seen = new Set([id]); while (p && !seen.has(p)) { if (set.has(p)) return false; seen.add(p); const n = get(p); p = n && n.parent_id; } return true; });
    const out = [], seen = new Set();
    roots.forEach((id) => { const n = get(id); if (!n) return; const addOne = (x) => { if (seen.has(x.id)) return; seen.add(x.id); out.push(x); membersOf(x.id).forEach(addOne); }; addOne(n); });
    return out;
  }
  function groupSelection(ids) {
    if (!board) return null;
    if (BR.history && BR.history.pushNow) BR.history.pushNow();
    const all = (ids || []).map(get).filter(Boolean);
    const ignored = all.filter((n) => n.type === "connector" || n.type === "paint" || n.type === "activation");
    let list = all.filter((n) => n.type !== "connector" && n.type !== "paint" && n.type !== "activation");
    const picked = new Set(list.map((n) => n.id));
    list = list.filter((n) => { let p = n.parent_id, seen = new Set([n.id]); while (p && !seen.has(p)) { if (picked.has(p)) return false; seen.add(p); const par = get(p); p = par && par.parent_id; } return true; });
    if (list.length < 2) { if (BR.ui) BR.ui.toast(ignored.length ? "连线/画笔不参与成组" : "至少选择 2 个元素"); return null; }
    if (ignored.length && BR.ui) BR.ui.toast("连线/画笔不参与成组");
    const worlds = list.map(worldOf), minX = Math.min(...worlds.map((w) => w.x)), minY = Math.min(...worlds.map((w) => w.y));
    const maxX = Math.max(...worlds.map((w) => w.x + w.width)), maxY = Math.max(...worlds.map((w) => w.y + w.height));
    if (Math.max(depthOf(list[0].id), ...list.map((n) => depthOf(n.id))) + 1 > MAX_DEPTH) { if (BR.ui) BR.ui.toast("嵌套层级超过 5 层，不能成组"); return null; }
    const g = createNode("group", { x: Math.round(minX), y: Math.round(minY), width: Math.max(GROUP_MIN_SIZE, Math.round(maxX - minX)), height: Math.max(GROUP_MIN_SIZE, Math.round(maxY - minY)), text: "分组" });
    g.z_index = Math.min(...list.map((n) => Number(n.z_index) || 0)) - 1;
    add(g);
    settleContainer(g.id);
    const gw = worldOf(g);
    list.forEach((n) => { const w = worldOf(n); n.parent_id = g.id; n.x = Math.round(w.x - gw.x); n.y = Math.round(w.y - gw.y); });
    save();
    return g;
  }
  function ungroup(id) {
    const g = get(id); if (!g || g.type !== "group") return false;
    if (BR.history && BR.history.pushNow) BR.history.pushNow();
    const parent = g.parent_id ? get(g.parent_id) : null;
    const po = parent ? worldOf(parent) : { x: 0, y: 0 };
    membersOf(id).forEach((n) => { const w = worldOf(n); n.parent_id = parent ? parent.id : null; n.x = Math.round(w.x - po.x); n.y = Math.round(w.y - po.y); });
    board.nodes = board.nodes.filter((n) => n.id !== id);
    save();
    return true;
  }
  function shiftZ(ids, action) {
    if (!board) return;
    const roots = collectSubtree(ids);
    const all = board.nodes.map((n) => Number(n.z_index) || 0);
    const sel = roots.map((n) => Number(n.z_index) || 0);
    const base = action === "front" ? Math.max(...all) + 1 : Math.min(...all) - 1;
    const delta = action === "front" ? base - Math.min(...sel) : base - Math.max(...sel);
    roots.forEach((n) => { n.z_index = (Number(n.z_index) || 0) + delta; });
    save();
  }
  function scaleGroupMembers(id, oldW, oldH, newW, newH) {
    const g = get(id); if (!g || g.type !== "group" || !oldW || !oldH) return;
    const sx = newW / oldW, sy = newH / oldH;
    membersOf(id).forEach((n) => { n.x = Math.round(n.x * sx); n.y = Math.round(n.y * sy); if (n.type === "group") scaleGroupMembers(n.id, oldW, oldH, newW, newH); });
  }
  function attachRule(type) { return type === "life_line" ? { axis: "y", x: "center-of-lifeline", y: "relative-to-head" } : null; }
  function setOwnershipMode(mode) {
    if (mode !== "first" && mode !== "later") return settings.ownershipMode;
    settings.ownershipMode = mode;
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch (e) { /* ignore */ }
    settleAll();
    if (board) save();
    return settings.ownershipMode;
  }
  function add(node) { board.nodes.push(node); const noAuto = node.__noAuto; delete node.__noAuto; if (!noAuto && BR.mindmap && node.type === "mind_map" && node.mind_map_root && !node.parent_id) { try { BR.mindmap.afterAddRoot(node); } catch (e) { /* ignore */ } } emit(); return node; }
  function update(id, patch) {
    const n = get(id); if (!n) return null;
    Object.assign(n, patch);
    if (patch.text && typeof patch.text === "string") n.text = Object.assign({}, n.text, { text: patch.text });
    emit(); return n;
  }
  function remove(id) {
    if (!board) return;
    const doomedNode = get(id); if (doomedNode && BR.payload && BR.payload.clearNode) BR.payload.clearNode(doomedNode);
    const doomed = new Set([id]);
    let grew = true;
    while (grew) {
      grew = false;
      board.nodes.forEach((n) => { if (n.parent_id && doomed.has(n.parent_id) && !doomed.has(n.id)) { doomed.add(n.id); grew = true; } });
    }
    board.nodes.filter((n) => n.type === "connector").forEach((c) => {
      const ends = c.connector ? ["start", "end"] : [];
      if (ends.some((k) => c.connector[k] && c.connector[k].attached_object && doomed.has(c.connector[k].attached_object.id))) doomed.add(c.id);
    });
    let degraded = 0;
    board.nodes.filter((n) => n.type === "connector" && !doomed.has(n.id)).forEach((c) => {
      ["start", "end"].forEach((k) => {
        const rec = c.connector && c.connector[k];
        if (rec && rec.seg_ref && doomed.has(rec.seg_ref.connector_id)) {
          const p = segPointIn(board, rec);
          rec.position = p ? { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 } : (rec.position || { x: 0, y: 0 });
          delete rec.seg_ref; degraded++;
        }
      });
    });
    board.nodes = board.nodes.filter((n) => !doomed.has(n.id));
    emit();
    if (degraded && BR.ui) BR.ui.toast(`宿主连线删除，${degraded} 条段锚定已降级为自由端点`);
  }
  function load(b) { board = normalize(b); if (BR.sequence) BR.sequence.normalizeBoard(board); if (BR.mindmap && board) board.nodes.filter((n) => n.type === "mind_map" && BR.mindmap.isRoot(n, board)).forEach((r) => { try { BR.mindmap.layout(r.id); } catch (e) { /* ignore */ } }); save(); emit(); return board; }
  function save() { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(board)); } catch (e) { console.warn("localStorage 写入失败", e); } }
  function importJSON(text) { return load(JSON.parse(text)); }
  function degradeBrokenSegRefs() {
    if (!board) return 0;
    const count = normalizeSegRefs(board);
    if (count && BR.ui) BR.ui.toast(`${count} 条段锚定引用已失效，已降级为自由端点`);
    return count;
  }
  function exportJSON() {
    const copy = JSON.parse(JSON.stringify(board));
    let degraded = 0;
    copy.nodes.forEach((n) => {
      if (n.type !== "connector" || !n.connector) return;
      ["start", "end"].forEach((k) => {
        const rec = n.connector[k];
        if (!rec || !rec.seg_ref) return;
        const p = segPointIn(board, rec);
        if (p) rec.position = { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10 };
        delete rec.seg_ref; degraded++;
      });
    });
    if (degraded && BR.ui) BR.ui.toast(`导出已把 ${degraded} 条段锚定降级为自由端点`);
    return JSON.stringify(copy, null, 2);
  }
  function createDefault() { board = normalize(sampleBoard()); save(); return board; }
  function boot() {
    let raw = null;
    try { raw = localStorage.getItem(STORAGE_KEY); } catch (e) { raw = null; }
    if (raw) { try { board = normalize(JSON.parse(raw)); } catch (e) { board = normalize(sampleBoard()); } }
    else board = normalize(sampleBoard());
    return board;
  }
  function subscribe(fn) { listeners.push(fn); return () => { listeners = listeners.filter((x) => x !== fn); }; }
  function stats() {
    const by = {}; board.nodes.forEach((n) => { const k = n.type === "composite_shape" ? `composite_shape:${n.composite_shape.type}` : n.type; by[k] = (by[k] || 0) + 1; });
    return { total: board.nodes.length, by };
  }

  BR.data = {
    VERSION, STORAGE_KEY, SHAPES, ARROWS, SPECIAL_TYPES, FLOWS, brushes,
    get board() { return board; },
    createNode, sampleBoard, normalize, boot, createDefault, uid, clamp,
    REGION_TYPES, DETACH_RATIO, MAX_DEPTH, GROUP_MIN_SIZE, isLockedByAncestor, membersOf, descendantsOf, collectSubtree, groupSelection, ungroup, shiftZ, scaleGroupMembers, attachRule, maxZ, get, add, update, remove, load, save, importJSON, exportJSON, degradeBrokenSegRefs, wouldCycle, copyGuard, normalizeSegmentTexts, setSegmentText, subscribe, stats, worldOf, parentOffset, sectionAt, settleContainer, settleAll, depthOf, setOwnershipMode, settings,
    get whiteboard() { return board && board.whiteboard; },
  };
})();
