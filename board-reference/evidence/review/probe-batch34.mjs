/* task-174 独立复验：V20 四类候选 × armed/pending/hand 三状态，只读 DOM 属性。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const board = (p) => p.evaluate(() => {
  const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
  const cn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: { position: s }, end: { position: e }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_v20p", title: "v20p" }, nodes: [mk("A", 100, 200, 120, 80), mk("B", 500, 200, 120, 80), mk("S", 100, 420, 300, 160),
    cn("h", { x: 100, y: 300 }, { x: 700, y: 300 }), cn("ep", { x: 650, y: 500 }, { x: 650, y: 400 }), cn("c1", { x: 100, y: 600 }, { x: 700, y: 600 })] });
  BR.data.get("S").type = "section"; BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw();
});
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const mark = (p) => p.evaluate(() => { const m = [...document.querySelectorAll("#cvn-temp .snap-mark")].pop(); if (!m) return null;
  return { cls: m.getAttribute("class"), kind: m.dataset.kind || null, target: m.dataset.targetId || null, side: m.dataset.side || null, u: m.dataset.u || null, x: +m.dataset.x, y: +m.dataset.y, halo: !!document.querySelector("#cvn-temp .snap-halo"), count: document.querySelectorAll("#cvn-temp .snap-mark").length }; });
const moveTo = async (p, q) => { const c = await client(p, q.x, q.y); await p.mouse.move(c.x, c.y); await p.waitForTimeout(60); };
const candidates = {
  element: { x: 620, y: 240 },
  segment: { x: 400, y: 300 },
  endpoint: { x: 650, y: 400 },
  section: { x: 250, y: 420 }
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  const matrix = {};
  for (const [name, q] of Object.entries(candidates)) {
    const cells = {};
    // armed
    await board(p); await p.locator('.type-row[data-type=connector]').click(); await moveTo(p, q); cells.armed = await mark(p);
    // pending：真实点元素 A 后移到同点
    await p.locator('.node[data-node-id=A]').click(); await moveTo(p, q); cells.pending = await mark(p);
    // hand：真实拖 c1 自由端点到同点，松手前读
    await p.keyboard.press("Escape"); await p.waitForTimeout(60);
    await p.evaluate(() => { BR.canvas.setMode("select"); BR.canvas.selectOnly("c1"); BR.render.draw(); });
    const a = await p.evaluate(() => { const r = document.querySelector('.conn-handle[data-end=end][data-owner=c1]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const b = await client(p, q.x, q.y); await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let i = 1; i <= 12; i++) await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12);
    await p.waitForTimeout(60); cells.hand = await mark(p); await p.mouse.up();
    const states = [cells.armed, cells.pending, cells.hand];
    matrix[name] = { cells, allPresent: states.every((s) => s && s.count >= 1),
      sameClass: states.every((s) => s && s.cls === states[0].cls), sameKind: states.every((s) => s && s.kind === states[0].kind),
      sameTarget: states.every((s) => s && s.target === states[0].target), sameHalo: states.every((s) => s && s.halo === states[0].halo),
      maxCoordDiff: states.every((s) => s) ? +Math.max(...states.map((s) => Math.hypot(s.x - states[0].x, s.y - states[0].y))).toFixed(2) : Infinity };
  }
  out.v20 = { matrix, pass: Object.values(matrix).every((r) => r.allPresent && r.sameClass && r.sameKind && r.sameTarget && r.sameHalo && r.maxCoordDiff <= .5) };
  console.log(JSON.stringify({ probe: "task-174-v20-dom-matrix", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
