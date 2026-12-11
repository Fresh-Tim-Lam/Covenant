/* task-153 独立复验：S89 分区边框锚定 / S90 段绑定宿主大距离移动。真实鼠标+自写几何，不调 pickSnap/resolveAnchor/segPoint。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const P = (x, y) => ({ position: { x, y } });
const node = (id, x, y, w = 120, h = 80) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
const line = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
const board = (p, nodes) => p.evaluate((nodes) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); }, nodes);
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const dragHandleTo = async (p, target, owner) => {
  const sel = `.conn-handle[data-end=end]${owner ? `[data-owner=${owner}]` : ""}`;
  const a = await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const b = await client(p, target[0], target[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 12 }); await p.waitForTimeout(50); await p.mouse.up(); await p.waitForTimeout(60);
};
const dragNodeTo = async (p, id, target, sampler) => {
  const a = await p.evaluate((id) => { const r = document.querySelector(`.node[data-node-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
  const b = await client(p, target[0], target[1]); const frames = [];
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 16; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 16, a.y + (b.y - a.y) * i / 16); if (sampler) frames.push(await sampler()); }
  await p.mouse.up(); await p.waitForTimeout(60); return frames;
};
const endInfo = (p, id) => p.evaluate((id) => { const c = BR.data.get(id); const g = BR.render.connectorGeometry(c, BR.data.board);
  return { att: c.connector.end.attached_object?.id || null, pos: c.connector.end.position || null, ref: c.connector.end.seg_ref || null, e: g.e, pts: g.points }; }, id);
const distToLine = (pt, pts) => { let best = 1e9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l)); best = Math.min(best, Math.hypot(pt.x - a.x - dx * t, pt.y - a.y - dy * t)); } return best; };
const ortho = (pts) => pts.every((q, i) => i === 0 || Math.abs(q.x - pts[i - 1].x) < 1 || Math.abs(q.y - pts[i - 1].y) < 1);
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S89 四边锚定
  await board(p, [{ id: "S", type: "section", x: 300, y: 200, width: 300, height: 250, z_index: 1, title: "S", section: { title: "S" }, text: { text: "S" }, style: {} },
    line("c0", P(50, 100), P(60, 120)), line("c1", P(80, 100), P(90, 120)), line("c2", P(110, 100), P(120, 120)), line("c3", P(140, 100), P(150, 120))]);
  const targets = [["c0", [450, 200], "top"], ["c1", [600, 325], "right"], ["c2", [450, 450], "bottom"], ["c3", [300, 325], "left"]];
  const edges = {};
  for (const [id, target, side] of targets) {
    await p.evaluate((id) => BR.canvas.selectOnly(id), id); await p.evaluate(() => BR.render.draw());
    await dragHandleTo(p, target);
    const info = await endInfo(p, id);
    const box = await p.evaluate(() => BR.data.worldOf(BR.data.get("S")));
    const onEdge = side === "top" ? Math.abs(info.e.y - box.y) : side === "bottom" ? Math.abs(info.e.y - (box.y + box.height)) : side === "left" ? Math.abs(info.e.x - box.x) : Math.abs(info.e.x - (box.x + box.width));
    edges[side] = { att: info.att, err: +onEdge.toFixed(2), ortho: ortho(info.pts) };
  }
  // 移动分区 D+80 跟随
  const before = await p.evaluate(() => Object.fromEntries(["c0", "c1", "c2", "c3"].map((id) => [id, BR.render.connectorGeometry(BR.data.get(id), BR.data.board).e])));
  await p.evaluate(() => BR.canvas.selectOnly("S")); await p.evaluate(() => BR.render.draw());
  const sFrom = await client(p, 450, 215), sTo = await client(p, 380, 280);
  await p.mouse.move(sFrom.x, sFrom.y); await p.mouse.down(); await p.mouse.move(sTo.x, sTo.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(60);
  const after = await p.evaluate(() => Object.fromEntries(["c0", "c1", "c2", "c3"].map((id) => [id, BR.render.connectorGeometry(BR.data.get(id), BR.data.board).e])));
  const sec = await p.evaluate(() => BR.data.worldOf(BR.data.get("S")));
  const dSec = { x: sec.x - 300, y: sec.y - 200 };
  const follow = Object.fromEntries(Object.keys(before).map((id) => [id, +Math.hypot(after[id].x - before[id].x - dSec.x, after[id].y - before[id].y - dSec.y).toFixed(2)]));
  // 拖走 c0 解绑
  await p.evaluate(() => BR.canvas.selectOnly("c0")); await p.evaluate(() => BR.render.draw());
  await dragHandleTo(p, [100, 600]);
  const unbound = await endInfo(p, "c0");
  out.sectionAnchor = { edges, sectionMovedTo: { x: sec.x, y: sec.y }, follow, unbound: { att: unbound.att, pos: unbound.pos },
    pass: Object.values(edges).every((e) => e.att === "S" && e.err < 2 && e.ortho) && Object.values(follow).every((d) => d < 2) && unbound.att === null && !!unbound.pos };

  // B) S90 段绑定宿主大距离移动
  await board(p, [node("A", 100, 200), node("B", 700, 200), node("C", 100, 420), node("D", 700, 420),
    line("h", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } }),
    line("s", { attached_object: { id: "C", snap_to: "right", position: .5 } }, { attached_object: { id: "D", snap_to: "left", position: .5 } })]);
  await p.evaluate(() => BR.canvas.selectOnly("s")); await p.evaluate(() => BR.render.draw());
  await dragHandleTo(p, [400, 240]);
  const initial = await endInfo(p, "s");
  const sampler = async () => p.evaluate(() => ({ ref: BR.data.get("s").connector.end.seg_ref || null, e: BR.render.connectorGeometry(BR.data.get("s"), BR.data.board).e,
    pts: BR.render.connectorGeometry(BR.data.get("h"), BR.data.board).points }));
  await p.evaluate(() => BR.canvas.selectOnly("s")); await p.evaluate(() => BR.render.draw());
  const framesB = await dragNodeTo(p, "B", [900, 420], sampler);
  const badB = framesB.filter((f) => !f.ref || distToLine(f.e, f.pts) >= 2).length;
  const uB = [...new Set(framesB.map((f) => f.ref?.u))];
  await p.evaluate(() => BR.canvas.selectOnly("s")); await p.evaluate(() => BR.render.draw());
  const framesA = await dragNodeTo(p, "A", [150, 550], sampler);
  const badA = framesA.filter((f) => !f.ref || distToLine(f.e, f.pts) >= 2).length;
  const final = await endInfo(p, "s"), hostPts = await p.evaluate(() => BR.render.connectorGeometry(BR.data.get("h"), BR.data.board).points);
  const distFinal = +distToLine(final.e, hostPts).toFixed(2);
  // 移动无关元素 C 不误伤
  const beforeC = await endInfo(p, "s");
  await dragNodeTo(p, "C", [200, 600]);
  const afterC = await endInfo(p, "s");
  out.hostMove = { initialRef: initial.ref, frames: framesB.length + framesA.length, badB, badA, uB, uFinal: final.ref?.u, distFinal,
    otherNodeUnchanged: Math.hypot(afterC.e.x - beforeC.e.x, afterC.e.y - beforeC.e.y) < 2,
    pass: !!initial.ref && initial.ref.connector_id === "h" && framesB.length + framesA.length === 32 && badB === 0 && badA === 0 && uB.length === 1 && final.ref?.u === initial.ref.u && distFinal < 2 && Math.hypot(afterC.e.x - beforeC.e.x, afterC.e.y - beforeC.e.y) < 2 };
  console.log(JSON.stringify({ probe: "task-153-section-anchor-seg-follow", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
