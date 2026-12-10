/* task-100 独立复验探针：自环 / 绕障 / 层级图标。自写段-bbox 相交与段重叠检测，不调实现自证函数。 */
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
const segments = (pts) => {
  const s = [];
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i];
    if (Math.hypot(b.x - a.x, b.y - a.y) <= 0.5) continue;
    s.push({ a, b, h: Math.abs(a.y - b.y) < 0.75, v: Math.abs(a.x - b.x) < 0.75 });
  }
  return s;
};
const orth = (pts) => pts.every((q, i) => i === 0 || Math.abs(q.x - pts[i - 1].x) < 0.5 || Math.abs(q.y - pts[i - 1].y) < 0.5);
// 段是否进入 bbox 内部（边界不算；重叠 >1px 才算穿入）
const segHitsBbox = (s, b, margin = 1, min = 1) => {
  if (s.h && s.a.y > b.y + margin && s.a.y < b.y + b.height - margin) {
    return Math.min(Math.max(s.a.x, s.b.x), b.x + b.width - margin) - Math.max(Math.min(s.a.x, s.b.x), b.x + margin) > min;
  }
  if (s.v && s.a.x > b.x + margin && s.a.x < b.x + b.width - margin) {
    return Math.min(Math.max(s.a.y, s.b.y), b.y + b.height - margin) - Math.max(Math.min(s.a.y, s.b.y), b.y + margin) > min;
  }
  return false;
};
const parseD = (d) => {
  const cmds = [...new Set((d.replace(/[\d.,\s-]/g, "") || "").split(""))];
  const pts = []; const re = /[ML]\s*(-?\d+(?:\.\d+)?)[, ]\s*(-?\d+(?:\.\d+)?)/g; let m;
  while ((m = re.exec(d))) pts.push({ x: Number(m[1]), y: Number(m[2]) });
  return { cmds, pts };
};
const overlap = (x, y, tol = 0.75, min = 1) => {
  if (x.h && y.h && Math.abs(x.a.y - y.a.y) < tol) {
    const o = Math.min(Math.max(x.a.x, x.b.x), Math.max(y.a.x, y.b.x)) - Math.max(Math.min(x.a.x, x.b.x), Math.min(y.a.x, y.b.x));
    return o > min ? { o: Number(o.toFixed(2)), at: `h y≈${x.a.y.toFixed(1)}` } : null;
  }
  if (x.v && y.v && Math.abs(x.a.x - y.a.x) < tol) {
    const o = Math.min(Math.max(x.a.y, x.b.y), Math.max(y.a.y, y.b.y)) - Math.max(Math.min(x.a.y, x.b.y), Math.min(y.a.y, y.b.y));
    return o > min ? { o: Number(o.toFixed(2)), at: `v x≈${x.a.x.toFixed(1)}` } : null;
  }
  return null;
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S25 自环：真实事件建环 + 独立几何
  await p.evaluate(() => {
    const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "rect" }, x, y, width: w, height: h,
      z_index: 1, text: { text: id, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p25", title: "p25" },
      nodes: [mk("self25", 400, 300, 180, 110), mk("other1", 100, 600, 120, 70), mk("other2", 900, 600, 120, 70)] });
  });
  await p.locator(".node[data-node-id=self25]").click();
  await p.locator(".type-row[data-type=connector]").click();
  const pending = await p.evaluate(() => BR.connectorTool.isPending());
  await p.locator(".node[data-node-id=self25]").click();
  const loop = await p.evaluate(() => {
    const cs = BR.data.board.nodes.filter((n) => n.type === "connector");
    const c = cs[cs.length - 1];
    const g = BR.render.connectorGeometry(c, BR.data.board);
    const d = document.querySelector(`.node[data-node-id="${c.id}"] path`)?.getAttribute("d") || "";
    return { count: cs.length, start: c.connector.start.attached_object.id, end: c.connector.end.attached_object.id,
      points: g.points, d, bbox: BR.data.worldOf(BR.data.get("self25")) };
  });
  // 再建一条普通线，检查自环不与其它线共线重叠
  await p.evaluate(() => BoardReference.addConnector(
    { attached_object: { id: "other1", snap_to: "right", position: 0.5 } }, { attached_object: { id: "other2", snap_to: "left", position: 0.5 } }, { flow: "right_angled_polyline" }));
  const all = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").map((c) => ({ id: c.id, points: BR.render.connectorGeometry(c, BR.data.board).points })));
  const loopSegs = segments(loop.points);
  const others = all.filter((g) => g.id !== all.find((x) => JSON.stringify(x.points) === JSON.stringify(loop.points))?.id);
  let xOverlaps = 0;
  for (const g of others) for (const a of loopSegs) for (const b of segments(g.points)) if (overlap(a, b)) xOverlaps++;
  const parsedLoop = parseD(loop.d);
  out.selfLoop = { pending, created: loop.count === 1, sameElement: loop.start === "self25" && loop.end === "self25",
    points: loop.points.length, orthogonal: orth(loop.points), cmds: parsedLoop.cmds,
    segmentsInsideOwnBbox: loopSegs.filter((s) => segHitsBbox(s, loop.bbox)).length,
    overlapWithOtherLines: xOverlaps };

  // B) S26 绕障：终点/预览/最终路径都不穿障碍
  await p.evaluate(() => {
    const mk = (id, x, y, w, h) => ({ id, type: "composite_shape", composite_shape: { type: "rect" }, x, y, width: w, height: h,
      z_index: 1, text: { text: id, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p26", title: "p26" },
      nodes: [mk("a26", 200, 300, 120, 80), mk("b26", 800, 300, 120, 80), mk("obs26", 500, 260, 120, 120)] });
    window.__obs = BR.data.worldOf(BR.data.get("obs26"));
  });
  // 预览：从 a26 进入 pending，鼠标扫过障碍区域
  await p.locator(".node[data-node-id=a26]").click();
  await p.locator(".type-row[data-type=connector]").click();
  const mid = await wc(p, 560, 320); await p.mouse.move(mid.x, mid.y); await p.waitForTimeout(80);
  const pv = parseD(await p.evaluate(() => document.querySelector("#cvn-temp path.route-preview")?.getAttribute("d") || ""));
  const target = await wc(p, 800, 340); await p.mouse.move(target.x, target.y); await p.waitForTimeout(80);
  const pv2 = parseD(await p.evaluate(() => document.querySelector("#cvn-temp path.route-preview")?.getAttribute("d") || ""));
  await p.locator(".node[data-node-id=b26]").click();
  const fin = await p.evaluate(() => {
    const cs = BR.data.board.nodes.filter((n) => n.type === "connector");
    const c = cs[cs.length - 1];
    return { points: BR.render.connectorGeometry(c, BR.data.board).points,
      d: document.querySelector(`.node[data-node-id="${c.id}"] path`)?.getAttribute("d") || "", count: cs.length };
  });
  const obs = await p.evaluate(() => window.__obs);
  const finParsed = parseD(fin.d);
  out.obstacle = { previewMidOrthogonal: orth(pv.pts) && pv.cmds.every((c) => "ML".includes(c)),
    previewAtTargetOrthogonal: orth(pv2.pts) && pv2.cmds.every((c) => "ML".includes(c)),
    previewSegmentsInsideObstacle: segments(pv2.pts).filter((s) => segHitsBbox(s, obs)).length,
    finalSegmentsInsideObstacle: segments(fin.points).filter((s) => segHitsBbox(s, obs)).length,
    finalOrthogonal: orth(fin.points), finalCmds: finParsed.cmds, finalPoints: fin.points.length, connected: fin.count === 1 };

  // C) S27 图标
  await p.locator(".node[data-node-id=a26]").click();
  const icons = await p.evaluate(() => {
    const read = (a) => { const b = document.querySelector(`#node-toolbar [data-action=${a}]`); return { title: b.title, aria: b.getAttribute("aria-label"), paths: b.querySelectorAll("svg path").length }; };
    return { front: read("front"), back: read("back") };
  });
  await p.locator(".node[data-node-id=a26]").click({ button: "right" });
  icons.menuCount = await p.evaluate(() => document.querySelectorAll("#cvn-context button").length);
  icons.menuLabels = await p.evaluate(() => [...document.querySelectorAll("#cvn-context button")].map((b) => b.textContent.trim()));
  out.icons = { ...icons, pass: icons.front.title === "置顶" && icons.front.aria === "置顶" && icons.front.paths >= 3 &&
    icons.back.title === "置底" && icons.back.aria === "置底" && icons.back.paths >= 3 &&
    icons.menuLabels.includes("置顶") && icons.menuLabels.includes("置底") };
  console.log(JSON.stringify({ probe: "task-100-selfloop-obstacle-icons", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
