/* task-96 独立几何校验：S19 边界 / S20 垂直插入 / S21 多线不重合。
 * 不调用 BR.anchor.distanceToBoundary 等实现自带校验；用渲染出的 SVG path 采样 + 自写公式。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);

  // A) S19：用渲染 path 采样独立计算锚点到形状边界距离
  await p.evaluate(() => {
    const specs = [
      { t: "rect", x: 100, y: 100, w: 150, h: 90 }, { t: "diamond", x: 350, y: 100, w: 150, h: 90 },
      { t: "triangle", x: 600, y: 100, w: 150, h: 90 }, { t: "hexagon", x: 100, y: 300, w: 150, h: 90 },
      { t: "star", x: 350, y: 300, w: 150, h: 90 }, { t: "ellipse", x: 600, y: 300, w: 150, h: 90 },
    ];
    const nodes = specs.map((s, i) => ({ id: "s_" + s.t, type: "composite_shape", composite_shape: { type: s.t }, x: s.x, y: s.y,
      width: s.w, height: s.h, z_index: i + 1, text: { text: s.t, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } }));
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_probe19", title: "probe19" }, nodes });
  });
  out.boundary = await p.evaluate(() => {
    const types = ["rect", "diamond", "triangle", "hexagon", "star", "ellipse"];
    const sides = ["top", "right", "bottom", "left"];
    const positions = [0.1, 0.25, 0.5, 0.75, 0.9];
    const res = {};
    for (const t of types) {
      const n = BR.data.get("s_" + t);
      const path = document.querySelector(`.node[data-node-id="s_${t}"] path`);
      const L = path.getTotalLength();
      const pts = [];
      for (let i = 0; i <= 600; i++) { const q = path.getPointAtLength((L * i) / 600); pts.push({ x: q.x, y: q.y }); }
      const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      const nearest = (a) => pts.reduce((m, q) => Math.min(m, dist(a, q)), Infinity);
      let maxD = 0, checked = 0, worst = null;
      for (const side of sides) for (const pos of positions) {
        const a = BR.anchor.point(n, side, pos);
        const d = nearest(a); checked++;
        if (d > maxD) { maxD = d; worst = { side, pos, d: Number(d.toFixed(3)) }; }
      }
      const rp = BR.anchor.point(n, "right", 0.25);
      const bbox = { x: n.x + n.width, y: n.y + n.height * 0.25 };
      res[t] = { checked, maxBoundaryDistance: Number(maxD.toFixed(3)), worst, bboxDeviation: Number(dist(rp, bbox).toFixed(3)),
        rectExact: t === "rect" ? dist(rp, bbox) < 1e-6 : null };
    }
    return res;
  });

  // B) S20：自写角度公式，独立算首末段与法线夹角、stub 长度
  await p.evaluate(() => {
    const mk = (id, type, x, y, w, h, text) => ({ id, type: "composite_shape", composite_shape: { type }, x, y, width: w, height: h,
      z_index: 1, text: { text, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } });
    const nodes = [mk("ctr", "rect", 400, 300, 160, 100, "c"), mk("t_top", "rect", 400, 100, 140, 80, "t"),
      mk("t_right", "rect", 700, 310, 140, 80, "r"), mk("t_bottom", "rect", 400, 500, 140, 80, "b"), mk("t_left", "rect", 100, 310, 140, 80, "l")];
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_probe20", title: "probe20" }, nodes });
    window.__c = [
      BoardReference.addConnector({ attached_object: { id: "ctr", snap_to: "top", position: 0.5 } }, { attached_object: { id: "t_top", snap_to: "bottom", position: 0.5 } }, { flow: "straight" }),
      BoardReference.addConnector({ attached_object: { id: "ctr", snap_to: "right", position: 0.5 } }, { attached_object: { id: "t_right", snap_to: "left", position: 0.5 } }, { flow: "right_angled_polyline" }),
      BoardReference.addConnector({ attached_object: { id: "ctr", snap_to: "bottom", position: 0.5 } }, { attached_object: { id: "t_bottom", snap_to: "top", position: 0.5 } }, { flow: "polyline" }),
      BoardReference.addConnector({ attached_object: { id: "ctr", snap_to: "left", position: 0.5 } }, { attached_object: { id: "t_left", snap_to: "right", position: 0.5 } }, { flow: "curve" }),
    ];
  });
  out.perpendicular = await p.evaluate(() => {
    const N = { top: { x: 0, y: -1 }, right: { x: 1, y: 0 }, bottom: { x: 0, y: 1 }, left: { x: -1, y: 0 } };
    const angle = (v, n) => { const d = Math.abs(v.x * n.x + v.y * n.y) / (Math.hypot(v.x, v.y) || 1); return Math.acos(Math.min(1, d)) * 180 / Math.PI; };
    const rows = window.__c.map((id) => {
      const c = BR.data.get(id), pts = BR.render.connectorGeometry(c, BR.data.board).points;
      const a = pts[0], b = pts[1], y = pts[pts.length - 2], z = pts[pts.length - 1];
      const ss = c.connector.start.attached_object.snap_to, es = c.connector.end.attached_object.snap_to;
      return { flow: c.connector.shape, startSide: ss, endSide: es,
        startLen: Number(Math.hypot(b.x - a.x, b.y - a.y).toFixed(2)), endLen: Number(Math.hypot(z.x - y.x, z.y - y.y).toFixed(2)),
        startAngle: Number(angle({ x: b.x - a.x, y: b.y - a.y }, N[ss]).toFixed(2)),
        endAngle: Number(angle({ x: z.x - y.x, y: z.y - y.y }, N[es]).toFixed(2)) };
    });
    return { rows, maxAngle: Math.max(...rows.flatMap((r) => [r.startAngle, r.endAngle])), minStub: Math.min(...rows.flatMap((r) => [r.startLen, r.endLen])),
      flows: [...new Set(rows.map((r) => r.flow))] };
  });

  // C) S21：三线路径采样互异 + 平行段间距 + 拖动后复测
  await p.evaluate(() => {
    const mk = (id, x, y, w, h, text) => ({ id, type: "composite_shape", composite_shape: { type: "rect" }, x, y, width: w, height: h,
      z_index: 1, text: { text, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_probe21", title: "probe21" }, nodes: [mk("a21", 200, 250, 160, 100, "a"), mk("b21", 700, 250, 160, 100, "b")] });
    window.__p21 = [0.35, 0.5, 0.65].map((pos) => BoardReference.addConnector(
      { attached_object: { id: "a21", snap_to: "right", position: pos } }, { attached_object: { id: "b21", snap_to: "left", position: pos } }, { flow: "right_angled_polyline" }));
  });
  const measure21 = () => p.evaluate(() => {
    const gs = window.__p21.map((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board).points);
    const mids = gs.map((g) => g[Math.floor(g.length / 2)].y).sort((a, b) => a - b);
    const keys = new Set(gs.map((g) => JSON.stringify(g)));
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    let minCross = Infinity;
    for (let i = 0; i < gs.length; i++) for (let j = i + 1; j < gs.length; j++) {
      let m = Infinity;
      for (const a of gs[i]) for (const b of gs[j]) m = Math.min(m, dist(a, b));
      minCross = Math.min(minCross, m);
    }
    return { middleYs: mids.map((v) => Number(v.toFixed(2))), gaps: [mids[1] - mids[0], mids[2] - mids[1]].map((v) => Number(v.toFixed(2))),
      distinctPaths: keys.size === 3, minCrossPointDistance: Number(minCross.toFixed(2)) };
  });
  const beforeDrag = await measure21();
  const nodeCenter = await p.evaluate(() => { const r = document.querySelector('.node[data-node-id="a21"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(nodeCenter.x, nodeCenter.y); await p.mouse.down(); await p.mouse.move(nodeCenter.x + 45, nodeCenter.y + 20, { steps: 12 }); await p.mouse.up();
  await p.waitForTimeout(80);
  const afterDrag = await measure21();
  out.parallel = { beforeDrag, afterDrag };
  console.log(JSON.stringify({ probe: "task-96-independent-geometry", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
