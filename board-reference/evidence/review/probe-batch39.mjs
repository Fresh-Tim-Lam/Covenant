/* task-185 独立复验：S106 连线文字 / S107 箭头编辑 / S108 外点关闭。判据只读 DOM/SVG/数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const board = (nodes) => p.evaluate((nodes) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); }, nodes);
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const clickWorld = async (x, y) => { const c = await client(x, y); await p.mouse.click(c.x, c.y); await p.waitForTimeout(60); };
const conn = { id: "c", type: "connector", z_index: 2, connector: { start: { position: { x: 200, y: 200 } }, end: { position: { x: 600, y: 400 } }, shape: "straight", arrow_style: "triangle_arrow", turning_point: [] }, flow: "straight", arrow: "triangle_arrow" };

// S106 连线文字
await board([conn]);
await p.locator('.node[data-node-id=c]').dblclick(); await p.waitForTimeout(80);
const textDlgOpen = await p.evaluate(() => document.querySelector("#text-dialog")?.open || document.querySelector("#prop-dialog")?.open);
await p.locator("#prop-text").fill("设计说明"); await p.locator("#prop-ok").click(); await p.waitForTimeout(100);
const t = await p.evaluate(() => { const e = document.querySelector("#layer-connectors .connector-text"); if (!e) return null; const b = e.getBBox();
  return { text: e.textContent, x: +e.getAttribute("x"), y: +e.getAttribute("y"), w: b.width, h: b.height }; });
await p.locator('.node[data-node-id=c]').dblclick(); await p.waitForTimeout(80);
const echo = await p.evaluate(() => document.querySelector("#prop-text")?.value);
await p.locator("#prop-cancel").click(); await p.waitForTimeout(80);
const exportedText = await p.evaluate(() => { const b = JSON.parse(BoardReference.exportJSON()); return b.nodes.find((n) => n.id === "c")?.text?.text || null; });
out.s106 = { textDlgOpen, rendered: t, echo, exportedText,
  pass: !!textDlgOpen && t?.text === "设计说明" && t.w > 20 && t.h > 6 && echo === "设计说明" && exportedText === "设计说明" };

// S107 箭头编辑
await board([{ id: "A", type: "composite_shape", composite_shape: { type: "rect" }, x: 100, y: 200, width: 120, height: 80, z_index: 1, text: { text: "A" }, style: {} },
  { id: "B", type: "composite_shape", composite_shape: { type: "rect" }, x: 600, y: 200, width: 120, height: 80, z_index: 1, text: { text: "B" }, style: {} },
  { id: "c", type: "connector", z_index: 2, connector: { start: { attached_object: { id: "A", snap_to: "right", position: .5 } }, end: { attached_object: { id: "B", snap_to: "left", position: .5 } }, shape: "straight", arrow_style: "triangle_arrow", turning_point: [] }, flow: "straight", arrow: "triangle_arrow" }]);
await p.evaluate(() => { BR.canvas.selectOnly("c"); BR.ui.showToolbarForSelection(); BR.render.draw(); });
await p.locator('#node-toolbar [data-action=edit]').click(); await p.waitForTimeout(80);
const opts = await p.evaluate(() => ({ s: [...document.querySelectorAll("#prop-arrow-start option")].map((o) => o.value), e: [...document.querySelectorAll("#prop-arrow-end option")].map((o) => o.value) }));
const markerBefore = await p.evaluate(() => { const e = document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line'); return { s: e.getAttribute("marker-start"), e: e.getAttribute("marker-end") }; });
await p.locator("#prop-arrow-end").selectOption(opts.e.find((v) => v && v !== "triangle_arrow" && v !== "none") || opts.e.at(-1));
await p.locator("#prop-arrow-start").selectOption(opts.s.find((v) => v && v !== "triangle_arrow" && v !== "none") || opts.s.at(-1));
await p.waitForTimeout(80);
const markerPreview = await p.evaluate(() => { const e = document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line'); return { s: e.getAttribute("marker-start"), e: e.getAttribute("marker-end") }; });
await p.locator("#prop-cancel").click(); await p.waitForTimeout(100);
const afterCancel = await p.evaluate(() => { const n = BR.data.get("c"), e = document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line');
  return { s: n.connector.arrow_style_start || null, e: n.connector.arrow_style, markerS: e.getAttribute("marker-start"), markerE: e.getAttribute("marker-end") }; });
await p.evaluate(() => { BR.canvas.selectOnly("c"); BR.ui.showToolbarForSelection(); BR.render.draw(); });
await p.locator('#node-toolbar [data-action=edit]').click(); await p.waitForTimeout(80);
await p.locator("#prop-arrow-end").selectOption(opts.e.find((v) => v && v !== "triangle_arrow" && v !== "none") || opts.e.at(-1));
await p.locator("#prop-arrow-start").selectOption(opts.s.find((v) => v && v !== "triangle_arrow" && v !== "none") || opts.s.at(-1));
await p.locator("#prop-ok").click(); await p.waitForTimeout(120);
const committed = await p.evaluate(() => { const n = BR.data.get("c"), e = document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line');
  const exp = JSON.parse(BoardReference.exportJSON()).nodes.find((x) => x.id === "c");
  return { s: n.connector.arrow_style_start || null, e: n.connector.arrow_style, markerS: e.getAttribute("marker-start"), markerE: e.getAttribute("marker-end"), expS: exp.connector.arrow_style_start || null, expE: exp.connector.arrow_style }; });
out.s107 = { optionCounts: { s: opts.s.length, e: opts.e.length }, markerBefore, markerPreview, afterCancel, committed,
  pass: opts.s.length > 5 && opts.e.length > 5 && !!markerPreview.s && !!markerPreview.e && JSON.stringify(markerPreview) !== JSON.stringify(markerBefore) && afterCancel.e === "triangle_arrow" && JSON.stringify(afterCancel.markerE) === JSON.stringify(markerBefore.e) && committed.e !== "triangle_arrow" && committed.expE === committed.e && JSON.stringify(committed.markerE) === JSON.stringify(markerPreview.e) && JSON.stringify(committed.markerS) === JSON.stringify(markerPreview.s) };

// S108 外点关闭 / 内点保持 / Esc / 取消回滚
await board([conn]);
await p.evaluate(() => { BR.canvas.selectOnly("c"); BR.ui.showToolbarForSelection(); BR.render.draw(); });
await p.locator('#node-toolbar [data-action=edit]').click(); await p.waitForTimeout(80);
const dlgBox = await p.evaluate(() => { const d = document.querySelector("#prop-dialog").getBoundingClientRect(); return { x: d.x, y: d.y, w: d.width, h: d.height }; });
await p.mouse.click(dlgBox.x + dlgBox.w / 2, dlgBox.y + dlgBox.h / 2); await p.waitForTimeout(60);
const stillOpenInside = await p.evaluate(() => document.querySelector("#prop-dialog").open);
await clickWorld(900, 550);
const closedOutside = await p.evaluate(() => !document.querySelector("#prop-dialog").open);
await p.evaluate(() => { BR.canvas.selectOnly("c"); BR.ui.showToolbarForSelection(); BR.render.draw(); });
await p.locator('#node-toolbar [data-action=edit]').click(); await p.waitForTimeout(80);
await p.locator("#prop-fill").fill("#123456"); await p.keyboard.press("Escape"); await p.waitForTimeout(80);
const escClosed = await p.evaluate(() => !document.querySelector("#prop-dialog").open);
const fillAfterEsc = await p.evaluate(() => BR.data.get("c").style?.fill_color || null);
out.s108 = { stillOpenInside, closedOutside, escClosed, fillAfterEsc,
  pass: stillOpenInside && closedOutside && escClosed && fillAfterEsc !== "#123456" };
console.log(JSON.stringify({ probe: "task-185-text-arrow-outside", out }, null, 2));
await browser.close();
