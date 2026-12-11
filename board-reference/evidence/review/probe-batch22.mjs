/* task-140 独立复验：起点预览/从线起点/端拖实时路由/嵌套吸附/重叠/排除自身。真实事件+自读几何。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const mk = (id, x, y, w = 120, h = 100, z = 1) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: z, text: { text: id }, style: {} });
const conn = (id, s, e, t = []) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: t }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
const P = (x, y) => ({ position: { x, y } });
const board = (p, nodes, scale = 1, tx = 0, ty = 0, mode) => p.evaluate(({ nodes, scale, tx, ty, mode }) => {
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes });
  BR.canvas.view.state.scale = scale; BR.canvas.view.state.tx = tx; BR.canvas.view.state.ty = ty; BR.render.draw();
  if (mode) BR.canvas.setMode(mode);
}, { nodes, scale, tx, ty, mode });
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const move = async (p, x, y) => { const c = await client(p, x, y); await p.mouse.move(c.x, c.y); await p.waitForTimeout(40); };
const click = async (p, x, y) => { const c = await client(p, x, y); await p.mouse.click(c.x, c.y); await p.waitForTimeout(50); };
const markCount = (p) => p.evaluate(() => document.querySelectorAll("#cvn-temp .snap-mark").length);
const handle = (p, end) => p.evaluate((end) => { const e = document.querySelector(`.conn-handle[data-end=${end}]`); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, end);
const geo = (p, id) => p.evaluate((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board), id);
const ortho = (pts) => pts.every((q, i) => i === 0 || Math.abs(q.x - pts[i - 1].x) < 1 || Math.abs(q.y - pts[i - 1].y) < 1);
const hitBox = (pts, b) => pts.some((q, i) => { if (i === 0) return false; const a = pts[i - 1];
  return (Math.abs(a.y - q.y) < 1 && a.y > b.y + 1 && a.y < b.y + b.height - 1 && Math.min(Math.max(a.x, q.x), b.x + b.width - 1) - Math.max(Math.min(a.x, q.x), b.x + 1) > 1) ||
    (Math.abs(a.x - q.x) < 1 && a.x > b.x + 1 && a.x < b.x + b.width - 1 && Math.min(Math.max(a.y, q.y), b.y + b.height - 1) - Math.max(Math.min(a.y, q.y), b.y + 1) > 1); });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S81 起点预览
  await board(p, [mk("A", 300, 300), conn("c2", P(100, 600), P(700, 600))], 1, 0, 0, "connector");
  await move(p, 295, 350); const m1 = await markCount(p);
  await move(p, 400, 605); const m2 = await markCount(p);
  await move(p, 800, 200); const m3 = await markCount(p);
  await board(p, [mk("A", 300, 300), conn("c2", P(100, 600), P(700, 600))], 2, -500, -500, "connector");
  await move(p, 295, 350); const m4 = await markCount(p);
  out.startPreview = { m1, m2, m3, m4, pass: m1 === 1 && m2 === 1 && m3 === 0 && m4 === 1 };

  // B) S82 从线起端点
  await board(p, [mk("A", 300, 200), mk("O", 500, 400), conn("c2", P(100, 600), P(700, 600))], 1, 0, 0, "connector");
  await click(p, 400, 600);
  const pending = await p.evaluate(() => BR.connectorTool.isPending() && BR.connectorTool.state() === "pending");
  await move(p, 360, 250); const preview = await p.evaluate(() => !!document.querySelector("#cvn-temp .route-preview"));
  await click(p, 360, 250);
  const after82 = await p.evaluate(() => {
    const cs = BR.data.board.nodes.filter((n) => n.type === "connector"), n = cs.at(-1), g = BR.render.connectorGeometry(n, BR.data.board);
    const t = BR.data.get("c2").connector.turning_point || [], o = BR.data.worldOf(BR.data.get("O"));
    const solid = [...document.querySelectorAll("#stage .cross-mark")].some((m) => m.dataset.cross === "solid" && Math.abs(+m.dataset.x - 400) < 1 && Math.abs(+m.dataset.y - 600) < 1);
    const j = [...document.querySelectorAll("#stage .junction-mark")].some((m) => +m.dataset.count >= 2);
    return { count: cs.length, start: n.connector.start.position, tp: t, solid, junction: j, pts: g.points, o };
  });
  out.startFromLine = { pending, preview, ...after82, orthogonal: ortho(after82.pts), hitsO: hitBox(after82.pts, after82.o),
    pass: pending && preview && after82.count === 2 && Math.abs(after82.start.x - 400) < 2 && Math.abs(after82.start.y - 600) < 2 &&
      after82.tp.some((q) => Math.hypot(q.x - 400, q.y - 600) < 2) && after82.solid && after82.junction && ortho(after82.pts) && !hitBox(after82.pts, after82.o) };

  // C) S83 逐帧实时路由（1x + 2x）
  const live = async (scale, tx, ty, from, target, obstacle) => {
    await board(p, [mk("A", 100, 200), mk("B", 650, 200), mk("O", 350, 350), conn("c1", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } })], scale, tx, ty);
    await p.evaluate(() => { const c = BR.data.board.nodes.find((n) => n.type === "connector"); BR.canvas.selectOnly(c.id); BR.render.draw(); });
    const a = await handle(p, "end"), b = await client(p, target[0], target[1]);
    const frames = [];
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let i = 1; i <= 10; i++) {
      await p.mouse.move(a.x + (b.x - a.x) * i / 10, a.y + (b.y - a.y) * i / 10);
      frames.push(await geo(p, "c1"));
    }
    const last = frames.at(-1); await p.mouse.up(); await p.waitForTimeout(60);
    const final = await geo(p, "c1");
    return { frames: frames.length, uniqueD: new Set(frames.map((f) => f.d)).size, badOrtho: frames.filter((f) => !ortho(f.points)).length,
      badHit: frames.filter((f) => hitBox(f.points, obstacle)).length, noJump: final.d === last.d };
  };
  const r1 = await live(1, 0, 0, null, [500, 480], { x: 350, y: 350, width: 120, height: 100 });
  const r2 = await live(2, -300, -300, null, [450, 450], { x: 350, y: 350, width: 120, height: 100 });
  out.liveRoute = { at1x: r1, at2x: r2,
    pass: [r1, r2].every((r) => r.frames >= 6 && r.uniqueD >= 3 && r.badOrtho === 0 && r.badHit === 0 && r.noJump) };

  // D) S84 嵌套三层真实拖拽吸附
  await board(p, [mk("A", 100, 100, 600, 600, 1), mk("B", 200, 200, 400, 400, 2), mk("C", 300, 300, 200, 200, 3), conn("c1", P(50, 50), P(50, 150))]);
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const snapTo = async (x, y, sx = 50, sy = 150, reset = true) => {
    if (reset) await p.evaluate(({ sx, sy }) => { const c = BR.data.get("c1"); c.connector.end = { position: { x: sx, y: sy } }; BR.render.draw(); BR.canvas.selectOnly("c1"); BR.render.draw(); }, { sx, sy });
    const a = await handle(p, "end"), b = await client(p, x, y);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12); await p.waitForTimeout(30); }
    await p.mouse.up(); await p.waitForTimeout(60);
    const r = await p.evaluate(() => ({ att: BR.data.get("c1").connector.end.attached_object?.id || null, free: BR.data.get("c1").connector.end.position || null }));
    console.error("SNAPTO", x, y, JSON.stringify(r)); return r.att; };
  const nestedBoard = () => board(p, [mk("Z", 0, 600, 60, 60, 1), mk("A", 100, 100, 600, 600, 1), mk("B", 200, 200, 400, 400, 2), mk("C", 300, 300, 200, 200, 3),
    conn("c1", P(50, 50), { attached_object: { id: "Z", snap_to: "top", position: .5 } })]);
  nestedBoard(); await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const sC = await snapTo(400, 400, 30, 630, false);
  nestedBoard(); await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const sB = await snapTo(250, 250, 30, 630, false);
  nestedBoard(); await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const sA = await snapTo(150, 150, 30, 630, false);
  out.nested = { C: sC, B: sB, A: sA, pass: sC === "C" && sB === "B" && sA === "A" };

  // E) S85 重叠范围真实拖拽
  await board(p, [mk("E1", 300, 300, 200, 200, 1), mk("E2", 450, 350, 200, 200, 9), mk("E3", 700, 300, 100, 100, 1), mk("E4", 815, 300, 100, 100, 1), conn("c1", P(50, 50), P(50, 150))]);
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const overlapBoard = () => board(p, [mk("E1", 300, 300, 200, 200, 1), mk("E2", 450, 350, 200, 200, 9), mk("E3", 700, 300, 100, 100, 1), mk("E4", 815, 300, 100, 100, 1), conn("c1", P(50, 50), P(50, 150))]);
  overlapBoard(); await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const o1 = await snapTo(470, 450, 450, 450);
  overlapBoard(); await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const o2 = await snapTo(320, 400, 310, 400);
  overlapBoard(); await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const o3 = await snapTo(757.5, 350, 750, 350);
  out.overlap = { zHigh: o1, onlyE1: o2, nearE3: o3, pass: o1 === "E2" && o2 === "E1" && o3 === "E3" };

  // F) S86 排除自身（真实拖端点靠近各自元素不应吸附到自身两端）
  await board(p, [mk("A", 100, 200), mk("B", 600, 200), conn("c1", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } })]);
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const selfStart = await p.evaluate(() => BR.data.get("c1").connector.start.attached_object.id);
  const nearA = await snapTo(160, 250);
  out.excludeSelf = { originalStart: selfStart, afterNearA: nearA, pass: selfStart === "A" && nearA !== "A" };
  // G) S86 防抖：真实拖拽 E1 → E2 切换
  await board(p, [mk("E1", 300, 200, 100, 100), mk("E2", 404, 200, 100, 100), conn("c1", P(50, 550), P(50, 650))], 1, 0, -150);
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const d1 = await snapTo(402, 250, 50, 650, false);
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const d2 = await snapTo(406, 250, 50, 650, false);
  out.debounce = { first: d1, second: d2, pass: d1 === "E1" && d2 === "E2" };
  console.log(JSON.stringify({ probe: "task-140-six-items", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
