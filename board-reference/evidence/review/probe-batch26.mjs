/* M2 独立复验：判据只读 DOM .connector-line 的 d 与端点数据；不调 connectorGeometry/pickSnap/resolveAnchor/segPoint/findTarget/polylinePointAt。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const P = (x, y) => ({ position: { x, y } });
const node = (id, x, y, w = 120, h = 80) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
const ln = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
const board = (p, nodes) => p.evaluate((nodes) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); }, nodes);
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const domD = (p, id) => p.evaluate((id) => document.querySelector(`#layer-connectors g[data-node-id="${id}"] path.connector-line`)?.getAttribute("d") || "", id);
const parse = (d) => [...String(d || "").matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
const distTo = (pt, pts) => { let b = 1e9; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], z = pts[i], dx = z.x - a.x, dy = z.y - a.y, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((pt.x - a.x) * dx + (pt.y - a.y) * dy) / l)); b = Math.min(b, Math.hypot(pt.x - a.x - dx * t, pt.y - a.y - dy * t)); } return b; };
const dragHandle = async (p, owner, target) => {
  const a = await p.evaluate((o) => { const r = document.querySelector(`.conn-handle[data-end=end][data-owner="${o}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, owner);
  const b = await client(p, target[0], target[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 12 }); await p.waitForTimeout(40); await p.mouse.up(); await p.waitForTimeout(60);
};
const dragNodeSample = async (p, id, target, ids) => {
  const a = await p.evaluate((id) => { const r = document.querySelector(`.node[data-node-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
  const b = await client(p, target[0], target[1]); const frames = [];
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12);
    frames.push(await p.evaluate((ids) => Object.fromEntries(ids.map((id) => [id, document.querySelector(`#layer-connectors g[data-node-id="${id}"] path.connector-line`)?.getAttribute("d") || ""])), ids)); }
  await p.mouse.up(); await p.waitForTimeout(60); return frames;
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // S91 + S90 合并：建立绑定后拖宿主，检查可见 d 与端点
  await board(p, [node("A", 100, 200), node("B", 700, 200), node("C", 100, 420), node("D", 700, 420),
    ln("child", { attached_object: { id: "C", snap_to: "right", position: .5 } }, { attached_object: { id: "D", snap_to: "left", position: .5 } }),
    ln("host", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } })]);
  await p.evaluate(() => BR.canvas.selectOnly("child")); await p.evaluate(() => BR.render.draw());
  await dragHandle(p, "child", [400, 240]);
  const ref = await p.evaluate(() => BR.data.get("child").connector.end.seg_ref);
  const f91 = await dragNodeSample(p, "B", [900, 520], ["child", "host"]);
  const bad91 = f91.filter((f) => { const c = parse(f.child), h = parse(f.host); return !c.length || !h.length || distTo(c[c.length - 1], h) >= 2; }).length;
  out.s91 = { ref, frames: f91.length, uniqueChild: new Set(f91.map((f) => f.child)).size, badFrames: bad91,
    pass: !!ref && ref.connector_id === "host" && f91.length >= 8 && new Set(f91.map((f) => f.child)).size >= 3 && bad91 === 0 };

  // S92 链式
  await board(p, [node("A", 100, 200), ln("c1", P(100, 200), P(700, 200)), ln("c2", P(100, 300), P(700, 300)), ln("c3", P(100, 400), P(700, 400))]);
  await p.evaluate(() => { BR.data.get("c2").connector.end = { seg_ref: { connector_id: "c1", u: .5 }, position: { x: 400, y: 200 } };
    BR.data.get("c3").connector.end = { seg_ref: { connector_id: "c2", u: .5 }, position: { x: 400, y: 300 } }; BR.canvas.selectOnly("A"); BR.render.draw(); });
  const f92 = await dragNodeSample(p, "A", [150, 520], ["c2", "c3"]);
  out.s92 = { uniqueC2: new Set(f92.map((f) => f.c2)).size, uniqueC3: new Set(f92.map((f) => f.c3)).size,
    pass: new Set(f92.map((f) => f.c2)).size >= 3 && new Set(f92.map((f) => f.c3)).size >= 3 };

  // S93 成环拒绝，DOM d 字节级不变
  await board(p, [ln("A", P(100, 300), P(700, 300)), ln("B", P(100, 500), P(700, 500))]);
  await p.evaluate(() => { BR.canvas.selectOnly("A"); BR.render.draw(); });
  await dragHandle(p, "A", [400, 500]);
  const beforeB = await p.evaluate(() => ({ d: document.querySelector('#layer-connectors g[data-node-id=B] path.connector-line').getAttribute("d"), end: JSON.stringify(BR.data.get("B").connector.end) }));
  const targetB = await p.evaluate(() => { const d = document.querySelector('#layer-connectors g[data-node-id=A] path.connector-line').getAttribute("d");
    const m = [...d.matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((x) => ({ x: +x[1], y: +x[2] }));
    let best = { len: -1, pt: m[0] };
    for (let i = 1; i < m.length; i++) { const a = m[i - 1], b = m[i], len = Math.hypot(b.x - a.x, b.y - a.y); if (len > best.len) best = { len, pt: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; }
    return best.pt; });
  await p.evaluate(() => { BR.canvas.selectOnly("B"); BR.render.draw(); });
  {
    const a = await p.evaluate(() => { const r = document.querySelector('.conn-handle[data-end=end][data-owner=B]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const b = await client(p, targetB.x, targetB.y);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12); await p.waitForTimeout(20); }
    await p.mouse.up(); await p.waitForTimeout(60);
  }
  const afterB = await p.evaluate(() => ({ d: document.querySelector('#layer-connectors g[data-node-id=B] path.connector-line').getAttribute("d"), end: JSON.stringify(BR.data.get("B").connector.end), aEnd: BR.data.get("A").connector.end.seg_ref }));
  console.error("DBG93", JSON.stringify({ targetB, beforeB, afterB }));
  out.s93 = { sameD: beforeB.d === afterB.d, sameEnd: beforeB.end === afterB.end, pass: beforeB.d === afterB.d && beforeB.end === afterB.end };

  // S94 十层无环允许
  await board(p, Array.from({ length: 10 }, (_, i) => ln("c" + (i + 1), P(100, 100 + (i + 1) * 35), P(700, 100 + (i + 1) * 35))));
  await p.evaluate(() => { for (let i = 2; i <= 9; i++) BR.data.get("c" + i).connector.end = { seg_ref: { connector_id: "c" + (i - 1), u: 0 }, position: { x: 100, y: 100 + i * 35 } };
    BR.canvas.selectOnly("c10"); BR.render.draw(); window.__d0 = document.querySelector('#layer-connectors g[data-node-id=c10] path.connector-line').getAttribute("d"); });
  await dragHandle(p, "c10", [100, 410]);
  const s94 = await p.evaluate(() => ({ ref: BR.data.get("c10").connector.end.seg_ref || null, end: BR.data.get("c10").connector.end, toast: document.querySelector("#toast")?.textContent, d: document.querySelector('#layer-connectors g[data-node-id=c10] path.connector-line').getAttribute("d") }));
  console.error("DBG94", JSON.stringify({ ref: s94.ref, end: s94.end, toast: s94.toast }));
  out.s94 = { ref: s94.ref, changed: s94.d !== (await p.evaluate(() => window.__d0)), pass: !!s94.ref && s94.ref.connector_id === "c9" && s94.d !== (await p.evaluate(() => window.__d0)) };

  // S95 Esc 原子回滚
  await board(p, [ln("c", P(100, 200), P(700, 200))]);
  await p.evaluate(() => { BR.canvas.selectOnly("c"); BR.render.draw(); window.__d0 = document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line').getAttribute("d"); window.__e0 = JSON.stringify(BR.data.get("c").connector.end); });
  {
    const a = await p.evaluate(() => { const r = document.querySelector('.conn-handle[data-end=end][data-owner=c]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const b = await client(p, 500, 400); await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 12 }); await p.waitForTimeout(40);
    await p.keyboard.press("Escape"); await p.mouse.up(); await p.waitForTimeout(60);
  }
  const s95 = await p.evaluate(() => ({ d: document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line').getAttribute("d"), end: JSON.stringify(BR.data.get("c").connector.end) }));
  out.s95 = { sameD: s95.d === (await p.evaluate(() => window.__d0)), sameEnd: s95.end === (await p.evaluate(() => window.__e0)),
    pass: s95.d === (await p.evaluate(() => window.__d0)) && s95.end === (await p.evaluate(() => window.__e0)) };

  // S96 宿主移动后双几何同源
  await board(p, [node("H1", 100, 200), node("H2", 700, 200),
    ln("c1", { attached_object: { id: "H1", snap_to: "right", position: .5 } }, { attached_object: { id: "H2", snap_to: "left", position: .5 } }),
    ln("c2", P(100, 400), P(700, 400)), ln("c3", P(100, 600), P(700, 600))]);
  await p.evaluate(() => { BR.data.get("c2").connector.end = { seg_ref: { connector_id: "c1", u: .5 }, position: { x: 400, y: 240 } }; BR.canvas.selectOnly("c2"); BR.render.draw(); });
  await dragNodeSample(p, "H2", [860, 460], ["c2"]);
  const target = await p.evaluate(() => { const d = document.querySelector('#layer-connectors g[data-node-id=c2] path.connector-line').getAttribute("d");
    const m = [...d.matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((x) => ({ x: +x[1], y: +x[2] })); const a = m[0], b = m.at(-1); return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }; });
  await p.evaluate(() => BR.canvas.selectOnly("c3")); await p.evaluate(() => BR.render.draw());
  await dragHandle(p, "c3", [target.x, target.y]);
  const s96d = await p.evaluate(() => ({ c2: document.querySelector('#layer-connectors g[data-node-id=c2] path.connector-line').getAttribute("d"), c3: document.querySelector('#layer-connectors g[data-node-id=c3] path.connector-line').getAttribute("d") }));
  const cp = parse(s96d.c3), hp = parse(s96d.c2);
  out.s96 = { target, dist: cp.length && hp.length ? +distTo(cp.at(-1), hp).toFixed(2) : Infinity, pass: cp.length > 0 && hp.length > 0 && distTo(cp.at(-1), hp) < 2 };

  console.log(JSON.stringify({ probe: "m2-dom-only-verification", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
