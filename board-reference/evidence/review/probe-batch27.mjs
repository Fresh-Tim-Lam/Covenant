/* S93 差异调查：同一成环尝试在不同落点下的真实拖拽结果（DOM-only 判据）。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const parse = (d) => [...String(d || "").matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
const board = (p) => p.evaluate(() => {
  const ln = (id, y) => ({ id, type: "connector", z_index: 2, connector: { start: { position: { x: 100, y } }, end: { position: { x: 700, y } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_s93probe", title: "S93 probe" }, nodes: [ln("A", 300), ln("B", 500)] });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.canvas.selectOnly("A"); BR.render.draw();
});
const domD = (p, id) => p.evaluate((id) => document.querySelector(`#layer-connectors g[data-node-id="${id}"] path.connector-line`)?.getAttribute("d") || "", id);
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const dragEnd = async (p, owner, target) => {
  const a = await p.evaluate((o) => { const r = document.querySelector(`.conn-handle[data-end=end][data-owner="${o}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, owner);
  const b = await client(p, target.x, target.y);
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12); await p.waitForTimeout(20); }
  await p.mouse.up(); await p.waitForTimeout(60);
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  await board(p);
  await dragEnd(p, "A", { x: 400, y: 500 });
  const aD = await domD(p, "A"), aPts = parse(aD);
  const candidates = {};
  candidates.firstMid = { x: (aPts[0].x + aPts[1].x) / 2, y: (aPts[0].y + aPts[1].y) / 2 };
  let long = { len: -1 };
  for (let i = 1; i < aPts.length; i++) { const a = aPts[i - 1], b = aPts[i], len = Math.hypot(b.x - a.x, b.y - a.y); if (len > long.len) long = { len, pt: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; }
  candidates.longMid = long.pt;
  candidates.onPath100400 = { x: 100, y: 400 };
  candidates.lastMid = { x: (aPts.at(-2).x + aPts.at(-1).x) / 2, y: (aPts.at(-2).y + aPts.at(-1).y) / 2 };
  const results = {};
  for (const [name, target] of Object.entries(candidates)) {
    await board(p);
    await dragEnd(p, "A", { x: 400, y: 500 });
    const before = { d: await domD(p, "B"), end: await p.evaluate(() => JSON.stringify(BR.data.get("B").connector.end)) };
    await p.evaluate(() => BR.canvas.selectOnly("B")); await p.evaluate(() => BR.render.draw());
    await dragEnd(p, "B", target);
    const after = { d: await domD(p, "B"), end: await p.evaluate(() => JSON.stringify(BR.data.get("B").connector.end)), toast: await p.evaluate(() => document.querySelector("#toast")?.textContent || "") };
    results[name] = { target, beforeD: before.d, afterD: after.d, unchangedD: before.d === after.d, unchangedEnd: before.end === after.end, toast: after.toast, bEnd: await p.evaluate(() => BR.data.get("B").connector.end) };
  }
  console.log(JSON.stringify({ probe: "s93-discrepancy", aD, aPts, results }, null, 2));
  await p.close();
} finally { await browser.close(); }
