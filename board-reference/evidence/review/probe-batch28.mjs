/* S93 深查：拖 B 端点回 A 线时，拖拽中是否有吸附高亮、目标是谁、松手后端点/records。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const b = await chromium.launch({ executablePath: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", headless: true });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href, { waitUntil: "load" }); await p.waitForTimeout(300);
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const domD = (id) => p.evaluate((id) => document.querySelector(`#layer-connectors g[data-node-id="${id}"] path.connector-line`)?.getAttribute("d") || "", id);
const drag = async (owner, target, sample) => {
  const a = await p.evaluate((o) => { const r = document.querySelector(`.conn-handle[data-end=end][data-owner="${o}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, owner);
  const z = await client(target.x, target.y); await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (z.x - a.x) * i / 12, a.y + (z.y - a.y) * i / 12); if (sample && i === 12) await sample(); }
  await p.mouse.up(); await p.waitForTimeout(60);
};
const out = {};
for (const [name, target] of [["runner", { x: 100, y: 400 }], ["onPath", { x: 250, y: 400 }]]) {
  await p.evaluate(() => {
    const ln = (id, y) => ({ id, type: "connector", z_index: 2, connector: { start: { position: { x: 100, y } }, end: { position: { x: 700, y } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [ln("A", 300), ln("B", 500)] });
    BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.canvas.selectOnly("A"); BR.render.draw();
  });
  await drag("A", { x: 400, y: 500 });
  const aD = await domD("A");
  await p.evaluate(() => { BR.canvas.selectOnly("B"); BR.render.draw(); });
  const beforeB = await domD("B");
  let snap = null;
  await drag("B", target, async () => { snap = await p.evaluate(() => ({ marks: document.querySelectorAll("#cvn-temp .snap-mark").length,
    halo: document.querySelectorAll("#cvn-temp .snap-halo").length, attrs: [...document.querySelectorAll("#cvn-temp .snap-mark")].map((e) => e.outerHTML.slice(0, 200)) })); });
  out[name] = { aD, target, snap, beforeB, afterB: await domD("B"), bEnd: await p.evaluate(() => BR.data.get("B").connector.end),
    toast: await p.evaluate(() => document.querySelector("#toast")?.textContent || "") };
}
console.log(JSON.stringify(out, null, 2));
await b.close();
