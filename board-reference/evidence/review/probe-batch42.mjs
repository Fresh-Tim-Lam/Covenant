/* task-188 独立复验：12 类形状抽样（四组）+ S137 边界锚定 + 工具栏计数。只读 DOM/SVG + 数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const shapes = [
  ["rect", "基础"], ["heart", "基础"], ["shield", "基础"],
  ["arrow_right", "箭头"], ["double_arrow", "箭头"], ["chevron", "箭头"],
  ["plus", "符号"], ["check", "符号"], ["question", "符号"],
  ["speech_bubble", "内容"], ["cylinder", "内容"], ["cloud", "内容"]
];
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const clickWorld = async (x, y) => { const c = await client(x, y); await p.mouse.click(c.x, c.y); await p.waitForTimeout(50); };
out.toolbarRows = await p.evaluate(() => document.querySelectorAll(".type-row").length);
const sampled = {};
for (const [type, group] of shapes) {
  await p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [] }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); });
  const row = p.locator(`.type-row[data-shape=${type}]`);
  if (await row.count() === 0) { sampled[type] = { group, pass: false, reason: "toolbar row missing" }; continue; }
  await row.click(); await p.waitForTimeout(60); await clickWorld(200, 200); await clickWorld(400, 300); await p.waitForTimeout(80);
  const created = await p.evaluate((type) => { const ns = BR.data.board.nodes.filter((n) => n.type === "composite_shape"); const n = ns[0];
    const g = n ? document.querySelector(`.node[data-node-id="${n.id}"]`) : null; const path = g?.querySelector("path");
    return { count: ns.length, shapeType: n?.composite_shape?.type, w: n?.width, h: n?.height, pathLen: path?.getAttribute("d")?.length || 0, visible: !!g && g.getBoundingClientRect().width > 20, id: n?.id }; }, type);
  let edit = null;
  if (created.id) { const dc = await client(300, 250); await p.mouse.dblclick(dc.x, dc.y); await p.waitForTimeout(80);
    const which = await p.evaluate(() => document.querySelector("#text-dialog")?.open ? "text" : document.querySelector("#prop-dialog")?.open ? "prop" : null);
    if (which === "text") { await p.locator("#text-input").fill("测试"); await p.locator("#text-save").click(); }
    else if (which === "prop") { await p.locator("#prop-text").fill("测试"); await p.locator("#prop-ok").click(); }
    await p.waitForTimeout(80); edit = await p.evaluate((id) => BR.data.get(id).text?.text || null, created.id); }
  if (created.id) { await p.evaluate((id) => { BR.canvas.setMode("select"); BR.canvas.selectOnly(id); BR.render.draw(); }, created.id); await p.keyboard.press("Delete"); await p.waitForTimeout(60); }
  const afterDel = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "composite_shape").length);
  sampled[type] = { group, created, edit, afterDel, pass: created.count === 1 && created.shapeType === type && created.pathLen > 10 && created.visible && created.w > 0 && created.h > 0 && edit === "测试" && afterDel === 0 };
}
out.sampled = sampled;
out.sampledPass = Object.values(sampled).filter((r) => r.pass).length;

// S137 边界锚定：8 个形状右侧 .3 锚点
const types8 = ["triangle", "diamond", "hexagon", "pentagon", "star", "parallelogram", "trapezoid", "cross"];
const nodes = types8.map((t, i) => ({ id: "s" + i, type: "composite_shape", composite_shape: { type: t }, x: 120 + (i % 4) * 300, y: 120 + Math.floor(i / 4) * 220, width: 150, height: 110, z_index: 1, text: { text: t }, style: {} }));
const B = { id: "B", type: "composite_shape", composite_shape: { type: "rect" }, x: 1200, y: 300, width: 60, height: 40, z_index: 1, text: { text: "B" }, style: {} };
nodes.push(B);
types8.forEach((t, i) => nodes.push({ id: "k" + i, type: "connector", z_index: 2, connector: { start: { attached_object: { id: "s" + i, snap_to: "right", position: .3 } }, end: { attached_object: { id: "B", snap_to: "left", position: .5 } }, shape: "straight", arrow_style: "none", turning_point: [] }, flow: "straight", arrow: "none" }));
await p.evaluate((nodes) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb137", title: "137" }, nodes }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); }, nodes);
const anchors = await p.evaluate((types8) => types8.map((t, i) => {
  const n = BR.data.get("s" + i), path = document.querySelector(`#layer-connectors g[data-node-id="k${i}"] path.connector-line`);
  const d = path?.getAttribute("d") || "", m = [...d.matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((x) => ({ x: +x[1], y: +x[2] }));
  return { type: t, start: m[0] || null, bboxAnchor: { x: n.x + n.width, y: n.y + n.height * .3 } }; }), types8);
out.s137 = { anchors, pass: anchors.every((a) => a.start && Math.hypot(a.start.x - a.bboxAnchor.x, a.start.y - a.bboxAnchor.y) > 2) };
console.log(JSON.stringify({ probe: "task-188-shapes", out }, null, 2));
await browser.close();
