/**
 * contact 关系 viewer 显示分片（task-41）：由 html.ts SCRIPT 以 ${SCRIPT_CONTACT} 注入。
 *
 * contact 关系的静态渲染已改为接触标记（无 path/无线段），基础点击/悬停沿用 `.edge` 事件；
 * 本分片只在关系窗口补充"接触语义"行（kind/summary/alignment 由基础窗口 + CDV 装饰提供）。
 */
export const SCRIPT_CONTACT = `
  // ===== contact 关系窗口：补充空间接触语义（P1-1） =====
  var contactOrigRenderWin = renderWin;
  renderWin = function(w){
    contactOrigRenderWin(w);
    try {
      if (w.kind !== "relation" || !w.el) return;
      var doc = currentDoc();
      if (!doc) return;
      var fields = doc.cdv && doc.cdv.relations ? doc.cdv.relations[w.targetId] : null;
      if (!fields || fields.representation !== "contact") return;
      var body = w.el.querySelector(".insp-body");
      if (!body) return;
      var row = document.createElement("div");
      row.className = "kv contact-semantic";
      row.innerHTML = '<b>接触</b>contact · 空间接触（不画线；语义由命名空间 contact 段声明，v0 不自动吸附）';
      body.insertBefore(row, body.firstChild);
    } catch (e) {}
  };
`;
