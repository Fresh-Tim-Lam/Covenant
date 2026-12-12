/* task-176 独立复验：S105 四类候选点击完成 record 与点击前 DOM 预览一致。只读 DOM data + 端点数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const board = () => p.evaluate(() => {
  const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: w, height: h, z_index: 1, text: { text: id }, style: {} });
  const cn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: { position: s }, end: { position: e }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_105", title: "105" }, nodes: [mk("A", 100, 200, 120, 80), mk("B", 500, 200, 120, 80), mk("S", 100, 420, 300, 160),
    cn("h", { x: 100, y: 300 }, { x: 700, y: 300 }), cn("ep", { x: 650, y: 500 }, { x: 650, y: 400 })] });
  BR.data.get("S").type = "section"; BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw();
});
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const mark = () => p.evaluate(() => { const m = [...document.querySelectorAll("#cvn-temp .snap-mark")].pop(); if (!m) return null;
  return { kind: m.dataset.kind, target: m.dataset.targetId, side: m.dataset.side || null, u: m.dataset.u || null, x: +m.dataset.x, y: +m.dataset.y }; });
const candidates = {
  element: { x: 620, y: 240 },
  segment: { x: 400, y: 300 },
  endpoint: { x: 650, y: 400 },
  container: { x: 250, y: 420 }
};
for (const [name, q] of Object.entries(candidates)) {
  await board(); await p.locator('.type-row[data-type=connector]').click(); await p.waitForTimeout(80);
  await p.locator('.node[data-node-id=A]').click(); await p.waitForTimeout(80);
  const c = await client(q.x, q.y); await p.mouse.move(c.x - 30, c.y); await p.mouse.move(c.x, c.y); await p.waitForTimeout(80);
  const preview = await mark();
  await p.mouse.click(c.x, c.y); await p.waitForTimeout(100);
  const rec = await p.evaluate(() => { const cs = BR.data.board.nodes.filter((n) => n.type === "connector"), n = cs.at(-1);
    const g = document.querySelector(`#layer-connectors g[data-node-id="${n.id}"] path.connector-line`).getAttribute("d");
    const m = [...g.matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((x) => ({ x: +x[1], y: +x[2] }));
    return { end: n.connector.end, endPt: m.at(-1) }; });
  const e = rec.end, pt = rec.endPt;
  const distPreview = preview && pt ? +Math.hypot(pt.x - preview.x, pt.y - preview.y).toFixed(2) : Infinity;
  let consistent = false;
  if (preview && distPreview <= .5) {
    if (preview.kind === "element" || preview.kind === "container") consistent = e.attached_object?.id === preview.target && e.attached_object?.snap_to === preview.side;
    else if (preview.kind === "segment") consistent = e.seg_ref?.connector_id === preview.target && Math.abs(Number(e.seg_ref.u) - Number(preview.u)) < 0.01;
    else if (preview.kind === "endpoint") consistent = !!e.attached_object || !!e.seg_ref || (!!e.position && Math.abs(e.position.x - preview.x) <= .5 && Math.abs(e.position.y - preview.y) <= .5);
  }
  out[name] = { preview, record: { att: e.attached_object || null, ref: e.seg_ref || null, pos: e.position || null }, endPt: pt, distPreview, consistent };
}
console.log(JSON.stringify({ probe: "task-176-s105-consistency", out }, null, 2));
await browser.close();
