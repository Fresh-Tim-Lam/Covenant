/* task-174 回归：S83 预览末帧=提交静态端点；S88 主渲染剔除被拖线、松手无残留。只读 DOM。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const dom = () => p.evaluate(() => { const main = document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line'); const path = main || document.querySelector('#cvn-temp path');
  const m = path?.getAttribute("d")?.match(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g) || [];
  const pts = m.map((s) => { const q = s.match(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/); return { x: +q[1], y: +q[2] }; });
  return { d: path?.getAttribute("d") || "", end: pts.at(-1) || null, mainPaths: document.querySelectorAll('#layer-connectors path.connector-line').length, tempPaths: document.querySelectorAll('#cvn-temp path').length }; });
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
await p.evaluate(() => {
  const mk = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 120, height: 80, z_index: 1, text: { text: id }, style: {} });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [mk("A", 100, 200), mk("B", 700, 200), mk("O", 350, 350),
    { id: "c", type: "connector", z_index: 2, connector: { start: { attached_object: { id: "A", snap_to: "right", position: .5 } }, end: { attached_object: { id: "B", snap_to: "left", position: .5 } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" }] });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.canvas.selectOnly("c"); BR.render.draw();
});
const a = await p.evaluate(() => { const r = document.querySelector('.conn-handle[data-end=end][data-owner=c]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const b = await client(500, 480);
const frames = [];
await p.mouse.move(a.x, a.y); await p.mouse.down();
for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12); await p.waitForTimeout(20); frames.push(await dom()); }
const last = frames.at(-1); await p.mouse.up(); await p.waitForTimeout(80);
const committed = await dom();
const distinct = new Set(frames.map((f) => f.d)).size;
out.s83s88 = { frames: frames.length, distinct, lastEnd: last.end, committedEnd: committed.end,
  endJump: last.end && committed.end ? +Math.hypot(last.end.x - committed.end.x, last.end.y - committed.end.y).toFixed(2) : Infinity,
  maxTempDuringDrag: Math.max(...frames.map((f) => f.tempPaths)), tempAfter: committed.tempPaths, mainPaths: committed.mainPaths,
  pass: frames.length === 12 && distinct >= 3 && Math.hypot((last.end?.x || 0) - (committed.end?.x || 0), (last.end?.y || 0) - (committed.end?.y || 0)) < 2 && Math.max(...frames.map((f) => f.tempPaths)) <= 1 && committed.tempPaths === 0 && committed.mainPaths === 1 };
// S103 快速回归
await p.evaluate(() => { const mk = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 120, height: 80, z_index: 1, text: { text: id }, style: {} });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb2", title: "wb2" }, nodes: [mk("S", 100, 200), mk("T", 400, 100), { id: "h", type: "connector", z_index: 2, connector: { start: { position: { x: 100, y: 500 } }, end: { position: { x: 700, y: 500 } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" }] }); BR.render.draw(); });
await p.evaluate(() => { BR.canvas.setMode("select"); BR.render.draw(); }); await p.waitForTimeout(80);
await p.locator('.type-row[data-type=connector]').click(); await p.waitForTimeout(80); await p.locator('.node[data-node-id=S]').click(); await p.waitForTimeout(80);
const c2 = await client(400, 500); await p.mouse.move(c2.x - 40, c2.y); await p.mouse.move(c2.x, c2.y); await p.waitForTimeout(100);
const preview = await p.evaluate(() => { const m = [...document.querySelectorAll("#cvn-temp .snap-mark")].pop(); return m ? { kind: m.dataset.kind, x: +m.dataset.x, y: +m.dataset.y } : null; });
await p.mouse.click(c2.x, c2.y); await p.waitForTimeout(80);
const completion = await p.evaluate(() => { const cs = BR.data.board.nodes.filter((n) => n.type === "connector"), n = cs.at(-1);
  return { ref: n.connector.end.seg_ref || null, solid: [...document.querySelectorAll("#stage .cross-mark.solid")].map((m) => ({ x: +m.dataset.x, y: +m.dataset.y })) }; });
out.s103 = { preview, completion, pass: preview?.kind === "segment" && preview.x === 400 && preview.y === 500 && completion.ref?.connector_id === "h" && completion.solid.some((q) => q.x === 400 && q.y === 500) };
console.log(JSON.stringify({ probe: "task-174-s83s88-s103", out }, null, 2));
await browser.close();
