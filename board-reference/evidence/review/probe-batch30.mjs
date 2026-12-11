/* task-164 独立复验：S97 自环 / S98 段距 / S99 避障 / S100 绑定端点一致性。只读 DOM d + 端点数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const parse = (d) => [...String(d || "").matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
const board = (p, nodes) => p.evaluate((nodes) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); }, nodes);
const node = (id, x, y, w = 120, h = 80) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
const ln = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
const domD = (p, id) => p.evaluate((id) => document.querySelector(`#layer-connectors g[data-node-id="${id}"] path.connector-line`)?.getAttribute("d") || "", id);
const allPaths = (p) => p.evaluate(() => [...document.querySelectorAll("#layer-connectors g path.connector-line")].map((e) => e.getAttribute("d")));
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const clickWorld = async (p, x, y) => { const c = await client(p, x, y); await p.mouse.click(c.x, c.y); await p.waitForTimeout(40); };
const dragHandle = async (p, owner, target) => {
  const a = await p.evaluate((o) => { const r = document.querySelector(`.conn-handle[data-end=end][data-owner="${o}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, owner);
  const b = await client(p, target[0], target[1]); await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12); await p.waitForTimeout(20); }
  await p.mouse.up(); await p.waitForTimeout(60);
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S97 自环
  await board(p, [node("A", 300, 250, 180, 100)]);
  await p.locator('.type-row[data-type=connector]').click();
  await p.locator('.node[data-node-id=A]').click();
  await p.locator('.node[data-node-id=A]').click();
  const loop = await p.evaluate(() => { const cs = BR.data.board.nodes.filter((n) => n.type === "connector"); const c = cs[0];
    const d = document.querySelector(`#layer-connectors g[data-node-id="${c.id}"] path.connector-line`).getAttribute("d");
    return { count: cs.length, s: c.connector.start.attached_object, e: c.connector.end.attached_object, d, L: (d.match(/L/g) || []).length }; });
  const beforeD = loop.d;
  await p.evaluate(() => { BR.canvas.setMode("select"); BR.canvas.selectOnly("A"); BR.render.draw(); });
  const from = await client(p, 390, 275), to = await client(p, 500, 380);
  await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(60);
  const afterD = await p.evaluate(() => { const c = BR.data.board.nodes.find((n) => n.type === "connector"); return document.querySelector(`#layer-connectors g[data-node-id="${c.id}"] path.connector-line`).getAttribute("d"); });
  await p.evaluate(() => BR.canvas.selectOnly("A")); await p.keyboard.press("Delete"); await p.waitForTimeout(60);
  const afterDel = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").length);
  out.selfLoop = { count: loop.count, sides: [loop.s.snap_to, loop.e.snap_to], positions: [loop.s.position, loop.e.position], L: loop.L, visibleChanged: beforeD !== afterD, afterDelete: afterDel,
    pass: loop.count === 1 && loop.s.id === "A" && loop.e.id === "A" && (loop.s.snap_to !== loop.e.snap_to || Math.abs(loop.s.position - loop.e.position) >= .12) && loop.L >= 3 && beforeD !== afterD && afterDel === 0 };

  // B) S98 段最小间距（DOM d 解析）
  await board(p, [node("A", 100, 200), node("B", 700, 200), node("C", 100, 500), node("D", 700, 500),
    ln("c1", { attached_object: { id: "A", snap_to: "right", position: .3 } }, { attached_object: { id: "B", snap_to: "left", position: .3 } }),
    ln("c2", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } }),
    ln("c3", { attached_object: { id: "A", snap_to: "right", position: .7 } }, { attached_object: { id: "B", snap_to: "left", position: .7 } }),
    ln("c4", { attached_object: { id: "C", snap_to: "right", position: .5 } }, { attached_object: { id: "D", snap_to: "left", position: .5 } })]);
  const minGap = (paths) => { const segs = []; paths.forEach((d) => { const pts = parse(d); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (Math.hypot(b.x - a.x, b.y - a.y) > 1 && Math.abs(a.y - b.y) < .75) segs.push({ a, b }); } });
    let min = 1e9; for (let i = 0; i < segs.length; i++) for (let j = i + 1; j < segs.length; j++) { const a = segs[i], b = segs[j];
      const shared = [a.a, a.b].some((q) => [b.a, b.b].some((z) => Math.hypot(q.x - z.x, q.y - z.y) < .75)); if (shared) continue;
      const ov = Math.min(Math.max(a.a.x, a.b.x), Math.max(b.a.x, b.b.x)) - Math.max(Math.min(a.a.x, a.b.x), Math.min(b.a.x, b.b.x));
      if (ov > .5) min = Math.min(min, Math.abs(a.a.y - b.a.y)); } return min; };
  const gap0 = minGap(await allPaths(p));
  const bFrom = await client(p, 760, 240), bTo = await client(p, 850, 330);
  await p.mouse.move(bFrom.x, bFrom.y); await p.mouse.down(); await p.mouse.move(bTo.x, bTo.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(60);
  const gap1 = minGap(await allPaths(p));
  out.minGap = { before: +gap0.toFixed(2), afterMove: +gap1.toFixed(2), pass: gap0 >= 8 && gap1 >= 8 };

  // C) S99 避障（逐帧 DOM d）
  await board(p, [node("A", 100, 200), node("B", 700, 200), node("C", 350, 140, 200, 140), node("D", 300, 520, 150, 100)]);
  await p.evaluate(() => BR.canvas.selectOnly("A"));
  const start = await client(p, 220, 240), end = await client(p, 760, 240);
  await p.mouse.move(start.x, start.y); await p.mouse.down(); await p.mouse.move(end.x, end.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(60);
  const frames = [];
  const cf = await client(p, 450, 210), ct = await client(p, 450, 400);
  await p.evaluate(() => BR.canvas.selectOnly("C")); await p.mouse.move(cf.x, cf.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(cf.x + (ct.x - cf.x) * i / 12, cf.y + (ct.y - cf.y) * i / 12); frames.push(await allPaths(p)); }
  await p.mouse.up(); await p.waitForTimeout(60);
  const badFrames = frames.map((paths) => { let bad = 0; paths.forEach((d) => { const pts = parse(d); for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i];
    for (const o of [{ x: 350, y: 140, w: 200, h: 140 }, { x: 300, y: 520, w: 150, h: 100 }, { x: 100, y: 200, w: 120, h: 80 }, { x: 700, y: 200, w: 120, h: 80 }]) {
      if (Math.abs(a.y - b.y) < 1 && a.y > o.y + 1 && a.y < o.y + o.h - 1 && Math.min(Math.max(a.x, b.x), o.x + o.w - 1) - Math.max(Math.min(a.x, b.x), o.x + 1) > 1) bad++;
      if (Math.abs(a.x - b.x) < 1 && a.x > o.x + 1 && a.x < o.x + o.w - 1 && Math.min(Math.max(a.y, b.y), o.y + o.h - 1) - Math.max(Math.min(a.y, b.y), o.y + 1) > 1) bad++; } } }); return bad; });
  out.avoidance = { frames: frames.length, badFrameCount: badFrames.filter((n) => n > 0).length, maxHits: Math.max(...badFrames), pass: frames.length === 12 && badFrames.every((n) => n === 0) };

  // D) S100 绑定端点与可见 d 同源
  await board(p, [node("A", 100, 200), node("B", 700, 200), node("C", 100, 420), node("D", 700, 420),
    ln("host", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } }),
    ln("child", { attached_object: { id: "C", snap_to: "right", position: .5 } }, { attached_object: { id: "D", snap_to: "left", position: .5 } })]);
  await p.evaluate(() => BR.canvas.selectOnly("child")); await p.evaluate(() => BR.render.draw());
  await dragHandle(p, "child", [400, 240]);
  const s100 = await p.evaluate(() => { const c = BR.data.get("child"), h = BR.data.get("host");
    const cd = document.querySelector('#layer-connectors g[data-node-id=child] path.connector-line').getAttribute("d");
    const hd = document.querySelector('#layer-connectors g[data-node-id=host] path.connector-line').getAttribute("d");
    const marks = [...document.querySelectorAll("#stage .cross-mark")].map((m) => ({ k: m.dataset.cross, x: +m.dataset.x, y: +m.dataset.y }));
    return { ref: c.connector.end.seg_ref, cd, hd, marks }; });
  const cp = parse(s100.cd).at(-1), hp = parse(s100.hd);
  const dist = (q, pts) => { let b = 1e9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], z = pts[i], dx = z.x - a.x, dy = z.y - a.y, l = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / l)); b = Math.min(b, Math.hypot(q.x - a.x - dx * t, q.y - a.y - dy * t)); } return b; };
  out.s100 = { ref: s100.ref, endpoint: cp, distToHostVisible: +dist(cp, hp).toFixed(2), marks: s100.marks,
    pass: !!s100.ref && s100.ref.connector_id === "host" && dist(cp, hp) < 2 && s100.marks.some((m) => m.k === "solid" && Math.abs(m.x - cp.x) < 2 && Math.abs(m.y - cp.y) < 2) };

  console.log(JSON.stringify({ probe: "task-164-selfloop-gap-avoid-consistency", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
