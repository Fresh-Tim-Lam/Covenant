/* task-98 独立复验探针：一点即开始 / 横平竖直（解析 d）/ 全局段不共线重叠（自写检测）。 */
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
const flag = (p) => p.evaluate(() => ({
  state: BR.connectorTool.state(), pending: BR.connectorTool.isPending(), tool: BR.canvas.state.connectorTool,
  preview: !!document.querySelector("#cvn-temp path.route-preview"),
  d: document.querySelector("#cvn-temp path.route-preview")?.getAttribute("d") || null,
}));
const parseD = (d) => {
  const cmds = (d.replace(/[\d.,\s-]/g, "") || "").split("");
  const pts = [];
  const re = /[ML]\s*(-?\d+(?:\.\d+)?)[, ]\s*(-?\d+(?:\.\d+)?)/g;
  let m;
  while ((m = re.exec(d))) pts.push({ x: Number(m[1]), y: Number(m[2]) });
  return { cmds: [...new Set(cmds)], pts };
};
const orth = (pts, tol = 0.5) => pts.every((q, i) => i === 0 || Math.abs(q.x - pts[i - 1].x) < tol || Math.abs(q.y - pts[i - 1].y) < tol);
const segments = (pts) => {
  const s = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (Math.hypot(b.x - a.x, b.y - a.y) <= 0.5) continue;
    s.push({ a, b, h: Math.abs(a.y - b.y) < 0.75, v: Math.abs(a.x - b.x) < 0.75 });
  }
  return s;
};
const overlap = (x, y, tol = 0.75, min = 1) => {
  if (x.h && y.h && Math.abs(x.a.y - y.a.y) < tol) {
    const ov = Math.min(Math.max(x.a.x, x.b.x), Math.max(y.a.x, y.b.x)) - Math.max(Math.min(x.a.x, x.b.x), Math.min(y.a.x, y.b.x));
    return ov > min ? { ov: Number(ov.toFixed(2)), at: `h y≈${x.a.y.toFixed(1)}` } : null;
  }
  if (x.v && y.v && Math.abs(x.a.x - y.a.x) < tol) {
    const ov = Math.min(Math.max(x.a.y, x.b.y), Math.max(y.a.y, y.b.y)) - Math.max(Math.min(x.a.y, x.b.y), Math.min(y.a.y, y.b.y));
    return ov > min ? { ov: Number(ov.toFixed(2)), at: `v x≈${x.a.x.toFixed(1)}` } : null;
  }
  return null;
};
const checkOverlap = (groups) => {
  const conflicts = [];
  for (let i = 0; i < groups.length; i++) for (let j = i + 1; j < groups.length; j++)
    for (const a of groups[i].segs) for (const b of groups[j].segs) {
      const o = overlap(a, b);
      if (o) conflicts.push({ pair: [groups[i].id, groups[j].id], ...o });
    }
  return { conflicts: conflicts.length, examples: conflicts.slice(0, 8) };
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S22 三条一点即开始路径
  const oneClick = {};
  for (const id of ["shape_a", "shape_b", "shape_c"]) {
    await p.keyboard.press("Escape");
    await p.locator(`.node[data-node-id=${id}]`).click();
    await p.locator(".type-row[data-type=connector]").click();
    const s = await flag(p);
    const m = await wc(p, 400, 180); await p.mouse.move(m.x, m.y); await p.waitForTimeout(60);
    const s2 = await flag(p);
    oneClick[id] = { immediatelyPending: s.pending && s.state === "pending", preview: s.preview, followsMouse: !!s.d && s.d !== s2.d };
  }
  await p.keyboard.press("Escape");
  await p.keyboard.press("Escape");
  const blank = await wc(p, 600, 590);
  await p.mouse.click(blank.x, blank.y);
  const noSel = await p.evaluate(() => BR.canvas.state.selection.size);
  await p.locator(".type-row[data-type=connector]").click();
  const toolIdle = await flag(p);
  await p.locator(".node[data-node-id=shape_a]").click();
  const afterFirstClick = await flag(p);
  out.oneClick = { selectedCases: oneClick, noSelectionSize: noSel, toolIdle, afterFirstClick,
    pass: Object.values(oneClick).every((r) => r.immediatelyPending && r.preview && r.followsMouse) && toolIdle.tool && !toolIdle.pending && toolIdle.state === "idle" && afterFirstClick.pending };
  await p.keyboard.press("Escape");

  // B) S23 解析渲染 d：无 C/Q、每段正交；预览同样
  await p.evaluate(() => {
    const mk = (id, x, y, w, h, text) => ({ id, type: "composite_shape", composite_shape: { type: "rect" }, x, y, width: w, height: h,
      z_index: 1, text: { text, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p23", title: "p23" }, nodes: [mk("a23", 200, 300, 160, 100, "a"), mk("b23", 800, 300, 160, 100, "b")] });
    window.__p23 = [0.2, 0.4, 0.6, 0.8].map((pos, i) => BoardReference.addConnector(
      { attached_object: { id: "a23", snap_to: "right", position: pos } }, { attached_object: { id: "b23", snap_to: "left", position: pos } },
      { flow: ["straight", "right_angled_polyline", "polyline", "curve"][i] }));
  });
  const ds = await p.evaluate(() => window.__p23.map((id) => ({ id, d: document.querySelector(`.node[data-node-id="${id}"] path`)?.getAttribute("d") || "", flow: BR.data.get(id).connector.shape })));
  const parsed = ds.map((r) => { const q = parseD(r.d); return { id: r.id, flow: r.flow, cmds: q.cmds, points: q.pts.length, orthogonal: orth(q.pts), noCurve: !q.cmds.some((c) => "CQAHSVTZ".includes(c)) }; });
  await p.locator(".node[data-node-id=a23]").click();
  await p.locator(".type-row[data-type=connector]").click();
  const m2 = await wc(p, 500, 200); await p.mouse.move(m2.x, m2.y); await p.waitForTimeout(60);
  const pv = parseD((await flag(p)).d || "");
  out.orthogonal = { parsed, preview: { cmds: pv.cmds, points: pv.pts.length, orthogonal: orth(pv.pts), noCurve: !pv.cmds.some((c) => "CQAHSVTZ".includes(c)) },
    pass: parsed.every((r) => r.orthogonal && r.noCurve && r.points >= 2) && orth(pv.pts) && !pv.cmds.some((c) => "CQAHSVTZ".includes(c)) };
  await p.keyboard.press("Escape");

  // C) S24 独立构造 + 自写段重叠检测
  const build = async (spec) => p.evaluate((spec) => {
    const nodes = spec.nodes.map((n) => ({ id: n.id, type: "composite_shape", composite_shape: { type: "rect" }, x: n.x, y: n.y,
      width: n.w, height: n.h, z_index: 1, text: { text: n.id, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } }));
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p24", title: "p24" }, nodes });
    window.__p24 = spec.links.map(([s, sp, t, tp]) => BoardReference.addConnector(
      { attached_object: { id: s, snap_to: "right", position: sp } }, { attached_object: { id: t, snap_to: "left", position: tp } }, { flow: "right_angled_polyline" }));
  }, spec);
  const segmentsOf = () => p.evaluate(() => window.__p24.map((id) => ({
    id, points: BR.render.connectorGeometry(BR.data.get(id), BR.data.board).points,
  })));
  const cfg1 = { nodes: [{ id: "a24", x: 200, y: 300, w: 160, h: 100 }, { id: "b24", x: 800, y: 100, w: 160, h: 90 },
    { id: "c24", x: 800, y: 300, w: 160, h: 90 }, { id: "d24", x: 800, y: 500, w: 160, h: 90 }],
    links: [["a24", .3, "b24", .3], ["a24", .5, "b24", .5], ["a24", .7, "b24", .7], ["a24", .4, "c24", .4], ["a24", .6, "c24", .6], ["a24", .5, "d24", .5]] };
  await build(cfg1);
  const raw1 = await segmentsOf();
  const groups1 = raw1.map((g) => ({ id: g.id, segs: segments(g.points), orthogonal: orth(g.points) }));
  const res1 = { ...checkOverlap(groups1), orthogonal: groups1.every((g) => g.orthogonal), lines: groups1.length };

  const cfg2 = { nodes: [{ id: "x1", x: 160, y: 220, w: 140, h: 80 }, { id: "x2", x: 160, y: 460, w: 140, h: 80 },
    { id: "y1", x: 760, y: 170, w: 140, h: 80 }, { id: "y2", x: 760, y: 350, w: 140, h: 80 }, { id: "y3", x: 760, y: 530, w: 140, h: 80 }],
    links: [["x1", .2, "y1", .2], ["x1", .4, "y1", .4], ["x1", .6, "y2", .6], ["x1", .8, "y3", .8],
      ["x2", .2, "y1", .2], ["x2", .5, "y2", .5], ["x2", .8, "y3", .8], ["x1", .5, "y3", .5]] };
  await build(cfg2);
  const raw2 = await segmentsOf();
  const groups2 = raw2.map((g) => ({ id: g.id, segs: segments(g.points), orthogonal: orth(g.points) }));
  const res2 = { ...checkOverlap(groups2), orthogonal: groups2.every((g) => g.orthogonal), lines: groups2.length };
  // 拖动一个源元素后复测
  const c2 = await p.evaluate(() => { const r = document.querySelector('.node[data-node-id="x1"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(c2.x, c2.y); await p.mouse.down(); await p.mouse.move(c2.x + 40, c2.y + 25, { steps: 12 }); await p.mouse.up();
  await p.waitForTimeout(80);
  const raw3 = await segmentsOf();
  const groups3 = raw3.map((g) => ({ id: g.id, segs: segments(g.points), orthogonal: orth(g.points) }));
  const res3 = { ...checkOverlap(groups3), orthogonal: groups3.every((g) => g.orthogonal), lines: groups3.length };
  // 检测器自测：用合成段证明检测器能抓到重合（不依赖实现的 spread）
  const synthetic = checkOverlap([
    { id: "syn1", segs: segments([{ x: 100, y: 200 }, { x: 300, y: 200 }]) },
    { id: "syn2", segs: segments([{ x: 150, y: 200 }, { x: 350, y: 200 }]) },
  ]);
  const crossing = checkOverlap([
    { id: "syn3", segs: segments([{ x: 100, y: 200 }, { x: 300, y: 200 }]) },
    { id: "syn4", segs: segments([{ x: 200, y: 100 }, { x: 200, y: 300 }]) },
  ]);
  out.noOverlap = { s24Like: res1, mixed8: res2, afterDrag: res3,
    detectorSelfTest: { syntheticOverlapDetected: synthetic.conflicts > 0, crossingNotFlagged: crossing.conflicts === 0, synthetic, crossing } };
  console.log(JSON.stringify({ probe: "task-98-one-click-orthogonal-overlap", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
