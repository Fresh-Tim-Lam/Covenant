/**
 * 编辑模式元素工具栏 + 放置模式（由 packages/render/src/html.ts 的 SCRIPT 模板以
 * ${SCRIPT_ELEM_TOOLBAR} 注入到同一个 IIFE 作用域）。
 *
 * 职责：工具栏按钮渲染、放置模式状态机（placingKind）、占位落点（elemPlacePts）。
 * 路由几何在 script-state.ts（route/clearPath），patch ops 在 script-edit-relations.ts。
 *
 * P0-4：kind 词表/默认值改读构建期注入的 DATA.factory（元素工厂 catalog）；
 * 未知 profile / catalog 为空时回退旧逻辑（当前 doc 已有元素 + 固定 5 类工具栏）。
 */
export const SCRIPT_ELEM_TOOLBAR = `
  // —— 编辑模式元素工具栏：kind 词表来自 DATA.factory（回退旧 5 类）——
  var placingKind = null;
  var elemPlacePts = {}; // { [docId]: { [elemId]: [x,y] } } 占位落点（SVG 用户坐标，运行时视觉用）
  var ELEM_LABELS = {
    person: "人员", container: "容器", datastore: "存储", queue: "队列", "external-system": "外部系统",
    "software-system": "软件系统", component: "组件", interface: "接口", "container-ref": "容器引用",
    "external-entity": "外部实体", process: "处理", "data-store": "数据存储",
    entity: "实体", attribute: "属性", start: "开始", end: "结束", decision: "判定", io: "输入输出",
    predefined: "预定义", subprocess: "子流程", node: "节点", artifact: "制品",
    module: "模块", package: "包", file: "文件", function: "函数", external: "外部",
    actor: "参与者", participant: "参与者", initial: "初始", final: "终止", state: "状态",
    choice: "选择", composite: "复合",
  };
  var LEGACY_PALETTE = [
    { kind: "container", label: "容器" },
    { kind: "person", label: "人员" },
    { kind: "datastore", label: "存储" },
    { kind: "queue", label: "队列" },
    { kind: "external-system", label: "外部系统" },
  ];
  function factoryEnabled(){ try { return String(location.search || "").indexOf("factory=off") < 0 && String(location.hash || "").indexOf("factory=off") < 0; } catch (e) { return true; } }
  function factoryOf(doc){ return factoryEnabled() && doc && doc.factory && doc.factory.kinds && doc.factory.kinds.length ? doc.factory : null; }
  function elemsOfDoc(doc){ return (doc && doc.elements) || []; }
  function elemPalette(){
    var f = factoryOf(currentDoc());
    if (!f) return LEGACY_PALETTE;
    var out = [];
    for (var i = 0; i < f.kinds.length; i++){
      var k = f.kinds[i];
      out.push({ kind: k, label: ELEM_LABELS[k] || k });
    }
    return out.length ? out : LEGACY_PALETTE;
  }
  function ensureElemToolbar(){
    var el = document.getElementById("elem-toolbar");
    if (el) return el;
    el = document.createElement("div");
    el.id = "elem-toolbar";
    var palette = elemPalette();
    for (var i = 0; i < palette.length; i++){
      (function(item){
        var btn = document.createElement("button");
        btn.className = "elem-tb-btn";
        btn.setAttribute("data-kind", item.kind);
        btn.textContent = "+ " + item.label;
        btn.title = "点击后在画布上选择放置位置";
        btn.addEventListener("click", function(ev){
          ev.stopPropagation();
          beginPlace(item.kind, item.label);
        });
        el.appendChild(btn);
      })(palette[i]);
    }
    var wrap = document.getElementById("stage-wrap");
    (wrap || document.body).appendChild(el);
    return el;
  }
  /** 切图后按新 doc 的 profile 重建工具栏（旧 DOM 移除；放置态由 switchDoc 包装清理） */
  function rebuildElemToolbar(){
    var old = document.getElementById("elem-toolbar");
    if (old && old.parentNode) old.parentNode.removeChild(old);
    ensureElemToolbar();
  }
  function beginPlace(kind, label){
    cancelConnecting();
    placingKind = kind;
    document.body.classList.add("placing");
    showToast("放置「" + label + "」：点击画布位置（Esc 取消）");
  }
  function cancelPlacing(){
    if (!placingKind) return;
    placingKind = null;
    document.body.classList.remove("placing");
  }
  /** 放置模式/工具栏创建的元素：占位落点记录在点击处（仅运行时视觉，patch 不含坐标） */
  function rememberPlacePt(docId, id, pt){
    if (!elemPlacePts[docId]) elemPlacePts[docId] = {};
    elemPlacePts[docId][id] = pt;
  }
  function forgetPlacePt(docId, id){
    if (elemPlacePts[docId]) delete elemPlacePts[docId][id];
  }
  /** 客户端坐标 → SVG 用户坐标（getScreenCTM 逆变换；jsdom 无该 API 时退回原始值） */
  function clientToSvg(svg, cx, cy){
    try {
      if (!svg.getScreenCTM) return [cx, cy];
      var m = svg.getScreenCTM();
      if (!m) return [cx, cy];
      var inv = m.inverse();
      var pt = svg.createSVGPoint ? svg.createSVGPoint() : null;
      if (!pt) return [cx, cy];
      pt.x = cx; pt.y = cy;
      var p = pt.matrixTransform(inv);
      return [p.x, p.y];
    } catch (e4) { return [cx, cy]; }
  }
  /** 旧回退：当前 doc 已出现过的 kind（去重排序），无则 container */
  function legacyKindOptions(doc){
    var els = elemsOfDoc(doc);
    var seen = {}, out = [];
    for (var i = 0; i < els.length; i++){
      var k = String(els[i].kind || "");
      if (!k || seen[k]) continue;
      seen[k] = 1; out.push(k);
    }
    out.sort();
    return out.length ? out : ["container"];
  }
  function elementKindOptions(){
    var doc = currentDoc();
    var f = factoryOf(doc);
    return f ? f.kinds.slice() : legacyKindOptions(doc);
  }
  function legacyTemplateForKind(doc, kind){
    var els = elemsOfDoc(doc);
    for (var i = 0; i < els.length; i++) if (els[i].kind === kind) return els[i];
    return null;
  }
  function templateForKind(doc, kind){
    var f = factoryOf(doc);
    var spec = f && f.byKind ? f.byKind[kind] : null;
    if (spec) return { kind: kind, props: spec.defaults || {}, required: spec.required || [], shape: spec.shape, factory: true };
    return legacyTemplateForKind(doc, kind);
  }
  /** 暂存元素的占位落点（运行时视觉；id 在 submitCreateElement 生成后回填） */
  var pendingPlacePt = null;
  function placePtPending(doc, pt){
    pendingPlacePt = { docId: doc.docId, pt: pt };
  }
  // —— 切换文档/视图时清理放置态/连线态，并按新 profile 重建工具栏 ——
  var toolbarOrigSwitchDoc = switchDoc;
  switchDoc = function(key){
    if (typeof cancelPlacing === "function") cancelPlacing();
    if (typeof cancelConnecting === "function") cancelConnecting();
    toolbarOrigSwitchDoc(key);
    if (typeof rebuildElemToolbar === "function") rebuildElemToolbar();
  };
  ensureElemToolbar();
`;
