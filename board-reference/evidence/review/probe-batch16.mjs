/* task-122 独立复验：junction 吸附/拖动/分流/穿越不吸附（真实事件 + 自读端点坐标）。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const setup = (p, nodes) => p.evaluate((nodes) => {
  const conn = (n) => ({ id: n.id, type: "connector", z_index: n.z || 2, connector: { start: n.s, end: n.e }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_j", title: "junction probe" }, nodes: nodes.map((n) => (n.s && n.e ? conn(n) : n)) });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw();
}, nodes);
const wc = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); return { x: r.left + x * BR.canvas.view.state.scale + BR.canvas.view.state.tx, y: r.top + y * BR.canvas.view.state.scale + BR.canvas.view.state.ty }; }, { x, y });
const pos = (p, id, end) => p.evaluate(({ id, end }) => { const rec = BR.data.get(id).connector[end]; return rec.position ? { x: rec.position.x, y: rec.position.y, attached: false } : { x: rec.attached_object.id, y: rec.attached_object.snap_to, attached: true }; }, { id, end });
const jm = (p) => p.evaluate(() => [...document.querySelectorAll("#stage .junction-mark")].map((m) => { const r = m.getBoundingClientRect(); return { cls: m.getAttribute("class"), count: Number(m.dataset.count), x: Number(m.dataset.x), y: Number(m.dataset.y), fill: m.getAttribute("fill"), r: Number(m.getAttribute("r")), w: +r.width.toFixed(2) }; }));
const crosses = (p) => p.evaluate(() => [...document.querySelectorAll("#stage .cross-mark")].map((m) => ({ kind: m.dataset.cross, x: Number(m.dataset.x), y: Number(m.dataset.y) })));
const dragSel = async (p, selector, targetWorld) => { const el = await p.evaluate((s) => { const e = document.querySelector(s); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, selector); const to = await wc(p, targetWorld[0], targetWorld[1]);
  await p.mouse.move(el.x, el.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(50); };
const P = (x, y) => ({ position: { x, y } });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S54 吸附形成汇聚
  await setup(p, [{ id: "c1", s: P(100, 300), e: P(700, 300) }, { id: "c2", s: P(100, 500), e: P(400, 450) }]);
  await p.evaluate(() => BR.canvas.selectOnly("c2")); await p.evaluate(() => BR.render.draw());
  out.debug54 = await p.evaluate(() => ({ ids: BR.data.board.nodes.map((n) => n.id + ":" + n.type), sel: [...BR.canvas.state.selection], handles: [...document.querySelectorAll("#stage .conn-handle")].map((e) => e.getAttribute("data-owner") + "/" + e.getAttribute("data-end")) }));
  console.error("DEBUG54", JSON.stringify(out.debug54));
  await dragSel(p, '.conn-handle[data-end=end][data-owner=c2]', [704, 300]);
  const e1 = await pos(p, "c1", "end"), e2 = await pos(p, "c2", "end"), j1 = await jm(p);
  // 拖出吸附范围
  await p.evaluate(() => BR.canvas.selectOnly("c2")); await p.evaluate(() => BR.render.draw());
  await dragSel(p, '.conn-handle[data-end=end][data-owner=c2]', [650, 150]);
  const e2far = await pos(p, "c2", "end"), jFar = await jm(p), xFar = await crosses(p);
  out.snap = { c1end: e1, c2end: e2, marks: j1, afterFar: { c2end: e2far, junctions: jFar, crosses: xFar },
    pass: e1.x === 700 && e1.y === 300 && e2.x === 700 && e2.y === 300 && j1.some((m) => m.count === 2 && Math.abs(m.x - 700) < 1 && Math.abs(m.y - 300) < 1 && m.fill && m.fill !== "none" && Math.abs(m.r - 5) < 0.2) &&
      !e2far.attached && e2far.x === 650 && e2far.y === 150 && jFar.length === 0 };

  // B) S55 拖 junction 全部跟随 + 不穿障碍
  await setup(p, [{ id: "c1", s: P(100, 300), e: P(400, 300) }, { id: "c2", s: P(100, 500), e: P(400, 300) },
    { id: "O", type: "composite_shape", composite_shape: { type: "rect" }, x: 450, y: 250, width: 80, height: 80, z_index: 1, text: { text: "O" }, style: {} }]);
  await p.evaluate(() => BR.render.draw());
  const j0 = await jm(p);
  await dragSel(p, "#stage .junction-mark.solid", [600, 400]);
  const a1 = await pos(p, "c1", "end"), a2 = await pos(p, "c2", "end"), j1b = await jm(p);
  const segsOf = async (id) => p.evaluate((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board).points, id);
  const box = await p.evaluate(() => BR.data.worldOf(BR.data.get("O")));
  const hit = (pts) => { let n = 0; for (let i = 1; i < pts.length; i++) { const q = pts[i - 1], z = pts[i];
    if (Math.abs(q.y - z.y) < 0.75 && q.y > box.y + 1 && q.y < box.y + box.height - 1 && Math.min(Math.max(q.x, z.x), box.x + box.width - 1) - Math.max(Math.min(q.x, z.x), box.x + 1) > 1) n++;
    if (Math.abs(q.x - z.x) < 0.75 && q.x > box.x + 1 && q.x < box.x + box.width - 1 && Math.min(Math.max(q.y, z.y), box.y + box.height - 1) - Math.max(Math.min(q.y, z.y), box.y + 1) > 1) n++; } return n; };
  const hitsAfter = (await segsOf("c1")).length ? [hit(await segsOf("c1")), hit(await segsOf("c2"))] : [];
  out.junctionDrag = { initial: j0, c1: a1, c2: a2, after: j1b, obstacleHits: hitsAfter,
    pass: j0.some((m) => m.count === 2) && a1.x === 600 && a1.y === 400 && a2.x === 600 && a2.y === 400 && j1b.some((m) => m.count === 2 && Math.abs(m.x - 600) < 1 && Math.abs(m.y - 400) < 1) && hitsAfter.every((n) => n === 0) };

  // C) S56 分流 count3 → 拖走 → count2 → 消失
  await setup(p, [{ id: "c1", s: P(100, 300), e: P(400, 300) }, { id: "c2", s: P(100, 500), e: P(400, 300) }, { id: "c3", s: P(400, 300), e: P(700, 500) }]);
  await p.evaluate(() => BR.render.draw());
  const n3 = await jm(p);
  await p.evaluate(() => BR.canvas.selectOnly("c2")); await p.evaluate(() => BR.render.draw());
  await dragSel(p, '.conn-handle[data-end=end][data-owner=c2]', [550, 550]);
  const n2 = await jm(p);
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  await dragSel(p, '.conn-handle[data-end=end][data-owner=c1]', [200, 600]);
  const n1 = await jm(p), c3s = await pos(p, "c3", "start");
  out.splitDetach = { count3: n3.map((m) => m.count), count2: n2.map((m) => m.count), finalMarks: n1, c3start: c3s,
    pass: n3.some((m) => m.count === 3) && n2.some((m) => m.count === 2 && Math.abs(m.x - 400) < 1 && Math.abs(m.y - 300) < 1) && n1.length === 0 && c3s.x === 400 && c3s.y === 300 };

  // D) S57 穿越不吸附
  await setup(p, [{ id: "c1", s: P(100, 300), e: P(650, 300) }, { id: "c2", s: P(400, 100), e: P(400, 450) }]);
  await p.evaluate(() => BR.canvas.selectOnly("c2")); await p.evaluate(() => BR.render.draw());
  await dragSel(p, '.conn-handle[data-end=end][data-owner=c2]', [400, 550]);
  const farEnd = await pos(p, "c2", "end"), xc = await crosses(p), jc = await jm(p);
  out.crossNoSnap = { end: farEnd, crosses: xc, junctions: jc,
    pass: !farEnd.attached && farEnd.x === 400 && farEnd.y === 550 && jc.length === 0 && xc.some((m) => m.kind === "empty" && Math.abs(m.x - 400) < 1 && Math.abs(m.y - 300) < 1) };
  console.log(JSON.stringify({ probe: "task-122-junction", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
