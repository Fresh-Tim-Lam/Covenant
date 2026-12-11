/* task-136 独立复验：横平竖直/元素吸附范围/吸附重叠规则（自写几何与真实拖拽）。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const mk = (id, x, y, w = 120, h = 90, z = 1) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: z, text: { text: id }, style: {} });
const conn = (id, s, e, t = []) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: t }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
const P = (x, y) => ({ position: { x, y } });
const board = (p, nodes, scale = 1, tx = 0, ty = 0) => p.evaluate(({ nodes, scale, tx, ty }) => {
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes });
  BR.canvas.view.state.scale = scale; BR.canvas.view.state.tx = tx; BR.canvas.view.state.ty = ty; BR.render.draw();
}, { nodes, scale, tx, ty });
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const handle = (p) => p.evaluate(() => { const e = document.querySelector('.conn-handle[data-end=end]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const dragSample = async (p, target, scale = 1) => {
  const a = await handle(p), b = await client(p, target[0], target[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 12 }); await p.waitForTimeout(60);
  const marks = await p.evaluate(() => ({ snapMark: document.querySelectorAll("#cvn-temp .snap-mark").length, halo: document.querySelectorAll("#cvn-temp .snap-halo").length }));
  await p.mouse.up(); await p.waitForTimeout(80); return marks;
};
const endRec = (p, idx = 0) => p.evaluate((idx) => { const c = BR.data.board.nodes.filter((n) => n.type === "connector")[idx]; return { att: c.connector.end.attached_object?.id || null, free: c.connector.end.position ? { ...c.connector.end.position } : null }; }, idx);
const selectLast = (p) => p.evaluate(() => { const cs = BR.data.board.nodes.filter((n) => n.type === "connector"); BR.canvas.selectOnly(cs.at(-1).id); BR.render.draw(); });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S78 正交：普通/turning_point/自环/预览
  await board(p, [mk("A", 100, 200), mk("B", 700, 400), mk("C", 400, 500),
    conn("c1", P(100, 100), P(800, 600), [{ x: 300, y: 250 }, { x: 500, y: 350 }]),
    conn("c2", P(200, 650), P(650, 100)), conn("c3", P(300, 700), P(300, 700))]);
  const ortho = await p.evaluate(() => {
    const bad = [];
    BR.data.board.nodes.filter((n) => n.type === "connector").forEach((c) => {
      const pts = BR.render.connectorGeometry(c, BR.data.board).points;
      for (let i = 1; i < pts.length; i++) {
        const dx = Math.abs(pts[i].x - pts[i - 1].x), dy = Math.abs(pts[i].y - pts[i - 1].y);
        if (dx >= 1 && dy >= 1) bad.push({ id: c.id, i, dx: +dx.toFixed(1), dy: +dy.toFixed(1) });
      }
    });
    const c1 = BR.render.connectorGeometry(BR.data.get("c1"), BR.data.board).points;
    const preview = BR.route.previewPath({ x: 100, y: 100 }, { x: 800, y: 600 }, "right_angled_polyline", "right", "left", 0, BR.data.board, []).points;
    const previewBad = preview.filter((q, i) => i > 0 && Math.abs(q.x - preview[i - 1].x) >= 1 && Math.abs(q.y - preview[i - 1].y) >= 1).length;
    return { bad, c1Points: c1.length, hasL: c1.some((q) => q.x === 500 && q.y === 250), previewBad };
  });
  out.orthogonal = { ...ortho, pass: ortho.bad.length === 0 && ortho.previewBad === 0 && ortho.c1Points > 5 && ortho.hasL };

  // B) S79 元素吸附范围：8px 吸 / 20px 不吸 / 框内吸 / 2x 8px 吸
  await board(p, [mk("A", 100, 200), mk("B", 600, 200), mk("C", 300, 500), conn("c1", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } })]);
  await selectLast(p);
  const m8 = await dragSample(p, [292, 550]); const e8 = await endRec(p);          // C 左边界 x=300，外 8px（1x 世界=屏幕）
  await p.evaluate(() => { const c = BR.data.board.nodes.filter((n) => n.type === "connector")[0]; c.connector.end = { attached_object: { id: "B", snap_to: "left", position: .5 } }; BR.render.draw(); }); await selectLast(p);
  const mFar = await dragSample(p, [280, 550]); const eFar = await endRec(p);       // 外 20px
  await p.evaluate(() => { const c = BR.data.board.nodes.filter((n) => n.type === "connector")[0]; c.connector.end = { attached_object: { id: "B", snap_to: "left", position: .5 } }; BR.render.draw(); }); await selectLast(p);
  const mIn = await dragSample(p, [310, 550]); const eIn = await endRec(p);         // 框内
  // 2x: 平移到两端点都可见；世界落点 298（距 C 左边界 2 世界 =4 屏幕px）
  await board(p, [mk("A", 100, 200), mk("B", 600, 200), mk("C", 300, 500), conn("c1", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } })], 2, -400, -420);
  await selectLast(p);
  const m2x = await dragSample(p, [298, 520], 2); const e2x = await endRec(p);
  out.snapRange = { near8: { marks: m8, end: e8 }, far10: { marks: mFar, end: eFar }, inside: { marks: mIn, end: eIn }, at2x: { marks: m2x, end: e2x },
    pass: m8.snapMark === 1 && e8.att === "C" && mFar.snapMark === 0 && eFar.free && eFar.free.x === 280 && mIn.snapMark === 1 && eIn.att === "C" && m2x.snapMark === 1 && e2x.att === "C" };

  // C) S80 重叠规则：高 z 优先 / 元素优先 / 单高亮
  await board(p, [mk("A", 100, 100), mk("B", 700, 100), mk("E1", 400, 400, 120, 100, 1), mk("E2", 440, 430, 120, 100, 9),
    conn("line", P(360, 510), P(700, 510)), conn("c1", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } })]);
  await selectLast(p);
  const mOverlap = await dragSample(p, [470, 460]); const eOverlap = await endRec(p, 1);
  await p.evaluate(() => { const cs = BR.data.board.nodes.filter((n) => n.type === "connector"); cs[1].connector.end = { attached_object: { id: "B", snap_to: "left", position: .5 } }; BR.render.draw(); }); await selectLast(p);
  const mElemVsLine = await dragSample(p, [405, 505]); const eElem = await endRec(p, 1);
  out.overlap = { highZ: { marks: mOverlap, end: eOverlap }, elemVsLine: { marks: mElemVsLine, end: eElem },
    pass: mOverlap.snapMark === 1 && mOverlap.halo === 1 && eOverlap.att === "E2" && mElemVsLine.snapMark === 1 && mElemVsLine.halo === 1 && eElem.att === "E1" };
  console.log(JSON.stringify({ probe: "task-136-ortho-range-overlap", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
