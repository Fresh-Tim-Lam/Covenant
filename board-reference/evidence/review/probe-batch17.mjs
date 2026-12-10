/* task-126 独立复验：属性样式 DOM 值 / 复制规则 / 语义实心 / 线段吸附。自读 DOM/几何，不调实现自证。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const wc = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); return { x: r.left + x + BR.canvas.view.state.tx, y: r.top + y + BR.canvas.view.state.ty }; }, { x, y });
const setView = (p) => p.evaluate(() => { BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); });
const styleDom = (p, id) => p.evaluate((id) => { const g = document.querySelector(`.node[data-node-id="${id}"] path`); return { fill: g?.getAttribute("fill"), stroke: g?.getAttribute("stroke"), width: g?.getAttribute("stroke-width"), dash: g?.getAttribute("stroke-dasharray") }; }, id);
const crossMarks = (p) => p.evaluate(() => [...document.querySelectorAll("#stage .cross-mark")].map((m) => ({ kind: m.dataset.cross, x: +m.dataset.x, y: +m.dataset.y, fill: m.getAttribute("fill") })));
const near = (marks, x, y, kind, tol = 1) => marks.some((m) => m.kind === kind && Math.abs(m.x - x) < tol && Math.abs(m.y - y) < tol);
const dragSel = async (p, selector, target) => { const a = await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, selector); const b = await wc(p, target[0], target[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(50); };
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S62 属性窗口：取消不保存、确定保存样式（自读 DOM）
  await p.evaluate(() => BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p62", title: "p62" }, nodes: [{ id: "A", type: "composite_shape", composite_shape: { type: "round_rect" }, x: 100, y: 100, width: 120, height: 80, z_index: 1, text: { text: "A" }, style: { fill_color: "#ffffff", border_color: "#2563eb", border_width: "2", border_style: "solid" } }] }));
  await setView(p);
  await p.locator('.node[data-node-id=A]').dblclick();
  const dlgOpen = await p.evaluate(() => document.querySelector("#prop-dialog").open);
  await p.locator("#prop-fill").fill("#ff0000");
  await p.locator("#prop-cancel").click();
  const afterCancel = await p.evaluate(() => ({ open: document.querySelector("#prop-dialog").open, fill: BR.data.get("A").style.fill_color }));
  await p.locator('.node[data-node-id=A]').dblclick();
  await p.locator("#prop-fill").fill("#00aa00");
  await p.locator("#prop-stroke").fill("#ff00ff");
  await p.locator("#prop-width").fill("4");
  await p.locator("#prop-text").fill("新A");
  await p.evaluate(() => { document.querySelector("#prop-line").value = "dashed"; document.querySelector("#prop-x").value = "300"; document.querySelector("#prop-y").value = "220"; document.querySelector("#prop-w").value = "200"; document.querySelector("#prop-h").value = "150"; });
  const preOK = await p.evaluate(() => ({ open: document.querySelector("#prop-dialog").open, fill: document.querySelector("#prop-fill").value, stroke: document.querySelector("#prop-stroke").value, width: document.querySelector("#prop-width").value, line: document.querySelector("#prop-line").value }));
  await p.locator("#prop-ok").click();
  await p.waitForTimeout(150); // dialog close 事件异步派发
  const dataA = await p.evaluate(() => { const n = BR.data.get("A"); return { ...n.style, text: n.text.text, x: n.x, y: n.y, w: n.width, h: n.height }; });
  console.error("PREOK", JSON.stringify(preOK), "AFTER", JSON.stringify({ dataA, open: await p.evaluate(() => document.querySelector("#prop-dialog").open) }));
  const domA = await styleDom(p, "A");
  out.propertyDialog = { dlgOpen, afterCancel, dataA, domA,
    pass: dlgOpen && !afterCancel.open && afterCancel.fill === "#ffffff" && dataA.fill_color === "#00aa00" && dataA.border_color === "#ff00ff" && dataA.border_width === "4" && dataA.border_style === "dashed" && dataA.text === "新A" && dataA.x === 300 && dataA.y === 220 && dataA.w === 200 && dataA.h === 150 && domA.fill === "#00aa00" && domA.stroke === "#ff00ff" && domA.width === "4" && domA.dash === "8 5" };

  // B) S63 连线样式：改颜色/粗细/线型 → DOM 变化
  await p.evaluate(() => { const conn = { id: "c", type: "connector", z_index: 2, connector: { start: { position: { x: 100, y: 200 } }, end: { position: { x: 600, y: 200 } } }, flow: "right_angled_polyline", arrow: "triangle_arrow" };
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p63", title: "p63" }, nodes: [conn] }); });
  await setView(p);
  const domBefore = await p.evaluate(() => { const e = document.querySelector(".connector-line"); return { stroke: e?.getAttribute("stroke"), width: e?.getAttribute("stroke-width"), dash: e?.getAttribute("stroke-dasharray") }; });
  await p.evaluate(() => BR.ui.openProperty("c"));
  await p.locator("#prop-stroke").fill("#ff0000");
  await p.locator("#prop-width").fill("6");
  await p.evaluate(() => { document.querySelector("#prop-line").value = "dashed"; });
  await p.locator("#prop-ok").click();
  await p.waitForTimeout(150);
  const domAfter = await p.evaluate(() => { const e = document.querySelector(".connector-line"); return { stroke: e?.getAttribute("stroke"), width: e?.getAttribute("stroke-width"), dash: e?.getAttribute("stroke-dasharray") }; });
  out.connectorStyle = { before: domBefore, after: domAfter,
    pass: domAfter.stroke === "#ff0000" && domAfter.width === "6" && domAfter.dash === "8 5" && domAfter.dash !== domBefore.dash };

  // C) S64 复制规则
  await p.evaluate(() => {
    const mk = (id, x) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y: 200, width: 100, height: 80, z_index: 1, text: { text: id }, style: {} });
    const conn = (id, s, e) => ({ id, type: "connector", z_index: 3, connector: { start: s, end: e }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p64", title: "p64" }, nodes: [mk("A", 100), mk("B", 600),
      conn("c1", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } }),
      conn("c2", { position: { x: 100, y: 500 } }, { position: { x: 300, y: 500 } })] });
  });
  await setView(p);
  const n0 = await p.evaluate(() => BR.data.board.nodes.length);
  const fp = await wc(p, 200, 500); await p.mouse.click(fp.x, fp.y, { button: "right" });
  await p.locator('#cvn-context button[data-key=copy]').click();
  const n1 = await p.evaluate(() => BR.data.board.nodes.length);
  const ap = await wc(p, 400, 245); await p.mouse.click(ap.x, ap.y, { button: "right" });
  await p.locator('#cvn-context button[data-key=copy]').click();
  const pp = await wc(p, 950, 550); await p.mouse.click(pp.x, pp.y, { button: "right" });
  await p.locator('#cvn-context button[data-key=paste]').click();
  const connInfo = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").map((c) => ({ s: c.connector.start.attached_object?.id || null, e: c.connector.end.attached_object?.id || null, pts: BR.render.connectorGeometry(c, BR.data.board).points })));
  out.copyConnector = { n0, afterFreeCopy: n1, connectors: connInfo.map((c) => `${c.s}-${c.e}`), distinctPaths: new Set(connInfo.map((c) => JSON.stringify(c.pts))).size === connInfo.length,
    pass: n1 === n0 && connInfo.length === 3 && connInfo.filter((c) => c.s === "A" && c.e === "B").length === 2 && new Set(connInfo.map((c) => JSON.stringify(c.pts))).size === 3 };

  // D) S66 语义实心：自动折点空 / 端点与手动拐点实
  await p.evaluate(() => {
    const conn = (id, s, e, t) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: t || [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    const P = (x, y) => ({ position: { x, y } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p66", title: "p66" }, nodes: [conn("c1", P(100, 200), P(700, 200)), conn("c2", P(400, 100), P(400, 500)),
      conn("c3", P(100, 300), P(400, 300)), conn("c4", P(300, 400), P(700, 400), [{ x: 500, y: 400 }]), conn("c5", P(500, 100), P(500, 500))] });
  });
  await setView(p);
  const m66 = await crossMarks(p);
  // 独立语义顶点：所有端点 + 手动 turning_point（自动路由拐点不算）
  const semantic = await p.evaluate(() => {
    const pts = []; BR.data.board.nodes.filter((n) => n.type === "connector").forEach((c) => {
      ["start", "end"].forEach((k) => { const r = c.connector[k]; if (r.position) pts.push({ ...r.position, src: c.id + k }); });
      (c.connector.turning_point || []).forEach((t) => pts.push({ x: t.x, y: t.y, src: c.id + "tp" }));
    }); return pts;
  });
  const isSemantic = (x, y) => semantic.some((q) => Math.hypot(q.x - x, q.y - y) < 2);
  out.semanticSolid = { marks: m66, semanticCount: semantic.length,
    pass: near(m66, 400, 200, "empty") && !isSemantic(400, 200) && near(m66, 400, 300, "solid") && isSemantic(400, 300) && near(m66, 500, 400, "solid") && isSemantic(500, 400) };

  // E) S67 端点吸附线段（自算点到线段距离）
  await p.evaluate(() => { const conn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    const P = (x, y) => ({ position: { x, y } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p67", title: "p67" }, nodes: [conn("c1", P(100, 300), P(700, 300)), conn("c2", P(100, 500), P(400, 450))] }); });
  await setView(p);
  await p.evaluate(() => BR.canvas.selectOnly("c2")); await setView(p);
  await dragSel(p, '.conn-handle[data-end=end][data-owner=c2]', [400, 306]);
  const endSnap = await p.evaluate(() => BR.data.get("c2").connector.end.position);
  const tpC1 = await p.evaluate(() => BR.data.get("c1").connector.turning_point);
  const m67 = await crossMarks(p);
  // 点到 c1 水平段的最近距离（自算）
  const distToSeg = Math.abs(endSnap.y - 300);
  await p.evaluate(() => BR.canvas.selectOnly("c2")); await setView(p);
  await dragSel(p, '.conn-handle[data-end=end][data-owner=c2]', [400, 600]);
  const endFar = await p.evaluate(() => BR.data.get("c2").connector.end.position);
  out.snapSegment = { snapped: endSnap, distToC1: distToSeg, turningPoints: tpC1, marks: m67, far: endFar,
    pass: Math.abs(endSnap.x - 400) < 2 && Math.abs(endSnap.y - 300) < 2 && distToSeg < 2 && Array.isArray(tpC1) && tpC1.some((t) => Math.hypot(t.x - 400, t.y - 300) < 2) && near(m67, 400, 300, "solid") && endFar.x === 400 && endFar.y === 600 };
  console.log(JSON.stringify({ probe: "task-126-styles-copy-semantic-snap", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
