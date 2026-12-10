/* task-134 独立复验：右键复制一致 + attached 端点吸元素/吸线真拖拽。自读 DOM/数据，不调实现自证。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const mkNode = (id, x, y = 200, w = 120, h = 100) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
const attachedConn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
const P = (x, y) => ({ position: { x, y } });
const A = { attached_object: { id: "A", snap_to: "right", position: .5 } }, B = { attached_object: { id: "B", snap_to: "left", position: .5 } };
const board = (p, nodes, scale = 1, tx = 0, ty = 0) => p.evaluate(({ nodes, scale, tx, ty }) => {
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes });
  BR.canvas.view.state.scale = scale; BR.canvas.view.state.tx = tx; BR.canvas.view.state.ty = ty; BR.render.draw();
}, { nodes, scale, tx, ty });
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const handle = (p, end, owner) => p.evaluate(({ end, owner }) => { const sel = `.conn-handle[data-end=${end}]` + (owner ? `[data-owner=${owner}]` : ""); const e = document.querySelector(sel); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, { end, owner });
const highlight = (p) => p.evaluate(() => { const m = document.querySelector("#cvn-temp .snap-mark"), h = document.querySelector("#cvn-temp .snap-halo");
  return m && h ? { fill: m.getAttribute("fill"), stroke: m.getAttribute("stroke"), halo: h.getAttribute("stroke"), cls: m.getAttribute("class") } : null; });
const dragSampled = async (p, end, owner, target, scale = 1) => {
  const a = await handle(p, end, owner), b = await client(p, target[0], target[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 12 }); await p.waitForTimeout(60);
  const hl = await highlight(p); await p.mouse.up(); await p.waitForTimeout(80); return hl;
};
const connList = (p) => p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").map((c) => ({ id: c.id, s: c.connector.start.attached_object?.id || null, e: c.connector.end.attached_object?.id || null,
  spos: Number(c.connector.start.attached_object?.position), epos: Number(c.connector.end.attached_object?.position), eposFree: c.connector.end.position ? { ...c.connector.end.position } : null,
  tp: c.connector.turning_point || [], pts: JSON.stringify(BR.render.connectorGeometry(c, BR.data.board).points) })));
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S76 复制统一
  await board(p, [mkNode("A", 100), mkNode("B", 600), attachedConn("c1", A, B)]);
  const c0 = (await connList(p))[0];
  const cp = await client(p, 300, 250); await p.mouse.click(cp.x, cp.y, { button: "right" });
  await p.locator('#cvn-context button[data-key=copy]').click();
  const afterRC = await connList(p);
  const selAfterRC = await p.evaluate(() => [...BR.state.selection]);
  await p.evaluate((id) => { BR.canvas.selectOnly(id); BR.ui.showToolbarForSelection(); BR.render.draw(); }, afterRC.at(-1).id);
  await p.locator('#node-toolbar button[data-action=duplicate]').click();
  const afterTB = await connList(p);
  out.copyConsistency = { afterRC: afterRC.map((c) => ({ s: c.s, e: c.e, spos: c.spos, pts: c.pts.slice(0, 40) })), selAfterRC, afterTB: afterTB.map((c) => ({ s: c.s, e: c.e, spos: c.spos })),
    pass: afterRC.length === 2 && selAfterRC.includes(afterRC[1].id) && afterRC.every((c) => c.s === "A" && c.e === "B") && afterRC[1].spos !== c0.spos && afterRC[1].pts !== c0.pts &&
      afterTB.length === 3 && afterTB.every((c) => c.s === "A" && c.e === "B") && new Set(afterTB.map((c) => c.spos)).size === 3 };
  // 自由端点拒绝 + 多选
  await board(p, [attachedConn("f1", P(100, 300), P(400, 300))]);
  const nBefore = await p.evaluate(() => BR.data.board.nodes.length);
  const fp = await client(p, 250, 300); await p.mouse.click(fp.x, fp.y, { button: "right" });
  await p.locator('#cvn-context button[data-key=copy]').click();
  const nAfter = await p.evaluate(() => BR.data.board.nodes.length);
  await board(p, [mkNode("A", 100), mkNode("B", 600), attachedConn("c1", { attached_object: { id: "A", snap_to: "right", position: .3 } }, { attached_object: { id: "B", snap_to: "left", position: .3 } }), attachedConn("c2", { attached_object: { id: "A", snap_to: "right", position: .7 } }, { attached_object: { id: "B", snap_to: "left", position: .7 } })]);
  await p.evaluate(() => { const cs = BR.data.board.nodes.filter((n) => n.type === "connector"); BR.canvas.state.selection = new Set(cs.map((c) => c.id)); BR.render.draw(); });
  const mp = await client(p, 300, 230); await p.mouse.click(mp.x, mp.y, { button: "right" });
  await p.locator('#cvn-context button[data-key=copy]').click();
  const multi = await p.evaluate(() => ({ count: BR.data.board.nodes.filter((n) => n.type === "connector").length, sel: BR.state.selection.size }));
  out.copyRules = { freeRejected: nAfter === nBefore, multi, pass: nAfter === nBefore && multi.count === 4 && multi.sel === 2 };

  // B) S77 吸元素框（真实拖 attached 起点）
  await board(p, [mkNode("A", 100), mkNode("B", 600), attachedConn("c1", A, B)]);
  await p.evaluate((id) => BR.canvas.selectOnly(id), await p.evaluate(() => BR.data.board.nodes.find((n) => n.type === "connector").id));
  await p.evaluate(() => BR.render.draw());
  const hlElem = await dragSampled(p, "start", null, [640, 250]);
  const afterElem = (await connList(p))[0];
  out.snapElement = { highlight: hlElem, start: afterElem.s, eposFree: null, pass: !!hlElem && afterElem.s === "B" && hlElem.fill === "#16a34a" && !!hlElem.stroke && !!hlElem.halo };

  // C) S77 吸另一条线中段（同一 attached 端点）+ 样式对比
  await board(p, [mkNode("A", 100), mkNode("B", 600), attachedConn("c2", P(100, 500), P(700, 500)), attachedConn("c3", A, B)]);
  await p.evaluate((id) => BR.canvas.selectOnly(id), await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector")[1].id));
  await p.evaluate(() => BR.render.draw());
  const hlLine = await dragSampled(p, "end", null, [400, 500]);
  const afterLine = await connList(p);
  const c3 = afterLine.find((c) => c.id === "c3"), c2 = afterLine.find((c) => c.id === "c2");
  const marks77 = await p.evaluate(() => [...document.querySelectorAll("#stage .cross-mark")].map((m) => ({ k: m.dataset.cross, x: +m.dataset.x, y: +m.dataset.y })));
  const js77 = await p.evaluate(() => [...document.querySelectorAll("#stage .junction-mark")].map((m) => ({ count: +m.dataset.count, x: +m.dataset.x, y: +m.dataset.y })));
  out.snapLine = { highlight: hlLine, c3endFree: c3.eposFree, c2tp: c2.tp, marks: marks77, junctions: js77,
    pass: !!hlLine && c3.eposFree && Math.abs(c3.eposFree.x - 400) < 2 && Math.abs(c3.eposFree.y - 500) < 2 && c2.tp.some((q) => Math.hypot(q.x - 400, q.y - 500) < 2) &&
      marks77.some((m) => m.k === "solid" && Math.abs(m.x - 400) < 1 && Math.abs(m.y - 500) < 1) && js77.some((j) => j.count >= 2 && Math.abs(j.x - 400) < 1 && Math.abs(j.y - 500) < 1) };
  out.highlightConsistent = { elem: hlElem, line: hlLine,
    pass: !!hlElem && !!hlLine && hlElem.fill === hlLine.fill && hlElem.stroke === hlLine.stroke && hlElem.halo === hlLine.halo && hlElem.cls === hlLine.cls };

  // D) 2x 吸线 + 空白不吸附
  await p.evaluate(() => { const cs = BR.data.board.nodes.filter((n) => n.type === "connector"); const c3 = cs.find((c) => c.id === "c3");
    c3.connector.end = { attached_object: { id: "B", snap_to: "left", position: .5 } }; const c2 = cs.find((c) => c.id === "c2"); c2.connector.turning_point = [];
    BR.canvas.view.state.scale = 2; BR.canvas.view.state.tx = -500; BR.canvas.view.state.ty = -400; BR.canvas.selectOnly(c3.id); BR.render.draw(); });
  const hl2x = await dragSampled(p, "end", null, [400, 498], 2);
  const after2x = (await connList(p)).find((c) => c.id === "c3");
  const hlBlank = await dragSampled(p, "end", null, [400, 600], 2);
  const afterBlank = (await connList(p)).find((c) => c.id === "c3");
  out.snap2xAndBlank = { hl2x, end2x: after2x.eposFree, hlBlank, endBlank: afterBlank.eposFree,
    pass: !!hl2x && after2x.eposFree && Math.abs(after2x.eposFree.x - 400) < 2 && Math.abs(after2x.eposFree.y - 500) < 2 && !hlBlank && afterBlank.eposFree.x === 400 && afterBlank.eposFree.y === 600 };
  console.log(JSON.stringify({ probe: "task-134-copy-and-snap", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
