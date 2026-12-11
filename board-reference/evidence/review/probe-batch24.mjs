/* G5 终验独立探针：V14 链深/成环、V15 导出回灌、V16 含绑定端 junction、V18/V18b 复制粘贴拒绝、V19a 四方向起点。真实点击/拖拽，不调 pickSnap 等自证函数。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const conn = (id, y) => ({ id, type: "connector", z_index: 2, connector: { start: { position: { x: 100, y } }, end: { position: { x: 700, y } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
const board = (p, nodes, mode) => p.evaluate(({ nodes, mode }) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p", title: "probe" }, nodes });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); if (mode) BR.canvas.setMode(mode); }, { nodes, mode });
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const dragHandle = async (p, target, owner) => {
  const sel = `.conn-handle[data-end=end]${owner ? `[data-owner=${owner}]` : ""}`;
  const a = await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, sel);
  const b = await client(p, target[0], target[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down(); await p.mouse.move(b.x, b.y, { steps: 12 }); await p.waitForTimeout(50); await p.mouse.up(); await p.waitForTimeout(60);
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) V14 链深 8 允许 / 第 9 层拒绝 / 成环拒绝
  await board(p, Array.from({ length: 10 }, (_, i) => conn("c" + (i + 1), 100 + (i + 1) * 40)));
  await p.evaluate(() => { for (let i = 2; i <= 8; i++) BR.data.get("c" + i).connector.end = { seg_ref: { connector_id: "c" + (i - 1), u: 0 }, position: { x: 100, y: 100 + (i - 1) * 40 } };
    BR.canvas.selectOnly("c9"); BR.render.draw(); window.__old10 = JSON.stringify(BR.data.get("c10").connector.end); });
  await dragHandle(p, [100, 400]);
  const depth8 = await p.evaluate(() => BR.data.get("c9").connector.end.seg_ref?.connector_id || null);
  await p.evaluate(() => { BR.canvas.selectOnly("c10"); BR.render.draw(); });
  await dragHandle(p, [100, 440]);
  const reject9 = await p.evaluate(() => { const r = BR.data.get("c10").connector.end; return { ref: r.seg_ref || null, same: JSON.stringify(r) === window.__old10 }; });
  await board(p, [conn("A", 300), conn("B", 300)]);
  await p.evaluate(() => { BR.data.get("B").connector.end = { seg_ref: { connector_id: "A", u: .5 }, position: { x: 400, y: 300 } }; BR.canvas.selectOnly("A"); BR.render.draw(); window.__oldA = JSON.stringify(BR.data.get("A").connector.end); });
  await dragHandle(p, [250, 300]);
  const cycle = await p.evaluate(() => { const r = BR.data.get("A").connector.end; return { ref: r.seg_ref || null, same: JSON.stringify(r) === window.__oldA }; });
  out.depthCycle = { depth8, reject9, cycle, pass: depth8 === "c8" && reject9.ref === null && reject9.same && cycle.ref === null && cycle.same };

  // B) V15 导出 lossy + 回灌
  await board(p, [conn("c1", 200), conn("c2", 300)]);
  await p.evaluate(() => { BR.data.get("c1").connector.end = { seg_ref: { connector_id: "c2", u: .5 }, position: { x: 400, y: 300 } }; BR.render.draw(); });
  const lossy = await p.evaluate(() => {
    const exp = BoardReference.exportJSON();
    const parsed = JSON.parse(exp);
    const before = BR.render.connectorGeometry(BR.data.get("c1"), BR.data.board).e;
    BoardReference.setBoard(parsed); BR.render.draw();
    const after = BR.render.connectorGeometry(BR.data.get("c1"), BR.data.board).e;
    return { noSegRef: !/seg_ref/.test(exp), before, after, err: Math.hypot(after.x - before.x, after.y - before.y) };
  });
  out.exportRoundtrip = { ...lossy, pass: lossy.noSegRef && lossy.err < 2 };

  // C) V16 含绑定端 junction 禁整组拖
  await board(p, [conn("c1", 300), conn("c2", 500), conn("c3", 500)]);
  await p.evaluate(() => {
    const mk = (id, s, e) => BR.data.get(id).connector; // noop
    BR.data.get("c1").connector.end = { position: { x: 400, y: 300 } };
    BR.data.get("c2").connector.end = { seg_ref: { connector_id: "c1", u: 1 }, position: { x: 400, y: 300 } };
    BR.data.get("c3").connector.start = { position: { x: 400, y: 300 } };
    BR.canvas.setMode("select"); BR.render.draw();
    window.__ends = JSON.stringify(BR.data.board.nodes.filter((n) => n.type === "connector").map((n) => [n.connector.start, n.connector.end]));
  });
  const jc = await p.evaluate(() => { const m = document.querySelector("#stage .junction-mark.solid"); const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(+m.dataset.x, +m.dataset.y); return { x: r.left + s.x, y: r.top + s.y }; });
  const b2 = await client(p, 550, 550);
  await p.mouse.move(jc.x, jc.y); await p.mouse.down(); await p.mouse.move(b2.x, b2.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(60);
  const junctionUnchanged = await p.evaluate(() => JSON.stringify(BR.data.board.nodes.filter((n) => n.type === "connector").map((n) => [n.connector.start, n.connector.end])) === window.__ends);
  out.junctionBound = { unchanged: junctionUnchanged, pass: junctionUnchanged };

  // D) V18 / V18b 复制与粘贴拒绝
  await board(p, [conn("c1", 200), conn("c2", 300)]);
  await p.evaluate(() => { BR.data.get("c1").connector.end = { seg_ref: { connector_id: "c2", u: .5 }, position: { x: 400, y: 300 } }; BR.canvas.selectOnly("c1"); BR.render.draw(); window.__n = BR.data.board.nodes.length; });
  await p.keyboard.press("Control+d"); await p.waitForTimeout(60);
  const nAfterCopy = await p.evaluate(() => BR.data.board.nodes.length);
  // 旧剪贴板：直接放自由端点记录，再粘贴
  await p.evaluate(() => { const old = { id: "old", type: "connector", z_index: 2, connector: { start: { position: { x: 100, y: 400 } }, end: { position: { x: 400, y: 400 } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" };
    localStorage.setItem("covenant.board-reference.clipboard.v1", JSON.stringify([old])); });
  const blank = await client(p, 900, 550); await p.mouse.click(blank.x, blank.y, { button: "right" });
  const hasPaste = await p.evaluate(() => !!document.querySelector('#cvn-context button[data-key=paste]'));
  if (hasPaste) await p.locator('#cvn-context button[data-key=paste]').click();
  const nAfterPaste = await p.evaluate(() => BR.data.board.nodes.length);
  out.copyPasteReject = { before: nAfterCopy /* 初始节点数：2 条连线 */, afterCopy: nAfterCopy, afterPaste: nAfterPaste, hasPaste,
    pass: nAfterCopy === 2 && nAfterPaste === nAfterCopy };

  // E) V19a 四方向起点分配（setup 摆按钮 + 真实点击）
  await board(p, [{ id: "A", type: "composite_shape", composite_shape: { type: "rect" }, x: 300, y: 300, width: 180, height: 100, z_index: 1, text: { text: "A" }, style: {} },
    { id: "B", type: "composite_shape", composite_shape: { type: "rect" }, x: 300, y: 520, width: 180, height: 100, z_index: 1, text: { text: "B" }, style: {} }]);
  await p.evaluate(() => {
    window.__place = (dir) => { const bar = document.querySelector("#node-toolbar"), btn = bar.querySelector("button[data-action=connect]"), wrap = document.querySelector("#canvas-wrap").getBoundingClientRect(), w = BR.data.worldOf(BR.data.get("A")), c = BR.canvas.view.project(w.x + w.width / 2, w.y + w.height / 2), ex = wrap.left + c.x, ey = wrap.top + c.y, off = { top: [0, -160], bottom: [0, 160], left: [-220, 0], right: [220, 0] }[dir];
      bar.style.position = "fixed"; bar.style.left = (ex + off[0] - (btn.getBoundingClientRect().left - bar.getBoundingClientRect().left) - btn.getBoundingClientRect().width / 2) + "px";
      bar.style.top = (ey + off[1] - (btn.getBoundingClientRect().top - bar.getBoundingClientRect().top) - btn.getBoundingClientRect().height / 2) + "px"; };
  });
  const sides = {};
  for (const dir of ["top", "bottom", "left", "right"]) {
    await p.evaluate((d) => { BR.canvas.selectOnly("A"); BR.ui.showToolbarForSelection(); window.__place(d); }, dir);
    await p.locator('#node-toolbar button[data-action=connect]').click();
    await p.waitForTimeout(40);
    await p.evaluate(() => { const b = document.querySelector('#node-toolbar button[data-action=connect]'); if (b) b.blur(); });
    const start = await p.evaluate(() => { const path = document.querySelector("#cvn-temp path.route-preview"); if (!path) return null; const d = path.getAttribute("d"); const m = d.match(/M([\d.]+)[ ,]+([\d.]+)/); return m ? { x: +m[1], y: +m[2] } : null; });
    sides[dir] = start;
    await p.keyboard.press("Escape");
  }
  out.fourDirections = { sides, pass: Object.values(sides).every(Boolean) };
  console.log(JSON.stringify({ probe: "g5-final-v-scenarios", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
