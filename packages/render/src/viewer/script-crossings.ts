/**
 * G5 crossings viewer 显示（task-47）：由 html.ts 以 ${SCRIPT_CROSSINGS} 注入同一 IIFE。
 *
 * DATA.docs[*].crossings 由构建期 projectCrossings 派生（line 关系段 ∩ frame 边界）：
 *   - 关系窗口：显示「穿边界：<frame 名称列表>」
 *   - frame 窗口：显示「被穿越：N 条关系」
 * 无 crossings 时不插入任何行（零变化）。
 */
export const SCRIPT_CROSSINGS = `
  // ===== G5 crossings：关系/区域窗口增量行 =====
  var crossingsOrigRenderWin = renderWin;
  renderWin = function(w){
    crossingsOrigRenderWin(w);
    try {
      if (!w.el) return;
      var doc = currentDoc();
      if (!doc) return;
      var body = w.el.querySelector(".insp-body");
      if (!body) return;
      var list = doc.crossings || [];
      if (w.kind === "relation"){
        var names = [];
        for (var i = 0; i < list.length; i++){
          if (list[i].relation !== w.targetId) continue;
          var f = doc.frames && doc.frames[list[i].frame];
          var nm = f && f.name ? f.name : list[i].frame;
          if (names.indexOf(nm) < 0) names.push(nm);
        }
        names.sort();
        if (names.length){
          var row = document.createElement("div");
          row.className = "kv crossing-row";
          row.innerHTML = '<b>穿边界</b>' + esc(names.join("、"));
          body.appendChild(row);
        }
      } else if (w.kind === "frame"){
        var n = 0;
        for (var j = 0; j < list.length; j++) if (list[j].frame === w.targetId) n++;
        if (n > 0){
          var row2 = document.createElement("div");
          row2.className = "kv crossing-row";
          row2.innerHTML = '<b>被穿越</b>' + n + " 条关系";
          body.appendChild(row2);
        }
      }
    } catch (e) {}
  };
`;
