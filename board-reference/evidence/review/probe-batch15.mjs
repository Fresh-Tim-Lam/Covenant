/* task-120 独立复验：交点分类（空心/实心）与缩放固定屏幕尺寸。交点全部自算，不调实现自证函数。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const segs = (pts) => { const s = []; for (let i = 1; i < pts.length; i++) { const a = pts[i - 1], b = pts[i]; if (Math.hypot(b.x - a.x, b.y - a.y) > 0.5) s.push({ a, b, h: Math.abs(a.y - b.y) < 0.75, v: Math.abs(a.x - b.x) < 0.75 }); } return s; };
// 只对水平×垂直求交（平行/共线不算交叉点）
const intersect = (s, t) => {
  if (s.h && t.v) { const x = t.a.x, y = s.a.y;
    if (x >= Math.min(s.a.x, s.b.x) - 0.5 && x <= Math.max(s.a.x, s.b.x) + 0.5 && y >= Math.min(t.a.y, t.b.y) - 0.5 && y <= Math.max(t.a.y, t.b.y) + 0.5) return { x, y }; }
  if (s.v && t.h) { const x = s.a.x, y = t.a.y;
    if (x >= Math.min(t.a.x, t.b.x) - 0.5 && x <= Math.max(t.a.x, t.b.x) + 0.5 && y >= Math.min(s.a.y, s.b.y) - 0.5 && y <= Math.max(s.a.y, s.b.y) + 0.5) return { x, y }; }
  return null;
};
const nearVertex = (pt, paths, tol = 2) => paths.some((p) => p.some((q) => Math.hypot(q.x - pt.x, q.y - pt.y) < tol));
const uturn = (pts) => { for (let i = 2; i < pts.length; i++) { const a = pts[i - 2], b = pts[i - 1], c = pts[i], ux = b.x - a.x, uy = b.y - a.y, vx = c.x - b.x, vy = c.y - b.y; if ((ux || uy) && (vx || vy) && (ux * vx + uy * vy) / (Math.hypot(ux, uy) * Math.hypot(vx, vy)) < -0.99) return true; } return false; };
const collect = (p, ids) => p.evaluate((ids) => ids.map((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board).points), ids);
const marks = (p) => p.evaluate(() => [...document.querySelectorAll("#stage .cross-mark")].map((m) => { const r = m.getBoundingClientRect(); return { cls: m.getAttribute("class"), kind: m.dataset.cross, x: Number(m.dataset.x), y: Number(m.dataset.y), fill: m.getAttribute("fill"), pe: m.getAttribute("pointer-events"), r: Number(m.getAttribute("r")), w: +r.width.toFixed(2), h: +r.height.toFixed(2) }; }));
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S51 X 型：独立求交 → 应为空心
  await p.evaluate(() => {
    const conn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p51", title: "p51" }, nodes: [conn("c1", { position: { x: 100, y: 200 } }, { position: { x: 650, y: 200 } }), conn("c2", { position: { x: 400, y: 100 } }, { position: { x: 400, y: 500 } })] });
    BR.canvas.fit(); BR.render.draw();
  });
  let paths = await collect(p, ["c1", "c2"]);
  let pts = [];
  for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) for (const s of segs(paths[i])) for (const t of segs(paths[j])) { const q = intersect(s, t); if (q) pts.push(q); }
  const uniq = pts.filter((q, i) => pts.findIndex((z) => Math.hypot(z.x - q.x, z.y - q.y) < 1) === i);
  const m51 = await marks(p);
  out.XEmpty = { computed: uniq, marks: m51,
    pass: uniq.length >= 1 && uniq.some((q) => Math.abs(q.x - 400) < 2 && Math.abs(q.y - 200) < 2) && !nearVertex(uniq[0], paths) &&
      m51.some((m) => m.kind === "empty" && Math.abs(m.x - 400) < 2 && Math.abs(m.y - 200) < 2 && m.fill === "none" && m.pe === "none") && !m51.some((m) => m.kind === "solid") && m51.every((m) => Math.abs(m.w - 8) < 1.2 && Math.abs(m.h - 8) < 1.2) };

  // B) S52 T 型：端点落在另一线中间 → 实心
  await p.evaluate(() => {
    const conn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p52", title: "p52" }, nodes: [conn("c1", { position: { x: 100, y: 350 } }, { position: { x: 400, y: 350 } }), conn("c2", { position: { x: 400, y: 100 } }, { position: { x: 400, y: 500 } })] });
    BR.canvas.fit(); BR.render.draw();
  });
  paths = await collect(p, ["c1", "c2"]);
  pts = [];
  for (let i = 0; i < paths.length; i++) for (let j = i + 1; j < paths.length; j++) for (const s of segs(paths[i])) for (const t of segs(paths[j])) { const q = intersect(s, t); if (q) pts.push(q); }
  const m52 = await marks(p);
  out.TSolid = { computed: pts, marks: m52,
    pass: pts.length >= 1 && nearVertex(pts[0], paths) && m52.some((m) => m.kind === "solid" && Math.abs(m.x - 400) < 2 && Math.abs(m.y - 350) < 2 && m.fill && m.fill !== "none" && m.pe === "none") && !m52.some((m) => m.kind === "empty") };

  // C) 共享锚点：两条线同起点 → 实心
  await p.evaluate(() => {
    const conn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_shared", title: "shared" }, nodes: [conn("c1", { position: { x: 300, y: 300 } }, { position: { x: 700, y: 300 } }), conn("c2", { position: { x: 300, y: 300 } }, { position: { x: 300, y: 600 } })] });
    BR.canvas.fit(); BR.render.draw();
  });
  const mShared = await marks(p);
  out.sharedAnchor = { marks: mShared, pass: mShared.some((m) => m.kind === "solid" && Math.abs(m.x - 300) < 2 && Math.abs(m.y - 300) < 2) };

  // D) S53 交叉约束 + 2x 缩放
  await p.evaluate(() => {
    const mk = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 100, height: 100, z_index: 1, text: { text: id }, style: {} });
    const conn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p53", title: "p53" }, nodes: [mk("O", 280, 300), conn("c1", { position: { x: 100, y: 200 } }, { position: { x: 700, y: 200 } }), conn("c2", { position: { x: 400, y: 100 } }, { position: { x: 400, y: 500 } })] });
    BR.canvas.fit(); BR.render.draw();
  });
  paths = await collect(p, ["c1", "c2"]);
  const obox = await p.evaluate(() => BR.data.worldOf(BR.data.get("O")));
  const segHit = (pts, b) => segs(pts).filter(({ a, b: z }) =>
    (Math.abs(a.y - z.y) < 0.75 && a.y > b.y + 1 && a.y < b.y + b.height - 1 && Math.min(Math.max(a.x, z.x), b.x + b.width - 1) - Math.max(Math.min(a.x, z.x), b.x + 1) > 1) ||
    (Math.abs(a.x - z.x) < 0.75 && a.x > b.x + 1 && a.x < b.x + b.width - 1 && Math.min(Math.max(a.y, z.y), b.y + b.height - 1) - Math.max(Math.min(a.y, z.y), b.y + 1) > 1)).length;
  const m1 = await marks(p);
  // 2x 缩放：用渲染层同一变换（改 view.state.scale 后重绘，保持 tx/ty）
  await p.evaluate(() => { BR.canvas.view.state.scale = 2; BR.render.draw(); });
  const m2 = await marks(p);
  const posErr = m2.length && m1.length ? Math.hypot(m2[0].x - m1[0].x, m2[0].y - m1[0].y) : Infinity;
  const expectedScreen = 2 * (m2[0]?.r || 0) * 2;
  await p.evaluate(() => { BR.canvas.view.state.scale = 1; BR.render.draw(); });
  const m3 = await marks(p);
  out.crossConstraints = { obstacleHits: paths.map((q) => segHit(q, obox)), uturns: paths.filter(uturn).length,
    paths, baseMarks: m1, at2x: m2, restored: m3.length, countStable: m1.length === m2.length && m2.length === m3.length,
    posErrWorld: +posErr.toFixed(2), screenDiameterAt2x: +expectedScreen.toFixed(2), screenWidthAt2x: m2[0]?.w,
    pass: paths.every((q) => segHit(q, obox) === 0) && paths.every((q) => !uturn(q)) && m1.length === m2.length && m2.length === m3.length && posErr < 2 && Math.abs(expectedScreen - 8) < 1 && Math.abs(m2[0].w - 8) < 1.2 };
  console.log(JSON.stringify({ probe: "task-120-intersection-marks", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
