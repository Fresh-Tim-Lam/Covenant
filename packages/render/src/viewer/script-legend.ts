/**
 * G4 图例分片（task-48）：由 html.ts 以 ${SCRIPT_LEGEND} 注入同一 IIFE。
 *
 * 条目来自构建期 DATA.docs[*].legend（按当前文档实际 kind 派生）；
 * 容器固定在右下角，标题可折叠（localStorage 记忆），无 legend 时完全移除/不渲染。
 */
export const SCRIPT_LEGEND = `
  // ===== G4 图例：形状 + kind + 线型，可折叠 =====
  var legendStyleDone = false;
  function ensureLegendStyle(){
    if (legendStyleDone) return;
    legendStyleDone = true;
    var st = document.createElement("style");
    st.id = "cvn-legend-style";
    st.textContent = [
      "#cvn-legend{position:fixed;right:14px;bottom:14px;z-index:60;background:var(--surface,#fff);border:1px solid var(--line,#cbd5e1);border-radius:8px;box-shadow:0 4px 16px rgba(15,23,42,.12);font-size:12px;color:var(--ink,#0f172a);max-width:240px;max-height:42vh;overflow:auto}",
      "#cvn-legend .cvn-legend-title{border:0;background:transparent;font:inherit;font-weight:600;padding:7px 10px;cursor:pointer;display:flex;align-items:center;gap:6px;width:100%;text-align:left;color:inherit}",
      "#cvn-legend ul{list-style:none;margin:0;padding:2px 10px 8px}",
      "#cvn-legend li{display:flex;align-items:center;gap:7px;padding:2px 0;white-space:nowrap}",
      "#cvn-legend .lg-ico{display:inline-flex;width:22px;justify-content:center;flex:none}",
      "#cvn-legend.cvn-legend-collapsed ul{display:none}",
      "#cvn-legend .lg-kind{overflow:hidden;text-overflow:ellipsis}",
    ].join("");
    document.head.appendChild(st);
  }
  function legendCollapsed(){
    try { return localStorage.getItem("covenant:viewer:legend") === "off"; } catch (e) { return false; }
  }
  function legendSetCollapsed(off){
    try { localStorage.setItem("covenant:viewer:legend", off ? "off" : "on"); } catch (e) {}
  }
  function legendShapeSvg(shape, dash){
    var ds = dash ? ' stroke-dasharray="' + dash + '"' : "";
    var stroke = ' fill="var(--surface,#fff)" stroke="var(--edge,#94a3b8)" stroke-width="1.3"' + ds;
    var body = "";
    if (shape === "circle") body = '<circle cx="11" cy="8" r="6"' + stroke + "/>";
    else if (shape === "cylinder") body = '<ellipse cx="11" cy="4" rx="7" ry="2.4"' + stroke + '/><path d="M4,4 v8 a7,2.4 0 0 0 14,0 v-8" fill="none" stroke="var(--edge,#94a3b8)" stroke-width="1.3"' + ds + "/>";
    else if (shape === "person") body = '<circle cx="11" cy="4.5" r="2.6"' + stroke + '/><path d="M5.5,15 c0-3.2 2.4-5 5.5-5 s5.5,1.8 5.5,5" fill="none" stroke="var(--edge,#94a3b8)" stroke-width="1.3"' + ds + "/>";
    else if (shape === "hexagon") body = '<path d="M4,8 L7,3 L15,3 L18,8 L15,13 L7,13 Z"' + stroke + "/>";
    else if (shape === "diamond") body = '<path d="M11,2 L19,8 L11,14 L3,8 Z"' + stroke + "/>";
    else if (shape === "stadium") body = '<rect x="2" y="4" width="18" height="8" rx="4"' + stroke + "/>";
    else if (shape === "parallelogram") body = '<path d="M5,3 L20,3 L17,13 L2,13 Z"' + stroke + "/>";
    else if (shape === "rounded-box") body = '<rect x="2" y="3" width="18" height="10" rx="3"' + stroke + "/>";
    else body = '<rect x="2" y="3" width="18" height="10" rx="' + (shape === "box" ? "0" : "1") + '"' + stroke + "/>";
    return '<svg class="lg-shape" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true">' + body + "</svg>";
  }
  function legendLineSvg(dash){
    if (dash === "contact"){
      return '<svg class="lg-line lg-contact" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><path d="M9,4 V12 M13,4 V12" fill="none" stroke="#7c3aed" stroke-width="1.8" stroke-linecap="round"/></svg>';
    }
    var ds = dash ? ' stroke-dasharray="' + dash + '"' : "";
    return '<svg class="lg-line" width="22" height="16" viewBox="0 0 22 16" aria-hidden="true"><line x1="1" y1="8" x2="16" y2="8" stroke="var(--edge,#94a3b8)" stroke-width="1.6"' + ds + '/><path d="M16,4 L21,8 L16,12 Z" fill="var(--edge,#94a3b8)"/></svg>';
  }
  function legendItemHtml(e){
    var ico = e.type === "relation" ? legendLineSvg(e.dash || "") : legendShapeSvg(e.shape || "box", e.dash || "");
    return '<li class="cvn-legend-item" data-kind="' + esc(e.kind) + '" data-type="' + e.type + '"><span class="lg-ico">' + ico + '</span><span class="lg-kind">' + esc(e.label || e.kind) + "</span></li>";
  }
  function renderLegend(){
    var doc = currentDoc();
    var legend = doc && doc.legend;
    var el = document.getElementById("cvn-legend");
    if (!legend || !legend.length){
      if (el && el.parentNode) el.parentNode.removeChild(el);
      return;
    }
    ensureLegendStyle();
    if (!el){
      el = document.createElement("div");
      el.id = "cvn-legend";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "cvn-legend-title";
      btn.innerHTML = '<span class="lg-arrow">▾</span>图例';
      btn.addEventListener("click", function(){
        var off = !el.classList.contains("cvn-legend-collapsed");
        el.classList.toggle("cvn-legend-collapsed", off);
        legendSetCollapsed(off);
        btn.querySelector(".lg-arrow").textContent = off ? "▸" : "▾";
      });
      var ul = document.createElement("ul");
      ul.className = "cvn-legend-items";
      el.appendChild(btn);
      el.appendChild(ul);
      document.body.appendChild(el);
    }
    var list = el.querySelector("ul");
    list.innerHTML = legend.map(legendItemHtml).join("");
    var off = legendCollapsed();
    el.classList.toggle("cvn-legend-collapsed", off);
    var arrow = el.querySelector(".lg-arrow");
    if (arrow) arrow.textContent = off ? "▸" : "▾";
  }
  var legendOrigSwitchDoc = switchDoc;
  switchDoc = function(key){
    legendOrigSwitchDoc(key);
    if (typeof renderLegend === "function") renderLegend();
  };
  renderLegend();
`;
