/* task-129 独立复验：复制/工具栏编辑/端点吸附（1x 与 2x 真实拖拽，屏幕像素距离自算）。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const setBoard = (p, nodes, scale, ty) => p.evaluate(({ nodes, scale, ty }) => {
  const conn = (n) => ({ id: n.id, type: "connector", z_index: 2, connector: { start: n.s, end: n.e, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes: nodes.map((n) => (n.s && n.e ? conn(n) : n)) });
  BR.canvas.view.state.scale = scale; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = ty; BR.render.draw();
}, { nodes, scale, ty });
const P = (x, y) => ({ position: { x, y } });
const clientOfWorld = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const handleCenter = (p) => p.evaluate(() => { const e = document.querySelector('.conn-handle[data-end=end][data-owner=c2]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const snapMark = (p) => p.evaluate(() => !!document.querySelector("#cvn-temp .snap-mark"));
const endPos = (p) => p.evaluate(() => BR.data.get("c2").connector.end.position);
const marks = (p) => p.evaluate(() => ({ cross: [...document.querySelectorAll("#stage .cross-mark")].map((m) => ({ k: m.dataset.cross, x: +m.dataset.x, y: +m.dataset.y })), junction: [...document.querySelectorAll("#stage .junction-mark")].map((m) => ({ k: m.className, count: +m.dataset.count, x: +m.dataset.x, y: +m.dataset.y })) }));
const dragWithSample = async (p, targetWorld) => {
  const a = await handleCenter(p), b = await clientOfWorld(p, targetWorld[0], targetWorld[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  await p.mouse.move(b.x, b.y, { steps: 12 }); await p.waitForTimeout(60);
  const during = await snapMark(p);
  await p.mouse.up(); await p.waitForTimeout(80);
  return during;
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S69 工具栏复制
  await setBoard(p, [{ id: "A", type: "composite_shape", composite_shape: { type: "rect" }, x: 100, y: 200, width: 120, height: 100, z_index: 1, text: { text: "A" }, style: {} },
    { id: "B", type: "composite_shape", composite_shape: { type: "rect" }, x: 600, y: 200, width: 120, height: 100, z_index: 1, text: { text: "B" }, style: {} },
    { id: "c", s: { attached_object: { id: "A", snap_to: "right", position: .5 } }, e: { attached_object: { id: "B", snap_to: "left", position: .5 } } }], 1, 0);
  const cid = await p.evaluate(() => BR.data.board.nodes.find((n) => n.type === "connector").id);
  await p.evaluate((id) => { BR.canvas.selectOnly(id); BR.ui.showToolbarForSelection(); BR.render.draw(); }, cid);
  await p.locator('#node-toolbar button[data-action=duplicate]').click();
  const dup = await p.evaluate(() => {
    const cs = BR.data.board.nodes.filter((n) => n.type === "connector"); const n = cs.at(-1);
    return { count: cs.length, selected: BR.state.selection.has(n.id), s: n.connector.start.attached_object?.id || null, e: n.connector.end.attached_object?.id || null,
      sameShape: cs[0].connector.shape === n.connector.shape, sameArrow: cs[0].connector.arrow_style === n.connector.arrow_style,
      paths: cs.map((c) => JSON.stringify(BR.render.connectorGeometry(c, BR.data.board).points)) };
  });
  out.duplicate = { ...dup, distinct: new Set(dup.paths).size === dup.paths.length,
    pass: dup.count === 2 && dup.selected && dup.s === "A" && dup.e === "B" && dup.sameShape && dup.sameArrow && new Set(dup.paths).size === 2 };

  // B) S72 工具栏 edit 三类对象
  await setBoard(p, [{ id: "A", type: "composite_shape", composite_shape: { type: "rect" }, x: 100, y: 200, width: 120, height: 100, z_index: 1, text: { text: "A" }, style: { fill_color: "#ffffff", border_color: "#2563eb" } },
    { id: "B", type: "composite_shape", composite_shape: { type: "rect" }, x: 500, y: 200, width: 120, height: 100, z_index: 1, text: { text: "B" }, style: {} },
    { id: "S", type: "section", x: 100, y: 400, width: 300, height: 200, z_index: 1, title: "分区S", text: { text: "分区S" }, style: {}, section: { title: "分区S" } },
    { id: "c", s: { attached_object: { id: "A", snap_to: "right", position: .5 } }, e: { attached_object: { id: "B", snap_to: "left", position: .5 } } }], 1, 0);
  const editResults = {};
  for (const id of ["A", "c", "S"]) {
    await p.evaluate((id) => { BR.canvas.selectOnly(id); BR.ui.showToolbarForSelection(); BR.render.draw(); }, id);
    const visible = await p.evaluate(() => !document.querySelector('#node-toolbar button[data-action=edit]').hidden);
    await p.locator('#node-toolbar button[data-action=edit]').click();
    const dlg = await p.evaluate(() => ({ open: document.querySelector("#prop-dialog").open, fill: document.querySelector("#prop-fill").value, stroke: document.querySelector("#prop-stroke").value, text: document.querySelector("#prop-text").value }));
    editResults[id] = { visible, ...dlg };
    await p.locator("#prop-cancel").click();
  }
  out.toolbarEdit = { editResults, pass: Object.values(editResults).every((r) => r.visible && r.open) && editResults.A.fill === "#ffffff" && editResults.A.stroke === "#2563eb" && editResults.S.text.length > 0 && editResults.c.stroke.length === 7 };

  // C) S73 吸附：1x 与 2x 各一次真实拖拽 + 屏幕像素距离
  const doSnap = async (scale, ty, targetWorld, farWorld) => {
    await setBoard(p, [{ id: "c1", s: P(100, 300), e: P(700, 300) }, { id: "c2", s: P(100, 500), e: P(400, 450) }], scale, ty);
    await p.evaluate(() => { BR.canvas.selectOnly("c2"); BR.render.draw(); });
    const during = await dragWithSample(p, targetWorld);
    const e = await endPos(p), t = await p.evaluate(() => BR.data.get("c1").connector.turning_point), m = await marks(p);
    const screenDist = Math.abs(targetWorld[1] - 300) * scale;
    await p.evaluate(() => { BR.canvas.selectOnly("c2"); BR.render.draw(); });
    const duringFar = await dragWithSample(p, farWorld);
    const eFar = await endPos(p);
    return { scale, during, screenDistPx: +screenDist.toFixed(2), end: e, turningPoint: t, marks: m, far: { during: duringFar, end: eFar },
      ok: during && screenDist <= 10 && Math.abs(e.x - 400) < 2 && Math.abs(e.y - 300) < 2 && t.some((q) => Math.hypot(q.x - 400, q.y - 300) < 2) &&
        m.cross.some((q) => q.k === "solid" && Math.abs(q.x - 400) < 1 && Math.abs(q.y - 300) < 1) && m.junction.some((q) => q.count === 2) &&
        !duringFar && eFar.x === farWorld[0] && eFar.y === farWorld[1] };
  };
  out.snap1x = await doSnap(1, 0, [400, 308], [400, 330]);
  out.snap2x = await doSnap(2, -300, [400, 304], [400, 330]);
  console.log(JSON.stringify({ probe: "task-129-dup-edit-snap", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
