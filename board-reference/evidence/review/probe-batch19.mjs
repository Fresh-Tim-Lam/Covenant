/* task-131 独立复验：复制连线锚点重分配（自读 attached/position 与世界端点，不调实现自证）。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const wc = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); return { x: r.left + x + BR.canvas.view.state.tx, y: r.top + y + BR.canvas.view.state.ty }; }, { x, y });
const setup = (p, n) => p.evaluate(() => {
  const mk = (id, x) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y: 200, width: 120, height: 100, z_index: 1, text: { text: id }, style: {} });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p75", title: "p75" }, nodes: [mk("A", 100), mk("B", 600)] });
  window.__c = BoardReference.addConnector({ attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } }, { flow: "right_angled_polyline" });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw();
}, n);
const connInfo = (p) => p.evaluate(() => {
  const A = BR.data.worldOf(BR.data.get("A")), B = BR.data.worldOf(BR.data.get("B"));
  return BR.data.board.nodes.filter((n) => n.type === "connector").map((c) => {
    const s = c.connector.start.attached_object, e = c.connector.end.attached_object, g = BR.render.connectorGeometry(c, BR.data.board);
    return { sid: s?.id || null, side: s?.snap_to || null, pos: Number(s?.position), eid: e?.id || null, epos: Number(e?.position),
      spt: { x: Math.round(g.s.x * 10) / 10, y: Math.round(g.s.y * 10) / 10 }, startLen: A.height, endLen: B.height };
  });
});
const duplicateToolbar = async (p) => { await p.evaluate(() => { BR.ui.showToolbarForSelection(); BR.render.draw(); }); await p.locator('#node-toolbar button[data-action=duplicate]').click(); };
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  await setup(p);
  await p.evaluate((id) => BR.canvas.selectOnly(id), await p.evaluate(() => window.__c));
  await duplicateToolbar(p); await duplicateToolbar(p);
  const three = await connInfo(p);
  const pos3 = three.map((c) => c.pos).sort((a, b) => a - b);
  const gaps3 = pos3.slice(1).map((v, i) => +((v - pos3[i]) * 100).toFixed(2)); // 高度 100 → 比例差*100 = px
  const starts3 = new Set(three.map((c) => `${c.spt.x},${c.spt.y}`)).size;
  // 第 4 条用右键复制粘贴
  const cp = await wc(p, 300, 250); await p.mouse.click(cp.x, cp.y, { button: "right" });
  await p.locator('#cvn-context button[data-key=copy]').click();
  const pp = await wc(p, 900, 550); await p.mouse.click(pp.x, pp.y, { button: "right" });
  await p.locator('#cvn-context button[data-key=paste]').click();
  const four = await connInfo(p);
  const pos4 = four.map((c) => c.pos).sort((a, b) => a - b);
  const gaps4 = pos4.slice(1).map((v, i) => +((v - pos4[i]) * 100).toFixed(2));
  const uniqueKeys = new Set(four.map((c) => `${c.sid}/${c.side}/${c.pos}`)).size;
  out.redistribute = { three: { count: three.length, positions: pos3, gapsPx: gaps3, uniqueStarts: starts3, sides: [...new Set(three.map((c) => c.side))] },
    four: { count: four.length, positions: pos4, gapsPx: gaps4, uniqueKeys, sides: [...new Set(four.map((c) => c.side))] },
    pass: three.length === 3 && three.every((c) => c.sid === "A" && c.eid === "B") && new Set(pos3).size === 3 && gaps3.every((g) => g >= 11.5) && starts3 === 3 &&
      four.length === 4 && four.every((c) => c.sid === "A" && c.eid === "B") && new Set(pos4).size === 4 && gaps4.every((g) => g >= 11.5) && uniqueKeys === 4 };

  // 密集场景：构造 12 条同起点线，观察切边/降级且无完全重复锚点
  await setup(p);
  const dense = await p.evaluate(() => {
    for (let i = 0; i < 12; i++) BoardReference.addConnector({ attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } }, { flow: "right_angled_polyline" });
    const cs = BR.data.board.nodes.filter((n) => n.type === "connector");
    const A = BR.data.worldOf(BR.data.get("A"));
    const recs = cs.map((c) => { const a = c.connector.start.attached_object; const g = BR.render.connectorGeometry(c, BR.data.board);
      return { side: a.snap_to, pos: Number(a.position), pct: +((a.position - 0.04) * 100).toFixed(1), key: `${a.snap_to}/${a.position}`, pt: `${Math.round(g.s.x)},${Math.round(g.s.y)}` }; });
    const bySide = {}; recs.forEach((r) => { (bySide[r.side] ||= []).push(r.pos); });
    const minGapBySide = {}; Object.entries(bySide).forEach(([s, arr]) => { arr.sort((a, b) => a - b); minGapBySide[s] = arr.length > 1 ? +(((arr[1] - arr[0]) * A.height)).toFixed(2) : null; });
    return { count: recs.length, sidesUsed: Object.keys(bySide), uniqueKeys: new Set(recs.map((r) => r.key)).size, uniquePoints: new Set(recs.map((r) => r.pt)).size, minGapBySide, inRange: recs.every((r) => r.pos >= 0.04 && r.pos <= 0.96) };
  });
  out.dense = { ...dense, pass: dense.count === 13 && dense.uniqueKeys === 13 && dense.uniquePoints === 13 && dense.inRange && dense.sidesUsed.length >= 2 };
  console.log(JSON.stringify({ probe: "task-131-anchor-redistribute", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
