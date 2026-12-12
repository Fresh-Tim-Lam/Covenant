/* task-167 独立复验：S101 三处垂直插入 / S102 多线同宿主垂直且互不重叠。只读 DOM d + 端点数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const parse = (d) => [...String(d || "").matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
const board = (p) => p.evaluate(() => {
  const mk = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 120, height: 80, z_index: 1, text: { text: id }, style: {} });
  const ln = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  const A = { attached_object: { id: "A", snap_to: "right", position: .5 } }, B = { attached_object: { id: "B", snap_to: "left", position: .5 } };
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes: [mk("A", 100, 500), mk("B", 700, 500), ln("host", A, B),
    ln("k0", { position: { x: 100, y: 180 } }, { position: { x: 700, y: 220 } }),
    ln("k1", { position: { x: 100, y: 270 } }, { position: { x: 700, y: 310 } }),
    ln("k2", { position: { x: 100, y: 360 } }, { position: { x: 700, y: 400 } })] });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw();
});
const domD = (p, id) => p.evaluate((id) => document.querySelector(`#layer-connectors g[data-node-id="${id}"] path.connector-line`)?.getAttribute("d") || "", id);
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const dragEnd = async (p, owner, target) => {
  await p.evaluate((o) => BR.canvas.selectOnly(o), owner); await p.evaluate(() => BR.render.draw());
  const a = await p.evaluate((o) => { const r = document.querySelector(`.conn-handle[data-end=end][data-owner="${o}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, owner);
  const b = await client(p, target[0], target[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12); await p.waitForTimeout(20); }
  await p.mouse.up(); await p.waitForTimeout(60);
};
// 子线最后一段（绑定点→第一个拐点）与宿主最近段的方向/垂直/长度
const check = (childPts, hostPts) => {
  if (childPts.length < 2 || hostPts.length < 2) return { dot: 9, len: 0, collinear: true };
  const a = childPts.at(-1), b = childPts.at(-2), v = { x: b.x - a.x, y: b.y - a.y }, L = Math.hypot(v.x, v.y) || 1;
  let best = { d: 1e9, dot: 9 };
  for (let i = 1; i < hostPts.length; i++) { const p = hostPts[i - 1], q = hostPts[i], dx = q.x - p.x, dy = q.y - p.y, ll = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((a.x - p.x) * dx + (a.y - p.y) * dy) / ll));
    const dd = Math.hypot(a.x - (p.x + dx * t), a.y - (p.y + dy * t));
    if (dd < best.d) best = { d: dd, dot: Math.abs(v.x * dx + v.y * dy) / (L * (Math.hypot(dx, dy) || 1)) }; }
  return { dot: +best.dot.toFixed(3), len: +L.toFixed(1), collinear: best.dot > .2, endpointOnHost: +best.d.toFixed(2) };
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  await board(p);
  // S101 三处落点
  const targets = [[250, 540], [400, 540], [550, 540]];
  const recs = [];
  for (let i = 0; i < 3; i++) { await dragEnd(p, "k" + i, targets[i]); recs.push(check(parse(await domD(p, "k" + i)), parse(await domD(p, "host")))); }
  // 移动宿主元素 B：真实拖动
  await p.evaluate(() => BR.canvas.selectOnly("B")); await p.evaluate(() => BR.render.draw());
  const from = await client(p, 760, 540), to = await client(p, 830, 490);
  await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(60);
  const hostAfter = parse(await domD(p, "host")); const after = [];
  for (let i = 0; i < 3; i++) after.push(check(parse(await domD(p, "k" + i)), hostAfter));
  out.s101 = { before: recs, afterHostMove: after,
    pass: recs.every((r) => r.dot < .05 && r.len >= 8 && !r.collinear && r.endpointOnHost < 2) && after.every((r) => r.dot < .05 && r.len >= 8 && !r.collinear && r.endpointOnHost < 2) };

  // S102 三条绑同一宿主，互不重叠
  await board(p);
  for (let i = 0; i < 3; i++) await dragEnd(p, "k" + i, [260 + i * 150, 540]);
  const hostPts = parse(await domD(p, "host")); const multi = []; const binds = [];
  for (let i = 0; i < 3; i++) { const pts = parse(await domD(p, "k" + i)); multi.push(check(pts, hostPts)); binds.push(pts.at(-1)); }
  const gaps = [1, 2].map((i) => +Math.hypot(binds[i].x - binds[i - 1].x, binds[i].y - binds[i - 1].y).toFixed(1));
  out.s102 = { perLine: multi, bindPoints: binds, gaps,
    pass: multi.every((r) => r.dot < .05 && r.len >= 8 && !r.collinear) && gaps.every((g) => g >= 8) && new Set(binds.map((q) => `${Math.round(q.x)},${Math.round(q.y)}`)).size === 3 };
  console.log(JSON.stringify({ probe: "task-167-perp-insert", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
