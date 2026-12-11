/* G5 独立复验：S87 段绑定 / S88 乱线 / S22 连续画线。真实鼠标 + 自写几何，不调 pickSnap/resolveAnchor/segPoint/findTarget。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const mk = (id, x, y, w = 120, h = 80) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
const board = (p, nodes) => p.evaluate((nodes) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); }, nodes);
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const clickWorld = async (p, x, y) => { const c = await client(p, x, y); await p.mouse.click(c.x, c.y); await p.waitForTimeout(50); };
const handleCenter = (p) => p.evaluate(() => { const e = document.querySelector('.conn-handle[data-end=end]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const drag = async (p, points) => {
  const a = await handleCenter(p); await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (const [x, y] of points) { const c = await client(p, x, y); await p.mouse.move(c.x, c.y); await p.waitForTimeout(15); }
  await p.mouse.up(); await p.waitForTimeout(60);
};
// 自算折线按 u 取点
const pointAt = (pts, u) => {
  const segs = []; let total = 0;
  for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i], len = Math.hypot(b.x - a.x, b.y - a.y); segs.push({ a, b, len }); total += len; }
  let want = u * total;
  for (const s of segs) { if (want <= s.len || s === segs.at(-1)) { const t = s.len ? Math.min(1, want / s.len) : 0; return { x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t }; } want -= s.len; }
  return pts.at(-1);
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S87 段绑定真实拖拽
  await board(p, [mk("A", 100, 200), mk("B", 700, 200), mk("C", 100, 420), mk("D", 700, 420),
    { id: "c1", type: "connector", z_index: 2, connector: { start: { attached_object: { id: "A", snap_to: "right", position: .5 } }, end: { attached_object: { id: "B", snap_to: "left", position: .5 } } }, flow: "right_angled_polyline", arrow: "triangle_arrow" },
    { id: "c2", type: "connector", z_index: 2, connector: { start: { attached_object: { id: "C", snap_to: "right", position: .5 } }, end: { attached_object: { id: "D", snap_to: "left", position: .5 } } }, flow: "right_angled_polyline", arrow: "triangle_arrow" }]);
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const turns0 = await p.evaluate(() => (BR.data.get("c2").connector.turning_point || []).length);
  await drag(p, [[400, 460]]);
  const bind = await p.evaluate(() => { const c = BR.data.get("c1"), h = BR.data.get("c2"); return { ref: c.connector.end.seg_ref, hpts: BR.render.connectorGeometry(h, BR.data.board).points,
    e: BR.render.connectorGeometry(c, BR.data.board).e, turns: (h.connector.turning_point || []).length }; });
  const onHost = bind.ref ? pointAt(bind.hpts, bind.ref.u) : null;
  const err1 = onHost ? Math.hypot(bind.e.x - onHost.x, bind.e.y - onHost.y) : Infinity;
  await p.evaluate(() => { const d = BR.data.get("D"); d.x += 80; BR.data.settleAll?.(); BR.render.draw(); });
  const afterMove = await p.evaluate(() => { const c = BR.data.get("c1"), h = BR.data.get("c2"); return { ref: c.connector.end.seg_ref, hpts: BR.render.connectorGeometry(h, BR.data.board).points, e: BR.render.connectorGeometry(c, BR.data.board).e }; });
  const onHost2 = afterMove.ref ? pointAt(afterMove.hpts, afterMove.ref.u) : null;
  const err2 = onHost2 ? Math.hypot(afterMove.e.x - onHost2.x, afterMove.e.y - onHost2.y) : Infinity;
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  await drag(p, [[500, 620]]);
  const unbound = await p.evaluate(() => { const r = BR.data.get("c1").connector.end; return { ref: r.seg_ref || null, pos: r.position || null }; });
  const exported = await p.evaluate(() => { const s = BoardReference.exportJSON(); return { hasSegRef: /seg_ref/.test(s), parsed: JSON.parse(s).nodes.every((n) => !n.connector || ["start", "end"].every((k) => !n.connector[k] || !n.connector[k].seg_ref)) }; });
  out.segBinding = { ref: bind.ref, err1: +err1.toFixed(2), turns0, turnsAfter: bind.turns, uAfterHostMove: afterMove.ref?.u, err2: +err2.toFixed(2), unbound, exported,
    pass: !!bind.ref && bind.ref.connector_id === "c2" && bind.ref.u >= 0 && bind.ref.u <= 1 && err1 < 2 && bind.turns === turns0 && afterMove.ref?.u === bind.ref.u && err2 < 2 &&
      !unbound.ref && unbound.pos && Math.abs(unbound.pos.x - 500) < 2 && Math.abs(unbound.pos.y - 620) < 2 && !exported.hasSegRef && exported.parsed };

  // B) S88 蛇形乱线
  await board(p, [mk("A", 100, 200, 120, 100), mk("B", 600, 200, 120, 100),
    { id: "c1", type: "connector", z_index: 2, connector: { start: { attached_object: { id: "A", snap_to: "right", position: .5 } }, end: { attached_object: { id: "B", snap_to: "left", position: .5 } } }, flow: "right_angled_polyline", arrow: "triangle_arrow" }]);
  await p.evaluate(() => BR.canvas.selectOnly("c1")); await p.evaluate(() => BR.render.draw());
  const base = await p.evaluate(() => ({ nodes: BR.data.board.nodes.length, paths: document.querySelectorAll("#layer-connectors path.connector-line").length }));
  const snake = [];
  for (let round = 0; round < 3; round++) {
    const a = await handleCenter(p); await p.mouse.move(a.x, a.y); await p.mouse.down();
    for (let i = 0; i < 24; i++) {
      const x = 250 + (i % 2 ? 250 : 0) + (i % 5) * 20, y = 260 + (i % 8) * 35;
      const c = await client(p, x, y); await p.mouse.move(c.x, c.y);
      snake.push(await p.evaluate((b) => ({ nodes: BR.data.board.nodes.length, paths: document.querySelectorAll("#layer-connectors path.connector-line").length,
        temp: document.querySelectorAll("#cvn-temp path").length }), base));
    }
    await p.mouse.up(); await p.waitForTimeout(40);
    snake.push(await p.evaluate(() => ({ afterUpTemp: document.querySelectorAll("#cvn-temp path").length })));
  }
  out.noStray = { frames: snake.length, badNodes: snake.filter((f) => f.nodes !== undefined && f.nodes !== base.nodes).length,
    badPaths: snake.filter((f) => f.paths !== undefined && f.paths !== base.paths).length, maxTemp: Math.max(...snake.map((f) => f.temp || 0)),
    tempAfterUp: snake.filter((f) => f.afterUpTemp !== undefined).map((f) => f.afterUpTemp), base,
    pass: snake.length === 75 && snake.every((f) => f.nodes === undefined || f.nodes === base.nodes) && snake.every((f) => f.paths === undefined || f.paths === base.paths) &&
      Math.max(...snake.map((f) => f.temp || 0)) <= 1 && snake.filter((f) => f.afterUpTemp !== undefined).every((f) => f.afterUpTemp === 0) };

  // C) S22 连续画线
  await board(p, [mk("A", 100, 200), mk("B", 500, 200), mk("C", 100, 450), mk("D", 500, 450)]);
  await p.locator('.type-row[data-type=connector]').click();
  const st0 = await p.evaluate(() => BR.connectorTool.state());
  await clickWorld(p, 160, 250); const st1 = await p.evaluate(() => BR.connectorTool.state());
  await clickWorld(p, 560, 250); const st2 = await p.evaluate(() => BR.connectorTool.state());
  await clickWorld(p, 160, 500); const st3 = await p.evaluate(() => BR.connectorTool.state());
  await clickWorld(p, 560, 500); const st4 = await p.evaluate(() => BR.connectorTool.state());
  const nConn = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").length);
  out.continuousDraw = { states: [st0, st1, st2, st3, st4], connectors: nConn,
    pass: st0 === "armed" && st1 === "pending" && st2 === "armed" && st3 === "pending" && st4 === "armed" && nConn === 2 };
  console.log(JSON.stringify({ probe: "g5-segbinding-stray-continuous", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
