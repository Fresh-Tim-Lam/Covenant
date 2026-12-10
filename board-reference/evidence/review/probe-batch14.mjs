/* task-118 独立复验：最小段距/避障/禁折返/分区工具栏/嵌套归属/边中点手柄。自写几何，不调实现自证。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const wc = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const center = (p, id) => p.evaluate((id) => { const r = document.querySelector(`.node[data-node-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
const segs = (pts) => { const s = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (Math.hypot(b.x - a.x, b.y - a.y) > 0.5) s.push({ a, b }); } return s; };
const ptDist = (p, a, b) => { const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0; return Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy); };
const cross = (o, p, q) => (p.x - o.x) * (q.y - o.y) - (p.y - o.y) * (q.x - o.x);
const segDist = (a, b, c, d) => {
  const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
  if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return 0;
  return Math.min(ptDist(a, c, d), ptDist(b, c, d), ptDist(c, a, b), ptDist(d, a, b));
};
const hits = (pts, b) => segs(pts).filter(({ a, b: z }) =>
  (Math.abs(a.y - z.y) < 0.75 && a.y > b.y + 1 && a.y < b.y + b.height - 1 && Math.min(Math.max(a.x, z.x), b.x + b.width - 1) - Math.max(Math.min(a.x, z.x), b.x + 1) > 1) ||
  (Math.abs(a.x - z.x) < 0.75 && a.x > b.x + 1 && a.x < b.x + b.width - 1 && Math.min(Math.max(a.y, z.y), b.y + b.height - 1) - Math.max(Math.min(a.y, z.y), b.y + 1) > 1)).length;
const uturn = (pts) => { for (let i = 2; i < pts.length; i++) { const a = pts[i - 2], b = pts[i - 1], c = pts[i], ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y; if ((ux || uy) && (vx || vy) && (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)) < -0.99) return true; } return false; };
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S44/S45 段距与密集锚点
  await p.evaluate(() => {
    const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p44", title: "p44" }, nodes: [mk("A", 100, 280, 160, 120), mk("B", 700, 250, 160, 180)] });
    window.__c = [.2, .4, .6, .8].map((pos) => BoardReference.addConnector({ attached_object: { id: "A", snap_to: "right", position: pos } }, { attached_object: { id: "B", snap_to: "left", position: pos } }, { flow: "right_angled_polyline" }));
    BR.canvas.fit();
  });
  const paths = await p.evaluate(() => window.__c.map((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board).points));
  let minGap = Infinity;
  for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) for (const a of segs(paths[i])) for (const b of segs(paths[j])) minGap = Math.min(minGap, segDist(a.a, a.b, b.a, b.b));
  await p.evaluate(() => {
    const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p45", title: "p45" }, nodes: [mk("A", 100, 250, 160, 120), mk("B", 700, 100, 160, 100), mk("C", 700, 250, 160, 100), mk("D", 700, 400, 160, 100), mk("E", 700, 550, 160, 100)] });
    ["B", "C", "D", "E"].forEach((id, i) => BoardReference.addConnector({ attached_object: { id: "A", snap_to: "right", position: .46 + i * .02 } }, { attached_object: { id, snap_to: "left", position: .5 } }, { flow: "right_angled_polyline" }));
    BR.canvas.fit();
  });
  const dense = await p.evaluate(() => { const h = BR.data.worldOf(BR.data.get("A")).height;
    return { positions: BR.data.board.nodes.filter((n) => n.type === "connector").map((c) => c.connector.start.attached_object.position).sort((a, b) => a - b), h }; });
  const gaps = dense.positions.slice(1).map((v, i) => +((v - dense.positions[i]) * dense.h).toFixed(2));
  out.gapAndDense = { minGap: +minGap.toFixed(2), positions: dense.positions, gapsPx: gaps,
    pass: minGap >= 7.5 && gaps.every((g) => g >= 7.5) && dense.positions.every((v) => v >= 0.04 && v <= 0.96) };

  // B) S42 避障逐帧（自写 bbox 相交）
  await p.evaluate(() => {
    const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p42b", title: "p42b" }, nodes: [mk("A", 100, 250, 160, 100), mk("C", 400, 230, 160, 140), mk("B", 700, 250, 160, 100), mk("D", 400, 550, 160, 100)] });
    const add = (s, e) => { const n = BR.data.createNode("connector", { start: { attached_object: { id: s, snap_to: "right", position: .5 } }, end: { attached_object: { id: e, snap_to: "left", position: .5 } }, flow: "right_angled_polyline", arrow: "triangle_arrow" }); BR.data.add(n); return n.id; };
    add("C", "D"); window.__ab = add("A", "B"); BR.canvas.fit();
  });
  const abPts = () => p.evaluate(() => BR.render.connectorGeometry(BR.data.get(window.__ab), BR.data.board).points);
  const cbox = () => p.evaluate(() => BR.data.worldOf(BR.data.get("C")));
  const frames = [];
  const cFrom = await center(p, "C"), cTo = await wc(p, 480, 650);
  await p.mouse.move(cFrom.x, cFrom.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { const x = cFrom.x + ((cTo.x - cFrom.x) * i) / 12, y = cFrom.y + ((cTo.y - cFrom.y) * i) / 12; await p.mouse.move(x, y); frames.push(hits(await abPts(), await cbox())); }
  await p.mouse.up(); await p.waitForTimeout(50);
  const rerouteFrom = await center(p, "A"), rerouteTo = await wc(p, 180, 520);
  await p.mouse.move(rerouteFrom.x, rerouteFrom.y); await p.mouse.down(); await p.mouse.move(rerouteTo.x, rerouteTo.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(50);
  const afterReroute = hits(await abPts(), await cbox());
  const previewPts = await p.evaluate(() => BR.route.previewPath({ x: 300, y: 300 }, { x: 700, y: 300 }, "right_angled_polyline", "right", "left", 0, BR.data.board, ["A", "B"]).points);
  out.avoidance = { frames: frames.length, maxHits: Math.max(...frames, afterReroute), previewHits: hits(previewPts, await cbox()),
    pass: Math.max(...frames, afterReroute) === 0 && hits(previewPts, await cbox()) === 0 };

  // C) S46 禁折返
  await p.evaluate(() => {
    const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p46", title: "p46" }, nodes: [mk("A", 100, 300, 160, 100), mk("B", 400, 300, 160, 100)] });
    window.__c = [["right", "right"], ["right", "top"], ["top", "bottom"], ["top", "right"], ["left", "left"], ["bottom", "top"]].map(([ss, es]) => BoardReference.addConnector({ attached_object: { id: "A", snap_to: ss, position: .5 } }, { attached_object: { id: "B", snap_to: es, position: .5 } }, { flow: "right_angled_polyline" }));
    BR.canvas.fit();
  });
  const allPaths = await p.evaluate(() => window.__c.map((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board).points));
  const preview46 = await p.evaluate(() => BR.route.previewPath({ x: 260, y: 350 }, { x: 400, y: 350 }, "right_angled_polyline", "right", "right", 0, BR.data.board, ["A", "B"]).points);
  out.noUturn = { lines: allPaths.length, badLines: allPaths.filter(uturn).length, previewBad: uturn(preview46),
    pass: allPaths.every((pts) => !uturn(pts)) && !uturn(preview46) };

  // D) S47 分区工具栏与元素优先
  await p.evaluate(() => {
    const sec = (id, x, y, w, h) => ({ id, type: "section", x, y, width: w, height: h, z_index: 1, title: id, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p47", title: "p47" }, nodes: [sec("S1", 100, 100, 500, 400), { id: "E1", type: "composite_shape", composite_shape: { type: "rect" }, x: 200, y: 200, width: 120, height: 90, z_index: 2, text: { text: "E1" }, style: {} }] });
    BR.canvas.fit();
  });
  const sPt = await wc(p, 150, 130); await p.mouse.click(sPt.x, sPt.y);
  const secSel = await p.evaluate(() => ({ sel: [...BR.canvas.state.selection], actions: [...document.querySelectorAll("#node-toolbar button")].filter((b) => !b.hidden).map((b) => b.dataset.action) }));
  const ePt = await wc(p, 250, 240); await p.mouse.click(ePt.x, ePt.y);
  const elemSel = await p.evaluate(() => ({ sel: [...BR.canvas.state.selection], actions: [...document.querySelectorAll("#node-toolbar button")].filter((b) => !b.hidden).map((b) => b.dataset.action) }));
  const blankPt = await wc(p, 650, 550); await p.mouse.click(blankPt.x, blankPt.y);
  const cleared = await p.evaluate(() => BR.canvas.state.selection.size);
  out.sectionToolbar = { secSel, elemSel, cleared,
    pass: secSel.sel.includes("S1") && ["connect", "lock", "front", "delete", "edit"].every((a) => secSel.actions.includes(a)) && elemSel.sel.includes("E1") && !elemSel.sel.includes("S1") && cleared === 0 };

  // E) S48/S49 嵌套归属复用（first/later、拖子中间态、拖父跟随）
  await p.evaluate(() => { localStorage.removeItem("covenant.board-reference.settings.v1"); BR.data.setOwnershipMode("first");
    const sec = (id, x, y, w, h, z) => ({ id, type: "section", x, y, width: w, height: h, z_index: z, title: id, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p48", title: "p48" }, nodes: [sec("secA", 100, 100, 400, 300, 1), sec("secChild", 50, 50, 200, 200, 2)] });
    BR.data.get("secChild").parent_id = "secA"; BR.canvas.fit();
    window.__w0 = BR.data.worldOf(BR.data.get("secChild"));
  });
  const pFirst = await p.evaluate(() => BR.data.get("secChild").parent_id);
  await p.locator(".type-row[data-type=section]").click();
  const q1 = await wc(p, 120, 120), q2 = await wc(p, 380, 380);
  await p.mouse.click(q1.x, q1.y); await p.mouse.click(q2.x, q2.y);
  const newSec = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "section" && !["secA", "secChild"].includes(n.id)).at(-1).id);
  const pAfterNew = await p.evaluate(() => BR.data.get("secChild").parent_id);
  await p.locator('#ownership-toggle button[data-mode=later]').click();
  const laterState = await p.evaluate(() => ({ p: BR.data.get("secChild").parent_id, w: BR.data.worldOf(BR.data.get("secChild")) }));
  await p.locator('#ownership-toggle button[data-mode=first]').click();
  const pBackFirst = await p.evaluate(() => BR.data.get("secChild").parent_id);
  await p.locator('#ownership-toggle button[data-mode=later]').click();
  await p.reload({ waitUntil: "load" }); await p.waitForTimeout(350);
  const modeReload = await p.evaluate(() => BR.data.settings.ownershipMode);
  out.nestedOwnership = { pFirst, newSec, pAfterNew, laterParent: laterState.p, laterJump: +Math.hypot(laterState.w.x - await p.evaluate(() => window.__w0?.x ?? 150), laterState.w.y - 150).toFixed(2), pBackFirst, modeReload,
    pass: pFirst === "secA" && pAfterNew === "secA" && laterState.p === newSec && pBackFirst === newSec && modeReload === "later" };

  // F) S50 8 手柄与四边缩放
  await p.evaluate(() => {
    const mk = (id, type, x, y, w, h) => ({ id, type, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {}, ...(type === "composite_shape" ? { composite_shape: { type: "round_rect" } } : {}) });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p50", title: "p50" }, nodes: [mk("E", "composite_shape", 200, 200, 200, 120)] }); BR.canvas.fit(); BR.canvas.selectOnly("E"); BR.render.draw();
  });
  const handles = await p.evaluate(() => {
    const hs = ["n", "s", "e", "w", "nw", "ne", "sw", "se"];
    return hs.map((h) => { const el = document.querySelector(`#stage .handle[data-handle="${h}"]`); if (!el) return { h, ok: false };
      const r = el.getBoundingClientRect(), hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { h, ok: r.width >= 7.5 && r.height >= 7.5 && hit?.getAttribute("data-handle") === h }; });
  });
  const dims = () => p.evaluate(() => { const n = BR.data.get("E"); return { x: n.x, y: n.y, w: n.width, h: n.height, right: n.x + n.width, bottom: n.y + n.height }; });
  const dragHandle = async (h, target) => { const box = await p.evaluate((h) => { const r = document.querySelector(`#stage .handle[data-handle="${h}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, h); const to = await wc(p, target[0], target[1]);
    await p.mouse.move(box.x, box.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(40); };
  const d0 = await dims();
  await dragHandle("e", [460, 260]); const d1 = await dims();
  await dragHandle("w", [160, 260]); const d2 = await dims();
  await dragHandle("s", [310, 350]); const d3 = await dims();
  await dragHandle("n", [310, 180]); const d4 = await dims();
  await dragHandle("w", [550, 265]); const d5 = await dims();
  out.edgeHandles = { handles, d0, d1, d2, d3, d4, d5,
    pass: handles.every((h) => h.ok) && d1.w === 260 && d1.x === 200 && d1.h === 120 && d2.x === 160 && d2.right === 460 && d3.h === 150 && d3.y === 200 && d4.y === 180 && d4.bottom === 350 && d5.w === 24 && d5.right === 460 };
  console.log(JSON.stringify({ probe: "task-118-six-items", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
