/* task-198 独立复验：image/svg payload（S157/S158/S159/S162/S163）。只读 DOM/SVG + 数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";
const board = () => p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [{ id: "img", type: "image", x: 120, y: 120, width: 300, height: 200, z_index: 1, text: { text: "" }, style: {}, image: { url: "", fit: "contain", alt: "" } }] });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.canvas.selectOnly("img"); BR.ui.showToolbarForSelection(); BR.render.draw(); });
const edit = async () => { await p.locator('#node-toolbar [data-action=edit]').click(); await p.waitForTimeout(80); };
const payload = () => p.evaluate(() => { const im = document.querySelector('.node-payload[data-payload-kind=image]'); const holder = document.querySelector('.node-payload-holder');
  const ph = document.querySelector(".payload-placeholder[data-payload-state=error]");
  return { state: im?.getAttribute("data-payload-state") || (ph ? "error" : null), href: im?.getAttribute("href") || null, par: im?.getAttribute("preserveAspectRatio") || null,
    clip: im?.getAttribute("clip-path") || null, visible: !!im && im.getBoundingClientRect().width > 10, fit: im?.dataset.payloadFit || null,
    err: !!ph, alt: document.querySelector(".payload-alt")?.textContent || holder?.getAttribute("data-alt") || null }; });
const setUrl = async (v) => { await p.locator("#prop-img-url").fill(v); await p.locator("#prop-ok").click(); await p.waitForTimeout(180); };

// S157 有效 data URL
await board(); await edit(); await setUrl(PNG);
const ok = await payload(); const nat = await p.evaluate(() => BR.data.get("img").image.natural || null);
out.s157 = { ok, nat, pass: ok.state === "ok" && ok.href === PNG && ok.par === "xMidYMid meet" && ok.visible && !!ok.clip && nat?.w > 0 && nat?.h > 0 };

// S158 无效 URL → error → 恢复
await board(); await edit(); await p.locator("#prop-img-url").fill("data:image/png;base64,AAAA"); await p.locator("#prop-img-alt").fill("坏图说明"); await p.locator("#prop-ok").click(); await p.waitForTimeout(180);
const bad = await payload();
await edit(); await setUrl(PNG);
const restored = await payload();
out.s158 = { bad, restored, pass: bad.state === "error" && bad.err && bad.alt === "坏图说明" && restored.state === "ok" && restored.href === PNG };

// S159 fit 四模式 pAR
await board(); await edit(); await setUrl(PNG);
const pars = {};
for (const fit of ["contain", "cover", "fill", "none"]) {
  await edit(); await p.locator("#prop-img-fit").selectOption(fit); await p.locator("#prop-ok").click(); await p.waitForTimeout(100);
  const q = await payload(); pars[fit] = { par: q.par, fit: q.fit };
}
out.s159 = { pars, pass: pars.contain.par === "xMidYMid meet" && pars.cover.par === "xMidYMid slice" && pars.contain.fit === "contain" && pars.cover.fit === "cover" && pars.fill.fit === "fill" && pars.none.fit === "none" && new Set(Object.values(pars).map((x) => x.fit)).size === 4 };

// S162 SVG 清洗：含 script/onload/@import/外链
await p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [{ id: "svg", type: "svg", x: 120, y: 120, width: 300, height: 200, z_index: 1, text: { text: "" }, style: {}, svg: { svg_code: "", fit: "contain" } }] });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.canvas.selectOnly("svg"); BR.ui.showToolbarForSelection(); BR.render.draw(); });
await edit();
await p.locator("#prop-svg-code").fill('<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80" onload="alert(1)"><script>alert(1)</script><style>@import "http://x";</style><image href="http://x/a.png"/><rect width="100" height="80" fill="blue"/></svg>');
await p.locator("#prop-ok").click(); await p.waitForTimeout(200);
const clean = await p.evaluate(() => { const n = BR.data.get("svg"), im = document.querySelector('.node-payload[data-payload-kind=svg]');
  return { code: n.svg.svg_code || "", toast: document.querySelector("#toast")?.textContent || "", state: im?.getAttribute("data-payload-state") || null,
    href: im?.getAttribute("href") || "", hasScript: /script/i.test(n.svg.svg_code || ""), hasOnload: /onload/i.test(n.svg.svg_code || ""),
    hasImport: /@import/i.test(n.svg.svg_code || ""), hasExternal: /http:\/\/x/i.test(n.svg.svg_code || "") }; });
out.s162 = { clean, pass: clean.code.includes("<svg") && !clean.hasScript && !clean.hasOnload && !clean.hasImport && !clean.hasExternal && clean.state === "ok" && decodeURIComponent(clean.href).includes("<svg") };

// S163 导出保留 image 字段
const round = await p.evaluate(() => { const b = JSON.parse(BoardReference.exportJSON()); const n = b.nodes.find((x) => x.id === "svg"); return { code: n.svg?.svg_code || "", fit: n.svg?.fit || null }; });
out.s163 = { round, pass: round.code.includes("<svg") && !/script/i.test(round.code) && round.fit !== null };
console.log(JSON.stringify({ probe: "task-198-image-svg", out }, null, 2));
await browser.close();
