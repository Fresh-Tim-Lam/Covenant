/* M2 内容负载：image / svg 数据、清洗、缓存、状态机与渲染。 */
(function () {
  "use strict";
  const BR = (window.BR = window.BR || {});
  const MAX_IMAGE_BYTES = 2 * 1024 * 1024, MAX_SVG_CODE = 200 * 1024, MAX_URL_LEN = 3.5 * 1024 * 1024, CACHE_MAX = 100;
  const FITS = ["contain", "cover", "fill", "none"];
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const kind = (n) => n && (n.type === "image" ? "image" : n.type === "svg" ? "svg" : null);
  const isPayload = (n) => !!kind(n);
  const cache = new Map();
  function cacheGet(key) { const v = cache.get(key); if (v) { cache.delete(key); cache.set(key, v); } return v; }
  function cacheSet(key, v) { if (!key) return; cache.delete(key); cache.set(key, v); if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); }
  function clearCache(key) { if (key) cache.delete(key); }
  const pending = new Set();
  function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return "h" + (h >>> 0).toString(16); }
  function init(n) {
    if (n.type === "image") n.image = Object.assign({ url: "", token: "", fit: "contain", alt: "" }, n.image || {});
    if (n.type === "svg") n.svg = Object.assign({ svg_code: "", fit: "contain" }, n.svg || {});
    n.text = Object.assign({}, n.text || {}, { text: (n.text && n.text.text) || "" });
  }
  function normalizeImage(src) {
    const out = {};
    if (!src || typeof src !== "object") return out;
    if (src.token) out.token = String(src.token).slice(0, 2048);
    if (src.url != null) {
      const u = String(src.url);
      out.url = /^(https?:|data:image\/)/i.test(u) && u.length <= MAX_URL_LEN ? u : "";
    }
    out.fit = FITS.includes(src.fit) ? src.fit : "contain";
    if (src.alt != null) out.alt = String(src.alt).slice(0, 500);
    if (src.natural && Number(src.natural.w) > 0 && Number(src.natural.h) > 0) out.natural = { w: Math.round(Number(src.natural.w)), h: Math.round(Number(src.natural.h)) };
    return out;
  }
  function normalizeSvg(src) {
    const out = {};
    if (!src || typeof src !== "object") return out;
    if (typeof src.svg_code === "string" && src.svg_code.length <= MAX_SVG_CODE) out.svg_code = src.svg_code;
    out.fit = FITS.includes(src.fit) ? src.fit : "contain";
    return out;
  }
  function sanitizeSvg(code) {
    const text = String(code == null ? "" : code);
    if (!text.trim()) return { ok: false, code: "", removed: 0, reason: "空代码" };
    if (text.length > MAX_SVG_CODE) return { ok: false, code: "", removed: 0, reason: "SVG 代码超过 200KB" };
    let doc;
    try { doc = new DOMParser().parseFromString(text, "image/svg+xml"); } catch (e) { return { ok: false, code: "", removed: 0, reason: "SVG 代码无效" }; }
    if (!doc || !doc.documentElement || doc.documentElement.tagName.toLowerCase() !== "svg" || doc.querySelector("parsererror")) return { ok: false, code: "", removed: 0, reason: "SVG 代码无效" };
    let removed = 0;
    const bad = ["script", "foreignobject", "iframe", "object", "embed", "audio", "video", "image", "style"];
    bad.forEach((tag) => { doc.querySelectorAll(tag).forEach((el) => { el.remove(); removed++; }); });
    doc.querySelectorAll("*").forEach((el) => {
      [...el.attributes].forEach((a) => {
        const name = a.name.toLowerCase(), val = String(a.value || "").trim();
        if (name.startsWith("on")) { el.removeAttribute(a.name); removed++; return; }
        if (name === "href" || name === "xlink:href" || name === "src") {
          if (/^(https?:)?\/\//i.test(val)) { el.removeAttribute(a.name); removed++; }
          return;
        }
        if (name === "style" && /(@import|url\s*\()/i.test(val)) { el.removeAttribute(a.name); removed++; }
      });
    });
    doc.querySelectorAll("doctype, entity").forEach((el) => { el.remove(); removed++; });
    let out = new XMLSerializer().serializeToString(doc.documentElement);
    if (!out || out.length > MAX_SVG_CODE) return { ok: false, code: "", removed, reason: "SVG 代码无效或超限" };
    return { ok: true, code: out, removed };
  }
  function svgDataUrl(code) { return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(code); }
  function loadState(n) {
    const k = kind(n); if (!k) return { state: "empty" };
    if (k === "image") {
      const img = n.image || {};
      if (!img.url) return img.token ? { state: "token" } : { state: "empty" };
      const c = cacheGet(img.url);
      if (c) { if (c.state === "ok") return { state: "ok", natural: c.natural }; if (c.state === "error") return { state: "error" }; }
      if (pending.has(img.url)) return { state: "loading" };
      pending.add(img.url); cacheSet(img.url, { state: "loading" });
      const pre = new Image();
      pre.onload = () => { pending.delete(img.url); cacheSet(img.url, { state: "ok", natural: { w: pre.naturalWidth || 1, h: pre.naturalHeight || 1 } }); onSettled(n.id, img.url, "ok", { w: pre.naturalWidth || 1, h: pre.naturalHeight || 1 }); };
      pre.onerror = () => { pending.delete(img.url); cacheSet(img.url, { state: "error" }); onSettled(n.id, img.url, "error"); };
      pre.src = img.url;
      return { state: "loading" };
    }
    const svg = n.svg || {};
    if (!svg.svg_code) return { state: "empty" };
    const key = hash(svg.svg_code), c = cacheGet(key);
    if (c) return { state: c.state === "ok" ? "ok" : "loading" };
    cacheSet(key, { state: "loading" });
    const san = sanitizeSvg(svg.svg_code);
    if (!san.ok) { cacheSet(key, { state: "error" }); return { state: "error" }; }
    const url = svgDataUrl(san.code), pre = new Image();
    pre.onload = () => { cacheSet(key, { state: "ok", natural: { w: pre.naturalWidth || 300, h: pre.naturalHeight || 200 } }); cacheSet(url, { state: "ok", natural: { w: pre.naturalWidth || 300, h: pre.naturalHeight || 200 } }); onSettled(n.id, key, "ok", { w: pre.naturalWidth || 300, h: pre.naturalHeight || 200 }); };
    pre.onerror = () => { cacheSet(key, { state: "error" }); onSettled(n.id, key, "error"); };
    pre.src = url;
    return { state: "loading" };
  }
  function onSettled(id, key, state, natural) {
    const n = BR.data.get(id); if (!n || n.locked) return;
    if (state === "ok" && natural && kind(n) === "image" && (!n.image.natural || n.image.natural.w !== natural.w || n.image.natural.h !== natural.h)) {
      BR.data.update(id, { image: Object.assign({}, n.image, { natural }) }); BR.data.save();
    }
    if (BR.render) BR.render.draw();
  }
  function setContent(id, patch) {
    const n = BR.data.get(id); const k = kind(n);
    if (!n || !k) return false;
    if (n.locked) { if (BR.ui) BR.ui.toast("节点已锁定，先解锁再编辑"); return false; }
    if (BR.history && BR.history.pushNow) BR.history.pushNow();
    if (k === "image") {
      const next = normalizeImage(Object.assign({}, n.image, patch));
      if (next.url && next.url.length > MAX_IMAGE_BYTES) { if (BR.ui) BR.ui.toast("图片数据超过 2MB"); return false; }
      clearCache(n.image && n.image.url); clearCache(next.url);
      BR.data.update(id, { image: next }); BR.data.save(); if (BR.render) BR.render.draw(); return true;
    }
    let next = normalizeSvg(Object.assign({}, n.svg, patch));
    if (patch && patch.svg_code != null) {
      const san = sanitizeSvg(patch.svg_code);
      if (!san.ok) { if (BR.ui) BR.ui.toast("SVG 代码无效"); return false; }
      if (san.removed && BR.ui) BR.ui.toast(`已移除 ${san.removed} 处不安全内容`);
      next.svg_code = san.code;
    }
    clearCache(hash(n.svg && n.svg.svg_code)); BR.data.update(id, { svg: next }); BR.data.save(); if (BR.render) BR.render.draw(); return true;
  }
  function render(n, st) {
    const k = kind(n), x = n.x, y = n.y, w = n.width, h = n.height;
    const box = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="${st.fill}" fill-opacity="${st.fillOpacity}" stroke="${st.stroke}" stroke-width="${st.strokeWidth}"/>`;
    const clip = `<clipPath id="payload-clip-${esc(n.id)}"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/></clipPath>`;
    const state = loadState(n);
    let content = "";
    const fit = k === "image" ? (n.image && n.image.fit || "contain") : (n.svg && n.svg.fit || "contain");
    const par = fit === "cover" ? "xMidYMid slice" : fit === "fill" ? "none" : "xMidYMid meet";
    if (state.state === "ok") {
      let href = "";
      if (k === "image") href = (n.image && n.image.url) || "";
      else { const san = sanitizeSvg(n.svg && n.svg.svg_code); if (san.ok) href = svgDataUrl(san.code); }
      if (href) {
        let iw = w, ih = h, ix = x, iy = y, ipar = par;
        if (fit === "none") { const nat = (k === "image" ? n.image.natural : cacheGet(hash(n.svg && n.svg.svg_code)) && cacheGet(hash(n.svg && n.svg.svg_code)).natural) || { w, h }; iw = nat.w; ih = nat.h; ix = x + (w - iw) / 2; iy = y + (h - ih) / 2; ipar = "none"; }
        content = `<image class="node-payload" data-payload-kind="${k}" data-payload-state="ok" data-payload-fit="${fit}" x="${ix}" y="${iy}" width="${iw}" height="${ih}" preserveAspectRatio="${ipar}" href="${esc(href)}" pointer-events="none" clip-path="url(#payload-clip-${esc(n.id)})"/>`;
      }
    }
    if (!content) {
      const msg = state.state === "loading" ? "加载中…" : state.state === "error" ? "图片加载失败" : state.state === "token" ? "token 未解析（本地无上传服务）" : k === "image" ? "双击设置图片" : "双击设置 SVG 代码";
      const alt = state.state === "error" && n.image && n.image.alt ? `<text class="payload-alt" x="${x + w / 2}" y="${y + h / 2 + 20}" text-anchor="middle" font-size="11" fill="#64748b">${esc(n.image.alt)}</text>` : "";
      content = `${clip}<g class="payload-placeholder" data-payload-kind="${k}" data-payload-state="${state.state}" pointer-events="none"><rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${state.state === "error" ? "#fef2f2" : "transparent"}" stroke="${state.state === "error" ? "#ef4444" : "#94a3b8"}" stroke-dasharray="6 4" pointer-events="none"/><text class="payload-state" x="${x + w / 2}" y="${y + h / 2}" text-anchor="middle" font-size="12" fill="${state.state === "error" ? "#dc2626" : "#64748b"}">${esc(msg)}</text>${alt}</g>`;
    }
    const label = n.text && n.text.text ? `<text class="payload-label" x="${x + w / 2}" y="${y + h - 10}" text-anchor="middle" font-size="12" fill="#334155" paint-order="stroke" stroke="#fff" stroke-width="3">${esc(n.text.text)}</text>` : "";
    return box + clip + content + `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="none" stroke="${st.stroke}" stroke-width="${st.strokeWidth}"/>` + label;
  }
  function clearNode(n) { if (!n) return; if (n.image && n.image.url) clearCache(n.image.url); if (n.svg && n.svg.svg_code) clearCache(hash(n.svg.svg_code)); }
  BR.payload = { MAX_IMAGE_BYTES, MAX_SVG_CODE, CACHE_MAX, isPayload, kind, init, normalizeImage, normalizeSvg, sanitizeSvg, render, setContent, loadState, cache, clearCache, clearNode };
})();
