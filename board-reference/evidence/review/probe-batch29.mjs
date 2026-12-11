/* 终验独立探针：S93 成环拒绝（多落点、DOM 字节级、toast）/非环正常绑定；S95 Esc/右键/失焦回滚。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const parse = (d) => [...String(d || "").matchAll(/[ML]([0-9.-]+)[ ,]+([0-9.-]+)/g)].map((m) => ({ x: +m[1], y: +m[2] }));
const board = (p, withC) => p.evaluate((withC) => {
  const ln = (id, y) => ({ id, type: "connector", z_index: 2, connector: { start: { position: { x: 100, y } }, end: { position: { x: 700, y } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  const nodes = [ln("A", 300), ln("B", 500)]; if (withC) nodes.push(ln("C", 650));
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_final", title: "final" }, nodes });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.canvas.selectOnly("A"); BR.render.draw();
}, withC);
const domD = (p, id) => p.evaluate((id) => document.querySelector(`#layer-connectors g[data-node-id="${id}"] path.connector-line`)?.getAttribute("d") || "", id);
const client = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const dragEnd = async (p, owner, target, sample) => {
  const a = await p.evaluate((o) => { const r = document.querySelector(`.conn-handle[data-end=end][data-owner="${o}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, owner);
  const b = await client(p, target.x, target.y);
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12); await p.waitForTimeout(20); }
  if (sample) await sample();
  await p.mouse.up(); await p.waitForTimeout(60);
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  await board(p, true);
  await dragEnd(p, "A", { x: 400, y: 500 });
  const aPts = parse(await domD(p, "A"));
  const targets = {
    firstMid: { x: (aPts[0].x + aPts[1].x) / 2, y: (aPts[0].y + aPts[1].y) / 2 },
    longMid: (() => { let best = { len: -1 }; for (let i = 1; i < aPts.length; i++) { const a = aPts[i - 1], b = aPts[i], len = Math.hypot(b.x - a.x, b.y - a.y); if (len > best.len) best = { len, pt: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } }; } return best.pt; })(),
    runnerPoint: { x: 100, y: 400 },
    lastMid: { x: (aPts.at(-2).x + aPts.at(-1).x) / 2, y: (aPts.at(-2).y + aPts.at(-1).y) / 2 }
  };
  const s93 = {};
  for (const [name, target] of Object.entries(targets)) {
    await board(p, true); await dragEnd(p, "A", { x: 400, y: 500 });
    const before = { d: await domD(p, "B"), end: await p.evaluate(() => JSON.stringify(BR.data.get("B").connector.end)) };
    await p.evaluate(() => BR.canvas.selectOnly("B")); await p.evaluate(() => BR.render.draw());
    let snap = null;
    await dragEnd(p, "B", target, async () => { snap = await p.evaluate(() => ({ marks: document.querySelectorAll("#cvn-temp .snap-mark").length, halo: document.querySelectorAll("#cvn-temp .snap-halo").length })); });
    const after = await p.evaluate(() => ({ d: document.querySelector('#layer-connectors g[data-node-id=B] path.connector-line').getAttribute("d"), end: JSON.stringify(BR.data.get("B").connector.end), toast: document.querySelector("#toast")?.textContent || "" }));
    s93[name] = { target, snap, sameD: before.d === after.d, sameEnd: before.end === after.end, toast: after.toast };
  }
  // 非环落点：B 端点绑到 C 线（C 不与 A 成环）
  await board(p, true); await dragEnd(p, "A", { x: 400, y: 500 });
  await p.evaluate(() => BR.canvas.selectOnly("B")); await p.evaluate(() => BR.render.draw());
  await dragEnd(p, "B", { x: 400, y: 650 });
  const nonCycle = await p.evaluate(() => ({ ref: BR.data.get("B").connector.end.seg_ref || null, bD: document.querySelector('#layer-connectors g[data-node-id=B] path.connector-line').getAttribute("d") }));
  const onPath = (q) => { let best = 1e9; for (let i = 1; i < aPts.length; i++) { const a = aPts[i - 1], b = aPts[i], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / l)); best = Math.min(best, Math.hypot(q.x - a.x - dx * t, q.y - a.y - dy * t)); } return best < 2; };
  const onPathPoints = Object.entries(s93).filter(([name]) => onPath(targets[name])).map(([name]) => name);
  out.s93 = { onPathPoints, offPath: { runnerPoint: +(() => { const q = targets.runnerPoint; let best = 1e9; for (let i = 1; i < aPts.length; i++) { const a = aPts[i - 1], b = aPts[i], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy || 1; const t = Math.max(0, Math.min(1, ((q.x - a.x) * dx + (q.y - a.y) * dy) / l)); best = Math.min(best, Math.hypot(q.x - a.x - dx * t, q.y - a.y - dy * t)); } return best.toFixed(1); })() },
    points: s93, nonCycle, pass: onPathPoints.length >= 3 && onPathPoints.every((name) => s93[name].snap.marks >= 1 && s93[name].sameD && s93[name].sameEnd && s93[name].toast.includes("循环引用")) && nonCycle.ref?.connector_id === "C" };

  // S95 三种取消（DOM d + 端点 JSON 字节级）
  const rollback = {};
  for (const mode of ["Escape", "rightClick", "blur"]) {
    await p.evaluate(() => { const ln = { id: "c", type: "connector", z_index: 2, connector: { start: { position: { x: 100, y: 200 } }, end: { position: { x: 700, y: 200 } }, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" };
      BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_rb", title: "rb" }, nodes: [ln] }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.canvas.selectOnly("c"); BR.render.draw();
      window.__d0 = document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line').getAttribute("d"); window.__e0 = JSON.stringify(BR.data.get("c").connector.end); });
    {
      const a = await p.evaluate(() => { const r = document.querySelector('.conn-handle[data-end=end][data-owner=c]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
      const b = await client(p, 500, 400); await p.mouse.move(a.x, a.y); await p.mouse.down();
      for (let i = 1; i <= 12; i++) { await p.mouse.move(a.x + (b.x - a.x) * i / 12, a.y + (b.y - a.y) * i / 12); await p.waitForTimeout(20); }
      if (mode === "Escape") await p.keyboard.press("Escape");
      if (mode === "rightClick") await p.mouse.click(b.x, b.y, { button: "right" });
      if (mode === "blur") await p.evaluate(() => window.dispatchEvent(new Event("blur")));
      await p.mouse.up(); await p.waitForTimeout(80);
    }
    const r = await p.evaluate(() => ({ d: document.querySelector('#layer-connectors g[data-node-id=c] path.connector-line').getAttribute("d"), end: JSON.stringify(BR.data.get("c").connector.end) }));
    rollback[mode] = { sameD: r.d === (await p.evaluate(() => window.__d0)), sameEnd: r.end === (await p.evaluate(() => window.__e0)) };
  }
  out.rollback = { ...rollback, pass: Object.values(rollback).every((r) => r.sameD && r.sameEnd) };
  console.log(JSON.stringify({ probe: "final-s93-s95", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
