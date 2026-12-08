/**
 * CDV viewer 分片（由 html.ts 的 SCRIPT 模板以 ${SCRIPT_CDV} 注入同一 IIFE 作用域）。
 *
 * B2 职责（全部运行时完成，不改静态 SVG → 黄金图零 diff）：
 *   1. alignment 计算（与 validate/alignment.ts 同源规则）
 *   2. alignment 徽章（节点/边，SVG 内追加）
 *   3. Inspector 双区：Design Intent / Implementation Projection
 *   4. 层级切换（view.x-layer，顶部选择器）
 *   5. relation.props.duration → 线型；props.closeReason → 当前视图隐藏 / 历史视图显示
 *
 * 约束：本文件是模板字符串，禁反引号与 ${}；只使用同 IIFE 内已有符号。
 */
export const SCRIPT_CDV = `
  // —— CDV：alignment 计算 ——
  var CDV_DRIFT_TYPES = { conflict: 1, defect: 1, decision: 1 };
  var CDV_BADGE_TEXT = { aligned: "\\u2713", drifted: "\\u25B2", planned: "\\u25CB", not_connected: "\\u25CC", unknown: "?" };
  var CDV_BADGE_COLOR = { aligned: "#2e7d32", drifted: "#c62828", planned: "#f9a825", not_connected: "#757575", unknown: "#b26a00" };
  var cdvCache = {};
  function cdvDoc(key){
    for (var i = 0; i < DATA.docs.length; i++) if (DATA.docs[i].key === key) return DATA.docs[i];
    return null;
  }
  function cdvFields(doc, kind, id){
    var bucket = kind === "relation" ? (doc.cdv && doc.cdv.relations) : (doc.cdv && doc.cdv.elements);
    return (bucket && bucket[id]) || {};
  }
  function cdvDriftIds(doc, kind, id){
    var out = [];
    var list = doc.annotations || [];
    for (var i = 0; i < list.length; i++){
      var a = list[i];
      if (a.status !== "open" || !CDV_DRIFT_TYPES[a.type]) continue;
      if (a.target && a.target.kind === kind && a.target.id === id) out.push(a.id);
    }
    return out;
  }
  function cdvImplRefs(node, fields){
    var out = [];
    var ev = node && node.evidence ? node.evidence : [];
    for (var i = 0; i < ev.length; i++) out.push({ kind: "evidence", ref: ev[i].path });
    var links = fields.links || [];
    for (var j = 0; j < links.length; j++) if (links[j].kind === "code") out.push({ kind: "code", ref: links[j].ref });
    return out;
  }
  function cdvClassify(status, implRefs, driftIds, contact){
    if (driftIds.length) return "drifted";
    if (status === "planned") return "planned";
    if (status === "not_connected") return "not_connected";
    if (status === "unknown") return "unknown";
    if (!implRefs.length) return contact ? "planned" : "unknown";
    return "aligned";
  }
  function cdvCompute(doc){
    var items = {}, counts = { aligned: 0, drifted: 0, planned: 0, not_connected: 0, unknown: 0 };
    var els = doc.elements || [], rels = doc.relations || [];
    for (var i = 0; i < els.length; i++){
      var e = els[i];
      var f = cdvFields(doc, "element", e.id);
      var st = e.implStatus || "implemented";
      var refs = cdvImplRefs(e, f);
      var drift = cdvDriftIds(doc, "element", e.id);
      var state = cdvClassify(st, refs, drift);
      items[e.id] = { alignment: state, status: st, refs: refs, drift: drift, kind: "element" };
      counts[state] += 1;
    }
    for (var j = 0; j < rels.length; j++){
      var r = rels[j];
      var g = cdvFields(doc, "relation", r.id);
      var st2 = r.implStatus || "implemented"; // projectDoc 已按弱端继承计算
      var refs2 = cdvImplRefs(r, g);
      var drift2 = cdvDriftIds(doc, "relation", r.id);
      var state2 = cdvClassify(st2, refs2, drift2, g.representation === "contact");
      items[r.id] = { alignment: state2, status: st2, refs: refs2, drift: drift2, kind: "relation" };
      counts[state2] += 1;
    }
    return { items: items, counts: counts };
  }
  function cdvAlignOf(docKey, id){
    var doc = cdvDoc(docKey);
    if (!doc) return null;
    var al = cdvCache[docKey] || (cdvCache[docKey] = cdvCompute(doc));
    return al.items[id] || null;
  }
  // —— CDV：alignment 徽章（追加到 SVG 内，静态 SVG 不变） ——
  function cdvBadgePos(el, isEdge){
    if (isEdge){
      var path = el.querySelector("path");
      if (!path || !path.getTotalLength) return null;
      var len = path.getTotalLength();
      if (!len) return null;
      var pt = path.getPointAtLength(len / 2);
      return { x: pt.x, y: pt.y };
    }
    var rect = el.querySelector("rect");
    if (!rect) return null;
    var x = parseFloat(rect.getAttribute("x")) || 0;
    var y = parseFloat(rect.getAttribute("y")) || 0;
    var w = parseFloat(rect.getAttribute("width")) || 0;
    return { x: x + w - 5, y: y + 5 };
  }
  function cdvRefreshBadges(svg, docKey){
    if (!svg) return;
    var old = svg.querySelectorAll(".cvn-cdv-badge");
    for (var i = 0; i < old.length; i++) old[i].parentNode.removeChild(old[i]);
    var shapes = svg.querySelectorAll(".node[data-id], .edge[data-id]");
    for (var k = 0; k < shapes.length; k++){
      (function(el){
        var isEdge = el.classList.contains("edge");
        var id = el.getAttribute("data-id");
        var al = cdvAlignOf(docKey, id);
        if (!al) return;
        var pos = cdvBadgePos(el, isEdge);
        if (!pos) return;
        var g = document.createElementNS(SVGNS, "g");
        g.setAttribute("class", "cvn-cdv-badge cvn-cdv-" + al.alignment);
        g.setAttribute("data-align", al.alignment);
        g.setAttribute("transform", "translate(" + pos.x + "," + pos.y + ")");
        var c = document.createElementNS(SVGNS, "circle");
        c.setAttribute("r", "5.5");
        c.setAttribute("fill", CDV_BADGE_COLOR[al.alignment] || "#757575");
        c.setAttribute("stroke", "#fff");
        c.setAttribute("stroke-width", "1");
        var t = document.createElementNS(SVGNS, "text");
        t.setAttribute("x", "0");
        t.setAttribute("y", "3.4");
        t.setAttribute("text-anchor", "middle");
        t.setAttribute("font-size", "8");
        t.setAttribute("fill", "#fff");
        t.textContent = CDV_BADGE_TEXT[al.alignment] || "?";
        g.appendChild(c);
        g.appendChild(t);
        el.appendChild(g);
      })(shapes[k]);
    }
  }
  // —— CDV：duration 线型 + closeReason 隐藏/历史显示 ——
  function cdvRefreshEdgeStyles(svg, doc){
    if (!svg || !doc) return;
    var edges = svg.querySelectorAll(".edge[data-id]");
    var includeClosed = !!(doc.cdv && doc.cdv.includeClosed);
    for (var i = 0; i < edges.length; i++){
      (function(el){
        var id = el.getAttribute("data-id");
        var fields = cdvFields(doc, "relation", id);
        var props = fields.props || {};
        var path = el.querySelector("path");
        var duration = props.duration;
        var dash = duration === "ephemeral" ? "7 4" : duration === "until-closed" ? "2 3" : "";
        el.classList.remove("cvn-dur-ephemeral", "cvn-dur-until-closed", "cvn-closed");
        if (duration === "ephemeral") el.classList.add("cvn-dur-ephemeral");
        if (duration === "until-closed") el.classList.add("cvn-dur-until-closed");
        if (path) path.style.strokeDasharray = dash;
        var closeReason = props.closeReason;
        var closed = typeof closeReason === "string" && closeReason.length > 0;
        if (closed && !includeClosed){
          el.style.display = "none";
        } else {
          el.style.display = "";
          if (closed) el.classList.add("cvn-closed");
        }
        el.setAttribute("data-closed", closed ? "1" : "0");
      })(edges[i]);
    }
  }

  // —— CDV：Inspector 双区 ——
  function cdvH(text){
    return String(text == null ? "" : text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function cdvList(items){
    if (!items.length) return '<p class="hint">（无）</p>';
    var out = '<ul class="cdv-list">';
    for (var i = 0; i < items.length; i++) out += "<li>" + cdvH(items[i]) + "</li>";
    return out + "</ul>";
  }
  function cdvDecorWindow(w){
    if (!w || !w.el) return;
    var doc = currentDoc();
    if (!doc) return;
    var body = w.el.querySelector(".insp-body");
    if (!body) return;
    var isEdge = w.kind === "relation";
    var id = w.targetId;
    var node = null;
    var list = isEdge ? (doc.relations || []) : (doc.elements || []);
    for (var j = 0; j < list.length; j++) if (list[j].id === id) node = list[j];
    if (!node) return;
    var fields = cdvFields(doc, isEdge ? "relation" : "element", id);
    var al = cdvAlignOf(doc.key, id) || { alignment: "unknown", status: "implemented", refs: [] };
    var humanAnns = [];
    for (var k = 0; k < (doc.annotations || []).length; k++){
      var a = doc.annotations[k];
      if (a.target && a.target.kind === (isEdge ? "relation" : "element") && a.target.id === id && String(a.author).indexOf("human:") === 0){
        humanAnns.push("[" + a.type + "/" + a.status + "] " + a.title);
      }
    }
    var intentLinks = [];
    var links = fields.links || [];
    for (var l = 0; l < links.length; l++) if (links[l].kind === "doc") intentLinks.push(links[l].ref);
    var props = fields.props || {};
    var propLines = [];
    for (var pk in props) if (Object.prototype.hasOwnProperty.call(props, pk)) propLines.push(pk + ": " + props[pk]);
    var constraints = [];
    for (var ci = 0; ci < (fields.constraints || []).length; ci++){
      var c0 = fields.constraints[ci];
      constraints.push(typeof c0 === "string" ? c0 : (c0.text || JSON.stringify(c0)));
    }
    var implRefs = [];
    for (var ri = 0; ri < al.refs.length; ri++) implRefs.push(al.refs[ri].kind + ": " + al.refs[ri].ref);
    var dur = props.duration || "";
    var closeReason = props.closeReason || "";
    var html =
      '<div class="cdv-sec cdv-intent"><div class="cdv-sec-title">\u8bbe\u8ba1\u610f\u56fe Design Intent</div>' +
      '<div class="cdv-row"><b>\u804c\u8d23</b><span>' + cdvH(node.summary) + "</span></div>" +
      (propLines.length ? '<div class="cdv-row"><b>\u5c5e\u6027</b><span>' + cdvH(propLines.join(" | ")) + "</span></div>" : "") +
      (constraints.length ? '<div class="cdv-row"><b>\u7ea6\u675f</b>' + cdvList(constraints) + "</div>" : "") +
      (intentLinks.length ? '<div class="cdv-row"><b>\u8bbe\u8ba1\u94fe\u63a5</b>' + cdvList(intentLinks) + "</div>" : "") +
      (humanAnns.length ? '<div class="cdv-row"><b>\u4eba\u5de5\u6279\u6ce8</b>' + cdvList(humanAnns) + "</div>" : "") +
      "</div>" +
      '<div class="cdv-sec cdv-impl"><div class="cdv-sec-title">\u5b9e\u73b0\u6295\u5f71 Implementation Projection</div>' +
      '<div class="cdv-row"><b>impl_status</b><span>' + cdvH(al.status) + "</span></div>" +
      '<div class="cdv-row"><b>alignment</b><span class="cdv-align cdv-' + al.alignment + '">' + cdvH(al.alignment) + "</span></div>" +
      (implRefs.length ? '<div class="cdv-row"><b>\u5b9e\u73b0\u8bc1\u636e</b>' + cdvList(implRefs) + "</div>" : '<div class="cdv-row"><b>\u5b9e\u73b0\u8bc1\u636e</b><p class="hint">\uff08\u7f3a\u5c11\uff09</p></div>') +
      (dur ? '<div class="cdv-row"><b>duration</b><span>' + cdvH(dur) + "</span></div>" : "") +
      (closeReason ? '<div class="cdv-row"><b>\u5173\u95ed\u539f\u56e0</b><span>' + cdvH(closeReason) + "</span></div>" : "") +
      "</div>";
    var box = document.createElement("div");
    box.className = "cdv-extra";
    box.innerHTML = html;
    body.appendChild(box);
  }

  // —— CDV：层级切换 ——
  function cdvLayers(){
    var layers = [], seen = {};
    for (var i = 0; i < DATA.docs.length; i++){
      var ly = DATA.docs[i].cdv && DATA.docs[i].cdv.layer;
      if (ly && !seen[ly]) { seen[ly] = 1; layers.push(ly); }
    }
    layers.sort();
    return layers;
  }
  function ensureCdvLayerBar(){
    var host = document.querySelector(".top-actions") || document.querySelector("header");
    if (!host) return;
    var bar = document.getElementById("cdv-layers");
    if (!bar){
      bar = document.createElement("div");
      bar.id = "cdv-layers";
      bar.className = "cdv-layers";
      host.appendChild(bar);
    }
    var layers = cdvLayers();
    var sig = layers.join("|");
    if (bar.getAttribute("data-sig") === sig) return;
    bar.setAttribute("data-sig", sig);
    var html = "";
    for (var i = 0; i < layers.length; i++){
      html += '<button class="cdv-layer-btn" data-layer="' + cdvH(layers[i]) + '">' + cdvH(layers[i]) + "</button>";
    }
    bar.innerHTML = html;
  }
  function cdvSwitchLayer(layer){
    for (var i = 0; i < DATA.docs.length; i++){
      var d = DATA.docs[i];
      if (d.cdv && d.cdv.layer === layer){ switchDoc(d.key); return true; }
    }
    return false;
  }
  document.addEventListener("click", function(ev){
    var t = ev.target;
    if (!t || !t.closest) return;
    var btn = t.closest(".cdv-layer-btn");
    if (btn) cdvSwitchLayer(btn.getAttribute("data-layer"));
  }, true);

  // —— CDV：接线（包装 renderWin / switchDoc） ——
  function cdvRefresh(docKey){
    var doc = cdvDoc(docKey);
    if (!doc) return;
    var svg = null;
    var sections = document.querySelectorAll("section.doc");
    for (var i = 0; i < sections.length; i++) if (!sections[i].hidden) svg = sections[i].querySelector("svg");
    if (svg){
      cdvRefreshBadges(svg, docKey);
      cdvRefreshEdgeStyles(svg, doc);
    }
    ensureCdvLayerBar();
  }
  var cdvOrigRenderWin = renderWin;
  renderWin = function(w){
    cdvOrigRenderWin(w);
    try { cdvDecorWindow(w); } catch (e) {}
  };
  var cdvOrigSwitchDoc = switchDoc;
  switchDoc = function(key){
    cdvOrigSwitchDoc(key);
    setTimeout(function(){ cdvRefresh(key); }, 0);
  };
`;
