/* task-114 独立复验探针：归属开关 / 连线避障（自写段-bbox）/ 分区连线。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const wc = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const center = (p, id) => p.evaluate((id) => { const r = document.querySelector(`.node[data-node-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
const segs = (pts) => { const s = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (Math.hypot(b.x - a.x, b.y - a.y) <= 0.5) continue; s.push({ a, b, h: Math.abs(a.y - b.y) < 0.75, v: Math.abs(a.x - b.x) < 0.75 }); } return s; };
const hits = (s, b, margin = 1, min = 1) => {
  if (s.h && s.a.y > b.y + margin && s.a.y < b.y + b.height - margin) return Math.min(Math.max(s.a.x, s.b.x), b.x + b.width - margin) - Math.max(Math.min(s.a.x, s.b.x), b.x + margin) > min;
  if (s.v && s.a.x > b.x + margin && s.a.x < b.x + b.width - margin) return Math.min(Math.max(s.a.y, s.b.y), b.y + b.height - margin) - Math.max(Math.min(s.a.y, s.b.y), b.y + margin) > min;
  return false;
};
const countHits = (pts, b) => segs(pts).filter((s) => hits(s, b)).length;
const drag = async (p, from, to, sample) => {
  await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 14 });
  if (sample) await sample();
  await p.mouse.up(); await p.waitForTimeout(50);
};
const drawSec = async (p, a, b) => {
  await p.locator(".type-row[data-type=section]").click();
  const s1 = await wc(p, a[0], a[1]), s2 = await wc(p, b[0], b[1]);
  await p.mouse.click(s1.x, s1.y); await p.mouse.click(s2.x, s2.y);
  return p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "section").at(-1).id);
};
const parent = (p, id) => p.evaluate((id) => BR.data.get(id)?.parent_id ?? null, id);
const mode = (p) => p.evaluate(() => BR.data.settings.ownershipMode);
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  await p.evaluate(() => { localStorage.removeItem("covenant.board-reference.settings.v1"); BR.data.setOwnershipMode("first");
    const sec = (id, x, y, w, h, z) => ({ id, type: "section", x, y, width: w, height: h, z_index: z, title: id, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p41", title: "p41" }, nodes: [sec("secA", 100, 150, 300, 300, 1),
      { id: "e41", type: "composite_shape", composite_shape: { type: "round_rect" }, x: 50, y: 100, width: 100, height: 80, z_index: 2, parent_id: "secA", text: { text: "e" }, style: {} }] });
    BR.canvas.fit();
  });
  const ui = await p.evaluate(() => [...document.querySelectorAll("#ownership-toggle button")].map((b) => ({ mode: b.dataset.mode, aria: b.getAttribute("aria-label") || null, title: b.title || null, active: b.classList.contains("active") })));
  const m0 = await mode(p), p0 = await parent(p, "e41");
  const secB = await drawSec(p, [120, 220], [300, 380]);
  const pB = await parent(p, "e41");
  await p.locator('#ownership-toggle button[data-mode=later]').click();
  const mLater = await mode(p), pLateB = await parent(p, "e41");
  const secC = await drawSec(p, [130, 230], [280, 360]);
  const pC = await parent(p, "e41");
  await p.locator('#ownership-toggle button[data-mode=first]').click();
  const pAfterFirst = await parent(p, "e41");
  const secD = await drawSec(p, [140, 240], [290, 350]);
  const pDfirst = await parent(p, "e41");
  await p.locator('#ownership-toggle button[data-mode=later]').click();
  const pDlater = await parent(p, "e41");
  await p.reload({ waitUntil: "load" }); await p.waitForTimeout(350);
  const afterReload = await p.evaluate(() => ({ mode: BR.data.settings.ownershipMode, active: document.querySelector('#ownership-toggle button[data-mode=later]')?.classList.contains("active") }));
  const ec = await center(p, "e41"), tgtA = await wc(p, 350, 300);
  await drag(p, ec, tgtA);
  const draggedLater = await parent(p, "e41");
  await p.locator('#ownership-toggle button[data-mode=first]').click();
  const ec2 = await center(p, "e41"), tgtOver = await wc(p, 200, 300);
  await drag(p, ec2, tgtOver);
  const draggedFirst = await parent(p, "e41");
  out.ownership = { ui, m0, p0, secB, pB, mLater, pLateB, secC, pC, pAfterFirst, secD, pDfirst, pDlater, afterReload, draggedLater, draggedFirst,
    pass: m0 === "first" && p0 === "secA" && pB === "secA" && mLater === "later" && pLateB === secB && pC === secC && pAfterFirst === secC && pDfirst === secC && pDlater === secD && afterReload.mode === "later" && afterReload.active && draggedLater === "secA" && draggedFirst !== "secA" && ui.length === 2 && ui.every((b) => b.active || b.aria || b.title) };

  // B) S42 避障（自写段-bbox）
  await p.evaluate(() => {
    const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p42", title: "p42" }, nodes: [mk("A", 100, 250, 160, 100), mk("C", 400, 230, 160, 140), mk("B", 700, 250, 160, 100), mk("D", 400, 550, 160, 100)] });
    const add = (s, e) => { const n = BR.data.createNode("connector", { start: { attached_object: { id: s, snap_to: "right", position: .5 } }, end: { attached_object: { id: e, snap_to: "left", position: .5 } }, flow: "right_angled_polyline", arrow: "triangle_arrow" }); BR.data.add(n); return n.id; };
    add("C", "D"); window.__ab = add("A", "B"); BR.canvas.fit();
  });
  const abPts = () => p.evaluate(() => BR.render.connectorGeometry(BR.data.get(window.__ab), BR.data.board).points);
  const cbox = () => p.evaluate(() => BR.data.worldOf(BR.data.get("C")));
  const base = countHits(await abPts(), await cbox());
  const midSamples = [];
  const cFrom = await center(p, "C"), cTo = await wc(p, 480, 650);
  await p.mouse.move(cFrom.x, cFrom.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) {
    const x = cFrom.x + ((cTo.x - cFrom.x) * i) / 12, y = cFrom.y + ((cTo.y - cFrom.y) * i) / 12;
    await p.mouse.move(x, y);
    midSamples.push(countHits(await abPts(), await cbox()));
  }
  await p.mouse.up(); await p.waitForTimeout(50);
  const backFrom = await center(p, "C"), backTo = await wc(p, 480, 300);
  await drag(p, backFrom, backTo, async () => { midSamples.push(countHits(await abPts(), await cbox())); });
  const aFrom = await center(p, "A"), aTo = await wc(p, 180, 520);
  await drag(p, aFrom, aTo);
  const afterEndpointDrag = countHits(await abPts(), await cbox());
  // 预览避障
  const previewHit = await p.evaluate(() => {
    const pts = BR.route.previewPath({ x: 300, y: 300 }, { x: 700, y: 300 }, "right_angled_polyline", "right", "left", 0, BR.data.board, ["A", "B"]).points;
    const b = BR.data.worldOf(BR.data.get("C"));
    let n = 0; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], z = pts[i];
      if (Math.abs(a.y - z.y) < .75 && a.y > b.y + 1 && a.y < b.y + b.height - 1 && Math.min(Math.max(a.x, z.x), b.x + b.width - 1) - Math.max(Math.min(a.x, z.x), b.x + 1) > 1) n++; }
    return n;
  });
  // 普通元素各类型均不可穿
  const ordinary = {};
  for (const [kind, type] of [["shape", "composite_shape"], ["text", "text_shape"], ["sticky", "sticky_note"], ["paint", "paint"]]) {
    await p.evaluate(({ kind, type }) => {
      const nodes = [ { id: "A", type: "composite_shape", composite_shape: { type: "round_rect" }, x: 100, y: 250, width: 160, height: 100, z_index: 1, text: { text: "A" }, style: {} },
        { id: "B", type: "composite_shape", composite_shape: { type: "round_rect" }, x: 700, y: 250, width: 160, height: 100, z_index: 1, text: { text: "B" }, style: {} } ];
      if (type === "paint") nodes.push({ id: "O", type: "paint", x: 400, y: 250, width: 160, height: 100, z_index: 1, paint: { type: "marker", lines: [{ x: 0, y: 50 }, { x: 160, y: 50 }], width: 10, color: "#2563eb" } });
      else nodes.push({ id: "O", type, ...(type === "composite_shape" ? { composite_shape: { type: "rect" } } : {}), x: 400, y: 250, width: 160, height: 100, z_index: 1, text: { text: "O" }, style: {} });
      BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_ob_" + kind, title: kind }, nodes });
      window.__line = BR.data.createNode("connector", { start: { attached_object: { id: "A", snap_to: "right", position: .5 } }, end: { attached_object: { id: "B", snap_to: "left", position: .5 } }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
      BR.data.add(window.__line); window.__line = window.__line.id; BR.canvas.fit();
    }, { kind, type });
    const pts = await p.evaluate(() => BR.render.connectorGeometry(BR.data.get(window.__line), BR.data.board).points);
    const ob = await p.evaluate(() => BR.data.worldOf(BR.data.get("O")));
    ordinary[kind] = countHits(pts, ob);
  }
  // 分区可穿（允许）
  await p.evaluate(() => {
    const node = (id, type, x, y, w, h) => ({ id, type, x, y, width: w, height: h, z_index: 1, title: id, text: { text: id }, style: {}, ...(type === "composite_shape" ? { composite_shape: { type: "round_rect" } } : {}) });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_sec", title: "sec" }, nodes: [node("A", "composite_shape", 100, 250, 160, 100), node("B", "composite_shape", 700, 250, 160, 100), node("S", "section", 300, 200, 300, 200)] });
    window.__line = BR.data.createNode("connector", { start: { attached_object: { id: "A", snap_to: "right", position: .5 } }, end: { attached_object: { id: "B", snap_to: "left", position: .5 } }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    BR.data.add(window.__line); window.__line = window.__line.id; BR.canvas.fit();
  });
  const secPts = await p.evaluate(() => BR.render.connectorGeometry(BR.data.get(window.__line), BR.data.board).points);
  const secBox = await p.evaluate(() => BR.data.worldOf(BR.data.get("S")));
  out.avoidance = { base, midMax: Math.max(...midSamples), midSamples: midSamples.length, afterEndpointDrag, previewHit, ordinary, sectionCrossings: countHits(secPts, secBox),
    pass: base === 0 && Math.max(...midSamples) === 0 && afterEndpointDrag === 0 && previewHit === 0 && Object.values(ordinary).every((v) => v === 0) && countHits(secPts, secBox) > 0 };

  // C) S43 分区连线
  await p.evaluate(() => {
    const sec = (id, x, y, w, h) => ({ id, type: "section", x, y, width: w, height: h, z_index: 1, title: id, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p43", title: "p43" }, nodes: [sec("S", 100, 200, 300, 250),
      { id: "E", type: "composite_shape", composite_shape: { type: "round_rect" }, x: 700, y: 250, width: 120, height: 100, z_index: 1, text: { text: "E" }, style: {} }, sec("T", 900, 200, 200, 200)] });
    BR.canvas.fit();
  });
  const connect = async (a, b) => { await p.evaluate((a) => BR.canvas.selectOnly(a), a); await p.locator(".type-row[data-type=connector]").click(); await p.locator(`.node[data-node-id=${b}]`).click(); };
  await connect("S", "E"); await connect("E", "T"); await connect("S", "T");
  const conns = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").map((n) => ({
    s: n.connector.start.attached_object.id, e: n.connector.end.attached_object.id,
    pts: BR.render.connectorGeometry(n, BR.data.board).points, d: BR.render.connectorGeometry(n, BR.data.board).d })));
  const pairs = conns.map((c) => `${c.s}->${c.e}`);
  const onEdge = (pt, box) => Math.abs(pt.x - box.x) < 2 || Math.abs(pt.x - box.x - box.width) < 2 || Math.abs(pt.y - box.y) < 2 || Math.abs(pt.y - box.y - box.height) < 2;
  const boxes = await p.evaluate(() => ({ S: BR.data.worldOf(BR.data.get("S")), T: BR.data.worldOf(BR.data.get("T")) }));
  const endpointOK = conns.every((c) => {
    const sBox = boxes[c.s], eBox = boxes[c.e];
    return (!sBox || onEdge(c.pts[0], sBox)) && (!eBox || onEdge(c.pts[c.pts.length - 1], eBox));
  });
  const orthoOK = conns.every((c) => !/[CQAHSVTZ]/.test(c.d) && segs(c.pts).every((s) => s.h || s.v));
  const normal = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
  const angle = (v, n) => Math.acos(Math.min(1, Math.abs(v.x * n.x + v.y * n.y) / (Math.hypot(v.x, v.y) || 1))) * 180 / Math.PI;
  const stubOK = conns.every((c) => { const s = segs(c.pts); const first = s[0], last = s[s.length - 1];
    return first && last && Math.hypot(first.b.x - first.a.x, first.b.y - first.a.y) > 19 && Math.hypot(last.b.x - last.a.x, last.b.y - last.a.y) > 19; });
  const s0 = boxes.S; const sFrom = await wc(p, 120, 215); await drag(p, sFrom, { x: sFrom.x + 80, y: sFrom.y + 60 });
  const s1 = await p.evaluate(() => BR.data.worldOf(BR.data.get("S")));
  const conns2 = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").map((n) => BR.render.connectorGeometry(n, BR.data.board).points));
  const follow = conns.every((c, i) => {
    const before = [c.s, c.e], idx = i;
    // 只检查起点挂在 S 的线：起点应随 S 位移
    if (before[0] !== "S") return true;
    const d = { x: s1.x - s0.x, y: s1.y - s0.y };
    return Math.hypot(conns2[idx][0].x - c.pts[0].x - d.x, conns2[idx][0].y - c.pts[0].y - d.y) < 2;
  });
  const ebox = await p.evaluate(() => BR.data.worldOf(BR.data.get("E")));
  const noCrossE = conns2.every((pts) => countHits(pts, ebox) === 0);
  out.sectionConnectors = { pairs, endpointOK, orthoOK, stubOK, follow, noCrossE,
    pass: pairs.length === 3 && pairs.includes("S->E") && pairs.includes("E->T") && pairs.includes("S->T") && endpointOK && orthoOK && stubOK && follow && noCrossE };
  console.log(JSON.stringify({ probe: "task-114-mode-avoid-section-connectors", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
