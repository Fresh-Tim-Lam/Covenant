/**
 * 原子交互补丁（task-35 P0-1~P0-3）：由 html.ts 的 SCRIPT 模板在末尾以 ${SCRIPT_ATOMS} 注入。
 *
 * 约束：html.ts 冻结 1948 行，本分片承载全部新逻辑；**静态 SVG 不变**，frame 命中带/边标签绑定
 * 均为运行时注入（与 ensureSegHits 同模式），因此 golden 零 diff。
 *
 * 负责：
 *   P0-1 2 点边默认整边窗口（html.ts 的 bindSegHit 已按 segmentCount 改）；Alt+点击/边标签/角标
 *        作为多段边的"整边"直达入口；
 *   P0-2 edge-label 文本运行时绑定 data-id + pointer-events，点击开整边窗口；
 *   P0-3 构建期投影的 frame bounds → 运行时透明命中带；frame 窗口/批注/角标（counts/badgePos 复用处覆盖）。
 */
export const SCRIPT_ATOMS = `
  // ===== 原子交互（task-35）：整边/段、边标签、frame 只读选择 =====
  var ATOM_FRAME_HIT_WIDTH = 10;

  // —— P0-3：frame 命中带。按 render 的 frameBox 同源投影注入，静态 SVG 不变 ——
  function ensureFrameHits(doc){
    var svg = currentSvg();
    var old = svg ? svg.querySelector("#cvn-frame-hits") : null;
    if (old && old.parentNode) old.parentNode.removeChild(old);
    if (!svg || !doc || !doc.frames) return;
    var ids = Object.keys(doc.frames);
    if (!ids.length) return;
    var g = document.createElementNS(SVGNS, "g");
    g.setAttribute("id", "cvn-frame-hits");
    // 放在边/节点之前：边/节点命中优先；frame 只吃自身边界 10px 带
    var before = svg.querySelector(".edge, .node");
    if (before) svg.insertBefore(g, before); else svg.appendChild(g);
    for (var i = 0; i < ids.length; i++){
      (function(id){
        var f = doc.frames[id];
        if (!f) return;
        var r = document.createElementNS(SVGNS, "rect");
        r.setAttribute("class", "frame-hit");
        r.setAttribute("data-frame", id);
        r.setAttribute("x", String(f.x));
        r.setAttribute("y", String(f.y));
        r.setAttribute("width", String(f.w));
        r.setAttribute("height", String(f.h));
        r.setAttribute("rx", "10");
        r.setAttribute("fill", "none");
        r.setAttribute("stroke", "transparent");
        r.setAttribute("stroke-width", String(ATOM_FRAME_HIT_WIDTH));
        r.setAttribute("pointer-events", "stroke");
        r.addEventListener("click", function(ev){
          ev.stopPropagation();
          if (pointerSuppressed()) return;
          closeOtherHoverWins("frame", id, null);
          openWindow("frame", id, "clicked", { x: ev.clientX, y: ev.clientY });
        });
        g.appendChild(r);
      })(ids[i]);
    }
  }

  // —— P0-2：边标签可点选。按段几何就近匹配所属关系；标签静态文本不变，只在运行时加属性 ——
  function atomPointToSegment(px, py, a, b){
    var dx = b[0] - a[0], dy = b[1] - a[1];
    var l2 = dx * dx + dy * dy;
    var t = l2 ? ((px - a[0]) * dx + (py - a[1]) * dy) / l2 : 0;
    if (t < 0) t = 0; else if (t > 1) t = 1;
    var qx = a[0] + dx * t, qy = a[1] + dy * t;
    return Math.hypot(px - qx, py - qy);
  }
  function atomNearestRelation(doc, px, py){
    var bestId = null, bestDist = Infinity;
    var segs = doc && doc.segments ? doc.segments : null;
    if (!segs) return { id: null, dist: Infinity };
    for (var id in segs){
      if (!Object.prototype.hasOwnProperty.call(segs, id)) continue;
      var pts = segs[id].points || [];
      var dist = Infinity;
      for (var k = 0; k + 1 < pts.length; k++){
        var dd = atomPointToSegment(px, py, pts[k], pts[k + 1]);
        if (dd < dist) dist = dd;
      }
      if (dist < bestDist){ bestDist = dist; bestId = id; }
    }
    return { id: bestId, dist: bestDist };
  }
  function bindEdgeLabels(){
    var sections = document.querySelectorAll("section.doc");
    for (var i = 0; i < sections.length; i++){
      var doc = docByKey(sections[i].getAttribute("data-doc"));
      if (!doc) continue;
      var labels = sections[i].querySelectorAll("text.edge-label");
      for (var j = 0; j < labels.length; j++){
        (function(label){
          if (label.getAttribute("data-atom-bound")) return;
          var px = parseFloat(label.getAttribute("x")), py = parseFloat(label.getAttribute("y"));
          if (!isFinite(px) || !isFinite(py)) return;
          var hit = atomNearestRelation(doc, px, py);
          // 标签放置必须贴线（label-online 断言 ≤2.5px）；>24px 说明几何缺失，宁可不绑定
          if (!hit.id || hit.dist > 24) return;
          label.setAttribute("data-atom-bound", "1");
          label.setAttribute("data-id", hit.id);
          label.style.pointerEvents = "all";
          label.style.cursor = "pointer";
          label.addEventListener("click", function(ev){
            ev.stopPropagation();
            if (pointerSuppressed()) return;
            openWindow("relation", hit.id, "clicked", { x: ev.clientX, y: ev.clientY }, null);
          });
        })(labels[j]);
      }
    }
  }

  // —— P0-1 边角标直达整边窗口（运行时注入的 #cvn-badges 用事件委托，无需改静态 SVG）——
  function bindAtomBadgeClicks(){
    var svgs = document.querySelectorAll("section.doc svg");
    for (var i = 0; i < svgs.length; i++){
      (function(svg){
        if (svg.getAttribute("data-atom-badges")) return;
        svg.setAttribute("data-atom-badges", "1");
        svg.addEventListener("click", function(ev){
          var b = ev.target && ev.target.closest ? ev.target.closest("#cvn-badges circle") : null;
          if (!b) return;
          var kind = b.getAttribute("data-kind"), id = b.getAttribute("data-id");
          if (!id) return;
          if (kind === "relation"){
            ev.stopPropagation();
            if (pointerSuppressed()) return;
            openWindow("relation", id, "clicked", { x: ev.clientX, y: ev.clientY }, null);
          } else if (kind === "frame"){
            ev.stopPropagation();
            if (pointerSuppressed()) return;
            openWindow("frame", id, "clicked", { x: ev.clientX, y: ev.clientY });
          }
        });
      })(svgs[i]);
    }
  }

  // —— P0-3：frame 角标位置 / 引导线锚点 / 窗口渲染 ——
  var atomOrigBadgePos = badgePos;
  badgePos = function(doc, kind, id, seg){
    if (kind === "frame" && doc.frames && doc.frames[id]){
      var f0 = doc.frames[id];
      return [f0.x + f0.w, f0.y + 8];
    }
    return atomOrigBadgePos(doc, kind, id, seg);
  };
  var atomOrigAnchorOf = anchorOf;
  anchorOf = function(w){
    if (w.kind === "frame"){
      var d = currentDoc();
      var f = d && d.frames ? d.frames[w.targetId] : null;
      if (f) return [f.x + f.w / 2, f.y + f.h / 2];
    }
    return atomOrigAnchorOf(w);
  };

  function renderFrameWin(w){
    var doc = currentDoc();
    if (!doc) return;
    var f = doc.frames ? doc.frames[w.targetId] : null;
    if (!f){ closeWin(w); return; }
    var list = visibleAnnsForScope(doc, "frame", f.id, null);
    var html = '<h3>' + esc(f.name) + '</h3><div class="meta">' + esc(f.id) + ' · ' + esc(f.kind) + '</div>';
    html += '<div class="kv"><b>成员</b>' + (f.members && f.members.length ? esc(f.members.join("、")) : "无") + '</div>';
    html += '<h3 style="margin-top:12px">批注（' + list.length + '）</h3>';
    if (!list.length) html += '<p class="hint">还没有批注。</p>';
    else html += '<ul class="anns">' + renderAnnItems(doc, list) + '</ul>';
    var trash = localFor(doc.docId).deleted;
    if (trash.length){
      html += '<details class="trash"><summary>🗑 回收桶（' + trash.length + '）</summary><ul class="anns">';
      for (var t = 0; t < trash.length; t++){
        html += '<li><div class="ann-title">' + esc(trash[t]) + '</div><button class="trash-restore" data-id="' + esc(trash[t]) + '">恢复</button></li>';
      }
      html += '</ul></details>';
    }
    html += '<div class="form ann-form">' +
      '<div class="ann-form-head">' +
      '<button type="button" class="ann-form-toggle" aria-expanded="' + (w.formOpen ? "true" : "false") + '"><span class="ann-form-chev">' + (w.formOpen ? "▾" : "▸") + '</span>＋ 新增批注</button>' +
      '<div class="ann-form-actions"' + (w.formOpen ? "" : " hidden") + '>' +
      '<button id="f-submit" data-field="f-submit" class="f-submit-btn">保存</button>' +
      '<button type="button" class="f-cancel-btn" data-field="f-cancel">取消</button>' +
      '</div></div>' +
      '<div class="ann-form-body"' + (w.formOpen ? "" : " hidden") + '>' +
      '<div class="row"><div><label>类型</label><select id="f-type" data-field="f-type"><option>risk</option><option>question</option><option>todo</option><option>defect</option><option selected>smell</option><option>decision</option></select></div>' +
      '<div><label>严重度</label><select id="f-sev" data-field="f-sev"><option>high</option><option selected>medium</option><option>low</option><option>blocker</option></select></div></div>' +
      '<label>标题（一句话结论）</label><input id="f-title" data-field="f-title" placeholder="例如：边界接触缺声明">' +
      '<label>正文（证据与背景）</label><textarea id="f-body" data-field="f-body"></textarea>' +
      '<label>给 AI 的指令 ai_hint（可留空）</label><textarea id="f-hint" data-field="f-hint"></textarea>' +
      '</div></div>';
    var verified = !!localFor(doc.docId).checked[f.id];
    var head = '<div class="insp-head" id="insp-drag"><span class="grip" aria-hidden="true" title="按住拖动窗口"></span><button class="pin-btn" id="insp-pin" aria-pressed="false" title="钉住">📌</button><span class="win-dot" style="background:' + w.color + '"></span><span class="hint">框 · ' + esc(f.id) + '</span><span class="insp-actions">' +
      '<button class="verify-top-btn' + (verified ? " on" : "") + '" data-id="' + esc(f.id) + '" data-kind="frame" title="核验通过">✓</button>' +
      '<button class="copy-btn" id="insp-copy" title="复制该对象的语义与批注 JSON">复制</button>' +
      '<button class="insp-close" id="insp-close" title="关闭">×</button></span></div>';
    w.el.innerHTML = head + '<div class="insp-body">' + html + '</div>';
    w.el.hidden = false;
    if (w.el !== primaryEl) stripIds(w.el);
    bindWin(w);
    paintWin(w);
    syncHighlights();
    updateGuides();
  }
  var atomOrigRenderWin = renderWin;
  renderWin = function(w){
    if (w.kind === "frame"){ renderFrameWin(w); return; }
    atomOrigRenderWin(w);
  };

  // 切图后重新注入（frame 命中带/标签只对当前 DOM 生效；静态 SVG 不改）
  var atomOrigSwitchDoc = switchDoc;
  switchDoc = function(key){
    atomOrigSwitchDoc(key);
    ensureFrameHits(currentDoc());
    bindEdgeLabels();
    bindAtomBadgeClicks();
  };
`;
