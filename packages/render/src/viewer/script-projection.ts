/**
 * namespace projection 段消费（task-43）：由 html.ts 以 ${SCRIPT_PROJECTION} 注入同一 IIFE。
 *
 * 规则：`DATA.docs[*].projection[kind]` 存在时，重排 CDV 双区：
 *   - intent 字段 → "设计意图 Design Intent"
 *   - impl 字段 → "实现投影 Implementation Projection"
 *   - level[kind] 作为实现区标题的 L0–L4 提示
 * 未声明该 kind / 未传 projections → 保留 script-cdv.ts 的现状分区（回退）。
 */
export const SCRIPT_PROJECTION = `
  // ===== projection 双区消费（无声明时零变化） =====
  function projCat(spec, field){
    if (!spec) return null;
    if (spec.intent && spec.intent.indexOf(field) >= 0) return "intent";
    if (spec.impl && spec.impl.indexOf(field) >= 0) return "impl";
    return null;
  }
  function projSide(spec, field, legacy){
    return projCat(spec, field) || legacy;
  }
  function projSpec(doc, nodeKind){
    if (!doc || !doc.projection) return null;
    return doc.projection[nodeKind] || null;
  }
  function projRow(label, value){
    return '<div class="cdv-row"><b>' + cdvH(label) + '</b><span>' + value + '</span></div>';
  }
  function projRows(doc, kind, node, fields, al, spec){
    var props = fields.props || {};
    var links = fields.links || [];
    var propPaths = [];
    for (var pk in props) if (Object.prototype.hasOwnProperty.call(props, pk)) propPaths.push(pk);
    propPaths.sort();
    var intent = "";
    var impl = "";
    var summarySide = projSide(spec, "summary", "intent");
    if (summarySide === "intent") intent += projRow("职责", cdvH(node.summary));
    else impl += projRow("职责", cdvH(node.summary));
    if (node.tech){
      if (projSide(spec, "tech", "intent") === "intent") intent += projRow("技术", cdvH(node.tech));
      else impl += projRow("技术", cdvH(node.tech));
    }
    for (var pi = 0; pi < propPaths.length; pi++){
      var p = propPaths[pi];
      var line = cdvH(p) + ": " + cdvH(props[p]);
      if (projSide(spec, "props." + p, "intent") === "intent") intent += projRow("属性", line);
      else impl += projRow("属性", line);
    }
    if (links.length){
      var linkItems = [];
      for (var li = 0; li < links.length; li++) linkItems.push(links[li].kind + ": " + links[li].ref);
      var linkHtml = cdvList(linkItems);
      if (projSide(spec, "links", "intent") === "intent") intent += projRow("链接", linkHtml);
      else impl += projRow("链接", linkHtml);
    }
    var constraints = fields.constraints || [];
    if (constraints.length){
      var cs = [];
      for (var ci = 0; ci < constraints.length; ci++) cs.push(typeof constraints[ci] === "string" ? constraints[ci] : JSON.stringify(constraints[ci]));
      intent += projRow("约束", cdvList(cs));
    }
    var humanAnns = [];
    for (var ai = 0; ai < (doc.annotations || []).length; ai++){
      var a = doc.annotations[ai];
      if (a.target && a.target.kind === kind && a.target.id === node.id && String(a.author).indexOf("human:") === 0){
        humanAnns.push("[" + a.type + "/" + a.status + "] " + a.title);
      }
    }
    if (humanAnns.length) intent += projRow("人工批注", cdvList(humanAnns));
    var statusSide = projSide(spec, "impl_status", "impl");
    if (statusSide === "intent") intent += projRow("impl_status", cdvH(al.status));
    else impl += projRow("impl_status", cdvH(al.status));
    var evidenceSide = projSide(spec, "evidence", "impl");
    var implRefs = [];
    for (var ri = 0; ri < (al.refs || []).length; ri++) implRefs.push(al.refs[ri].kind + ": " + al.refs[ri].ref);
    var evHtml = implRefs.length ? cdvList(implRefs) : '<p class="hint">（缺少）</p>';
    if (evidenceSide === "intent") intent += projRow("实现证据", evHtml);
    else impl += projRow("实现证据", evHtml);
    impl += projRow("alignment", '<span class="cdv-align cdv-' + al.alignment + '">' + cdvH(al.alignment) + "</span>");
    var props2 = fields.props || {};
    if (kind === "relation"){
      if (props2.duration) impl += projRow("duration", cdvH(props2.duration));
      if (props2.closeReason) impl += projRow("关闭原因", cdvH(props2.closeReason));
    }
    return { intent: intent, impl: impl };
  }
  function projRender(doc, w, node){
    var fields = cdvFields(doc, w.kind, w.targetId);
    var al = (typeof cdvAlignOf === "function" ? cdvAlignOf(doc.key, w.targetId) : null) || { alignment: "unknown", status: "implemented", refs: [] };
    var spec = projSpec(doc, node.kind);
    if (!spec) return;
    var parts = projRows(doc, w.kind, node, fields, al, spec);
    var level = spec.level ? (spec.level[node.kind] || spec.level[w.kind] || spec.level["*"] || "") : "";
    var old = w.el.querySelector(".cdv-extra");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var box = document.createElement("div");
    box.className = "cdv-extra";
    box.innerHTML =
      '<div class="cdv-sec cdv-intent"><div class="cdv-sec-title">设计意图 Design Intent</div>' + parts.intent + "</div>" +
      '<div class="cdv-sec cdv-impl"><div class="cdv-sec-title">实现投影 Implementation Projection' +
      (level ? ' <span class="cdv-level">' + cdvH(level) + "</span>" : "") + "</div>" + parts.impl + "</div>";
    var body = w.el.querySelector(".insp-body");
    if (body) body.appendChild(box);
  }
  var projOrigRenderWin = renderWin;
  renderWin = function(w){
    projOrigRenderWin(w);
    try {
      if (w.kind !== "element" && w.kind !== "relation") return;
      var doc = currentDoc();
      if (!doc) return;
      var list = w.kind === "element" ? (doc.elements || []) : (doc.relations || []);
      var node = null;
      for (var i = 0; i < list.length; i++) if (list[i].id === w.targetId) node = list[i];
      if (!node) return;
      projRender(doc, w, node);
    } catch (e) {}
  };
`;
