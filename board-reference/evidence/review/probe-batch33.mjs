/* task-171 独立复验：S103 pending 段预览 + armed/pending/hand 三路径高亮一致性。只读 DOM。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const parse = (d) => [...String(d || "").matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
const board = (p) => p.evaluate(() => {
  const mk = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 120, height: 80, z_index: 1, text: { text: id }, style: {} });
  const cn = (id, y) => ({ id, type: "connector", z_index: 2, connector: { start: { position: { x: 100, y } }, end: { position: { x: 700, y } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_103", title: "103" }, nodes: [mk("S", 100, 200), mk("T", 400, 100), cn("h", 500), cn("c", 300)] });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw();
});
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const mark = (p) => p.evaluate(() => { const m = [...document.querySelectorAll("#cvn-temp .snap-mark")].pop(), h = document.querySelector("#cvn-temp .snap-halo");
  if (!m) return null; return { cls: m.getAttribute("class"), cx: +m.getAttribute("cx"), cy: +m.getAttribute("cy"), halo: h ? h.getAttribute("class") || "halo" : null, count: document.querySelectorAll("#cvn-temp .snap-mark").length }; });
const distTo = (q, pts) => { let b = 1e9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], z = pts[i], dx = z.x - a.x, dy = z.y - a.y, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / l)); b = Math.min(b, Math.hypot(q.x - a.x - dx * t, q.y - a.y - dy * t)); } return b; };
const moveTo = async (p, x, y) => { const c = await client(p, x, y); await p.mouse.move(c.x, c.y); await p.waitForTimeout(60); };
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  const hostD = async () => p.evaluate(() => document.querySelector('#layer-connectors g[data-node-id=h] path.connector-line').getAttribute("d"));
  const target = { x: 400, y: 500 };
  // armed
  await board(p); await p.locator('.type-row[data-type=connector]').click(); await moveTo(p, target.x, target.y);
  const armed = await mark(p);
  // pending：点元素 S 后移到同一点
  await p.locator('.node[data-node-id=S]').click(); await moveTo(p, target.x, target.y);
  const pending = await mark(p);
  // hand：拖 c 线端点到同一点附近，松手前采样
  await p.keyboard.press("Escape");
  await p.evaluate(() => { BR.canvas.setMode("select"); BR.canvas.selectOnly("c"); BR.render.draw(); });
  const a = await p.evaluate(() => { const r = document.querySelector('.conn-handle[data-end=end][data-owner=c]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const b = await client(p, target.x, target.y);
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12);
  await p.waitForTimeout(60); const hand = await mark(p); await p.mouse.up(); await p.waitForTimeout(60);
  const threePaths = { armed, pending, hand,
    sameClass: !!armed && !!pending && !!hand && armed.cls === pending.cls && pending.cls === hand.cls,
    sameHalo: !!armed && !!pending && !!hand && armed.halo === pending.halo && pending.halo === hand.halo,
    sameCoord: !!armed && !!pending && !!hand && Math.abs(armed.cx - pending.cx) <= 1 && Math.abs(armed.cy - pending.cy) <= 1 && Math.abs(pending.cx - hand.cx) <= 1 && Math.abs(pending.cy - hand.cy) <= 1 };
  // pending 点击段完成 seg_ref + 实心交点
  await board(p); await p.locator('.type-row[data-type=connector]').click(); await p.locator('.node[data-node-id=S]').click(); await moveTo(p, target.x, target.y);
  const previewPending = await mark(p);
  const c2 = await client(p, target.x, target.y); await p.mouse.click(c2.x, c2.y); await p.waitForTimeout(80);
  const completion = await p.evaluate(() => { const cs = BR.data.board.nodes.filter((n) => n.type === "connector"), n = cs.at(-1);
    const solid = [...document.querySelectorAll("#stage .cross-mark.solid")].map((m) => ({ x: +m.dataset.x, y: +m.dataset.y }));
    return { ref: n.connector.end.seg_ref || null, solid, count: cs.length }; });
  const hostPts = parse(await hostD());
  out.s103 = { threePaths, previewPending, completion, previewOnHost: previewPending ? +distTo({ x: previewPending.cx, y: previewPending.cy }, hostPts).toFixed(2) : Infinity,
    pass: threePaths.sameClass && threePaths.sameHalo && threePaths.sameCoord && !!previewPending && previewPending.count === 1 && distTo({ x: previewPending.cx, y: previewPending.cy }, hostPts) < 2 &&
      completion.count === 3 && completion.ref?.connector_id === "h" && completion.solid.some((q) => Math.hypot(q.x - target.x, q.y - target.y) < 2) };
  console.log(JSON.stringify({ probe: "task-171-s103-three-paths", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
