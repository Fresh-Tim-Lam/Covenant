/* task-104 独立面积归属校验：自写交集面积公式与归属规则，不调用实现自证函数。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const wc = (p, x, y) => p.evaluate(({ x, y }) => {
  const r = document.querySelector("#canvas-wrap").getBoundingClientRect();
  const s = BR.canvas.view.project(x, y);
  return { x: r.left + s.x, y: r.top + s.y };
}, { x, y });
const elemCenter = (p) => p.evaluate(() => { const r = document.querySelector('.node[data-node-id="e30"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
const state = (p) => p.evaluate(() => {
  const n = BR.data.get("e30"), w = BR.data.worldOf(n);
  return { parent: n.parent_id ?? null, rel: { x: n.x, y: n.y }, world: { x: +w.x.toFixed(2), y: +w.y.toFixed(2) },
    center: { x: +(w.x + w.width / 2).toFixed(2), y: +(w.y + w.height / 2).toFixed(2) },
    secA: BR.data.worldOf(BR.data.get("secA")), secB: BR.data.worldOf(BR.data.get("secB")) };
});
// 独立规则：交集面积 / 元素面积；full≥0.995；否则 max-比<0.05 者；z 大者优先，再按放入顺序
const expectOwner = (cx, cy, ew, eh, sections) => {
  const eb = { x: cx - ew / 2, y: cy - eh / 2, w: ew, h: eh };
  const area = ew * eh;
  const cands = sections.map((s, idx) => {
    const ix = Math.max(0, Math.min(eb.x + eb.w, s.x + s.w) - Math.max(eb.x, s.x));
    const iy = Math.max(0, Math.min(eb.y + eb.h, s.y + s.h) - Math.max(eb.y, s.y));
    return { id: s.id, ratio: +(ix * iy / area).toFixed(4), z: s.z, idx };
  }).filter((c) => c.ratio > 0);
  if (!cands.length) return { expected: null, cands };
  const max = Math.max(...cands.map((c) => c.ratio));
  const full = cands.filter((c) => c.ratio >= 0.995);
  const top = full.length ? full : cands.filter((c) => max - c.ratio < 0.05);
  top.sort((a, b) => b.z - a.z || b.idx - a.idx);
  return { expected: top[0].id, cands, max, full: full.length > 0 };
};
const SECS = [{ id: "secA", x: 100, y: 150, w: 300, h: 300, z: 1 }, { id: "secB", x: 250, y: 150, w: 300, h: 300, z: 2 }];
const setup = (p, ew, eh) => p.evaluate(({ ew, eh, secs }) => {
  const secNodes = secs.map((s) => ({ id: s.id, type: "section", x: s.x, y: s.y, width: s.w, height: s.h,
    z_index: s.z, title: s.id, text: { text: s.id, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } }));
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p104", title: "p104" }, nodes: [
    ...secNodes, { id: "e30", type: "composite_shape", composite_shape: { type: "round_rect" }, x: 800, y: 600,
      width: ew, height: eh, z_index: 3, text: { text: "e30", font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } }] });
  BR.canvas.fit();
}, { ew, eh, secs: SECS });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  const cases = [
    { name: "A 全覆盖(1.0)/B 0.583", ew: 120, eh: 80, c: { x: 260, y: 290 } },
    { name: "A .667/B .622 差<5% → z 高者 B", ew: 450, eh: 80, c: { x: 305, y: 290 } },
    { name: "仅 B 相交且全覆盖", ew: 120, eh: 80, c: { x: 470, y: 290 } },
    { name: "无相交 → 解除转绝对", ew: 120, eh: 80, c: { x: 700, y: 600 } },
    { name: "两分区都全覆盖 → full 集合按 z 取 B", ew: 120, eh: 80, c: { x: 320, y: 290 } },
    { name: "A 独占非全覆盖(.65)", ew: 200, eh: 80, c: { x: 130, y: 290 } },
  ];
  const results = [];
  for (const cs of cases) {
    await setup(p, cs.ew, cs.eh);
    const exp = expectOwner(cs.c.x, cs.c.y, cs.ew, cs.eh, SECS);
    const from = await elemCenter(p);
    const to = await wc(p, cs.c.x, cs.c.y);
    await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 14 }); await p.waitForTimeout(40);
    const pre = await state(p);
    await p.mouse.up(); await p.waitForTimeout(60);
    const post = await state(p);
    results.push({ name: cs.name, expected: exp.expected, actual: post.parent, ratios: exp.cands.map((c) => `${c.id}=${c.ratio}`),
      match: exp.expected === post.parent,
      dropError: +Math.hypot(post.center.x - cs.c.x, post.center.y - cs.c.y).toFixed(2),
      reparentJump: +Math.hypot(post.world.x - pre.world.x, post.world.y - pre.world.y).toFixed(2),
      absoluteCoords: post.parent === null ? (post.rel.x === Math.round(post.world.x) && post.rel.y === Math.round(post.world.y)) : null });
  }
  out.areaCases = results;

  // 联动：回到 case1 归属 A，拖 A 跟随、拖 B 不跟随
  await setup(p, 120, 80);
  const from = await elemCenter(p); const to = await wc(p, 260, 290);
  await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
  const s0 = await state(p);
  const a0 = await wc(p, 130, 165);
  await p.mouse.move(a0.x, a0.y); await p.mouse.down(); await p.mouse.move(a0.x + 100, a0.y + 60, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
  const s1 = await state(p);
  const b0 = await wc(p, 280, 165);
  await p.mouse.move(b0.x, b0.y); await p.mouse.down(); await p.mouse.move(b0.x - 70, b0.y - 40, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
  const s2 = await state(p);
  out.follow = { owner: s0.parent,
    dragA: { sec: { dx: +(s1.secA.x - s0.secA.x).toFixed(2), dy: +(s1.secA.y - s0.secA.y).toFixed(2) },
      elem: { dx: +(s1.world.x - s0.world.x).toFixed(2), dy: +(s1.world.y - s0.world.y).toFixed(2) } },
    dragB: { sec: { dx: +(s2.secB.x - s1.secB.x).toFixed(2), dy: +(s2.secB.y - s1.secB.y).toFixed(2) },
      elem: { dx: +(s2.world.x - s1.world.x).toFixed(2), dy: +(s2.world.y - s1.world.y).toFixed(2) } } };
  console.log(JSON.stringify({ probe: "task-104-independent-area-ownership", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
