/* V19a/V19b 稳定性归因：重复执行同一 setup+真实点击序列，记录失败点与当时 UI 状态。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = { v19a: [], v19b: [] };
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);

const setupA = () => p.evaluate(() => {
  const mk = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 180, height: 100, z_index: 1, text: { text: id }, style: {} });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_a", title: "a" }, nodes: [mk("A", 300, 300), mk("B", 300, 520)] });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0;
  window.__open = (dir) => { const bar = document.querySelector("#node-toolbar"), btn = bar.querySelector("button[data-action=connect]"), wrap = document.querySelector("#canvas-wrap").getBoundingClientRect(), w = BR.data.worldOf(BR.data.get("A")), c = BR.canvas.view.project(w.x + w.width / 2, w.y + w.height / 2), ex = wrap.left + c.x, ey = wrap.top + c.y, off = { top: [0, -160], bottom: [0, 160], left: [-200, 0], right: [200, 0] }[dir];
    BR.canvas.selectOnly("A"); BR.ui.showToolbarForSelection(); bar.style.position = "fixed"; bar.style.left = (ex + off[0] - (btn.getBoundingClientRect().left - bar.getBoundingClientRect().left) - btn.getBoundingClientRect().width / 2) + "px"; bar.style.top = (ey + off[1] - (btn.getBoundingClientRect().top - bar.getBoundingClientRect().top) - btn.getBoundingClientRect().height / 2) + "px"; BR.render.draw(); };
  BR.render.draw();
});
for (let round = 0; round < 6; round++) {
  await setupA(); const events = [];
  for (const dir of ["top", "bottom", "left", "right"]) {
    await p.evaluate((d) => window.__open(d), dir);
    const vis = await p.evaluate(() => { const b = document.querySelector('#node-toolbar button[data-action=connect]'); const r = b.getBoundingClientRect(); return { hidden: b.hidden, display: getComputedStyle(b).display, visible: r.width > 0 && r.height > 0, state: BR.connectorTool.state() }; });
    if (!vis.visible) { events.push({ dir, failed: true, ...vis }); break; }
    await p.locator('#node-toolbar button[data-action=connect]').click();
    events.push({ dir, side: await p.evaluate(() => BR.connectorTool.pendingSide()) });
    await p.keyboard.press("Escape");
  }
  out.v19a.push({ round, events, ok: events.length === 4 && events.every((e) => !e.failed) });
}

const setupB = () => p.evaluate(() => {
  const mk = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 180, height: 100, z_index: 1, text: { text: id }, style: {} });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_b", title: "b" }, nodes: [mk("A", 300, 300), mk("B", 700, 500)] });
  const A = BR.data.get("A"), B = BR.data.get("B");
  [["top",.2],["top",.8],["right",.2],["right",.8],["bottom",.2],["bottom",.8],["left",.2],["left",.8]].forEach(([side,pos]) => BoardReference.addConnector({ attached_object: { id: "A", snap_to: side, position: pos } }, { attached_object: { id: "B", snap_to: side, position: pos } }, { flow: "right_angled_polyline" }));
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0;
  window.__open = () => { const bar = document.querySelector("#node-toolbar"), btn = bar.querySelector("button[data-action=connect]"), wrap = document.querySelector("#canvas-wrap").getBoundingClientRect(), w = BR.data.worldOf(BR.data.get("A")), c = BR.canvas.view.project(w.x + w.width / 2, w.y + w.height / 2);
    BR.canvas.selectOnly("A"); BR.ui.showToolbarForSelection(); bar.style.position = "fixed"; bar.style.left = (wrap.left + c.x - (btn.getBoundingClientRect().left - bar.getBoundingClientRect().left) - btn.getBoundingClientRect().width / 2) + "px"; bar.style.top = (wrap.top + c.y - 160 - (btn.getBoundingClientRect().top - bar.getBoundingClientRect().top) - btn.getBoundingClientRect().height / 2) + "px"; BR.render.draw(); };
  BR.render.draw();
});
for (let round = 0; round < 6; round++) {
  await setupB(); const pos = [];
  for (let k = 0; k < 3; k++) {
    await p.evaluate(() => window.__open());
    const cur = await p.evaluate(() => { const q = BR.connectorTool.pendingStart(), w = BR.data.worldOf(BR.data.get("A")); return { side: BR.connectorTool.pendingSide(), pos: +(((q.x - w.x) / w.width).toFixed(3)) }; });
    pos.push(cur);
    const c = await p.evaluate(() => { const r = document.querySelector('.node[data-node-id="B"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.mouse.click(c.x, c.y); await p.waitForTimeout(60);
  }
  const tops = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector" && n.connector.start.attached_object?.id === "A" && n.connector.start.attached_object.snap_to === "top").map((n) => +n.connector.start.attached_object.position.toFixed(3)));
  const gaps = pos.slice(1).map((q, i) => +(Math.abs(q.pos - pos[i].pos) * 180).toFixed(1));
  out.v19b.push({ round, pos, tops, gaps, ok: gaps.every((g) => g >= 12) });
}
console.log(JSON.stringify(out, null, 2));
await browser.close();
