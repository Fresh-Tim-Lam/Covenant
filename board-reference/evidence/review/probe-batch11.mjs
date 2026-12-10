/* task-108 独立复验探针：两点式绘制 / 实时归属 / 右键平移（真实事件，逐帧/逐态采样）。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const sp = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); return { x: r.left + x, y: r.top + y }; }, { x, y });
const wc = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A1) 10 种类型两点式：激活无预览 → 首点有预览且两位置尺寸不同 → 第二点 bbox=两点矩形
  const types = [
    ["rect", "shape"], ["round_rect", "shape"], ["ellipse", "shape"], ["diamond", "shape"], ["triangle", "shape"],
    ["hexagon", "shape"], ["star", "shape"], ["text_shape", "type"], ["sticky_note", "type"], ["section", "type"],
  ];
  const drawRows = [];
  for (const [key, kind] of types) {
    await p.evaluate(() => BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p108", title: "p108" }, nodes: [] }));
    await p.locator(`.type-row[${kind === "shape" ? "data-shape" : "data-type"}=${key}]`).click();
    const pre = await p.evaluate(() => ({ state: BR.sectionTool.state(), preview: !!document.querySelector("#cvn-temp .draw-preview") }));
    const a = await sp(p, 350, 180); await p.mouse.click(a.x, a.y);
    const first = await p.evaluate(() => ({ state: BR.sectionTool.state(), preview: !!document.querySelector("#cvn-temp .draw-preview") }));
    const b1 = await sp(p, 450, 240); await p.mouse.move(b1.x, b1.y); await p.waitForTimeout(40);
    const s1 = await p.evaluate(() => { const e = document.querySelector("#cvn-temp .draw-preview"); const b = e.getBBox(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
    const b2 = await sp(p, 530, 300); await p.mouse.move(b2.x, b2.y); await p.waitForTimeout(40);
    const s2 = await p.evaluate(() => { const e = document.querySelector("#cvn-temp .draw-preview"); const b = e.getBBox(); return { w: Math.round(b.width), h: Math.round(b.height) }; });
    await p.mouse.click(b2.x, b2.y);
    const made = await p.evaluate(() => { const ns = BR.data.board.nodes; const n = ns[ns.length - 1]; return { count: ns.length, type: n.type, subtype: n.composite_shape?.type || null, x: Math.round(n.x), y: Math.round(n.y), w: Math.round(n.width), h: Math.round(n.height) }; });
    const exp = await p.evaluate(() => { const a = BR.canvas.view.unproject(350, 180), b = BR.canvas.view.unproject(530, 300); return { x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)), w: Math.round(Math.abs(b.x - a.x)), h: Math.round(Math.abs(b.y - a.y)) }; });
    drawRows.push({ key, armedNoPreview: pre.state === "armed" && !pre.preview, firstPreview: first.state === "firstCorner" && first.preview,
      previewGrew: s2.w > s1.w && s2.h > s1.h, s1, s2, made, exp,
      bboxOK: Math.abs(made.x - exp.x) <= 2 && Math.abs(made.y - exp.y) <= 2 && Math.abs(made.w - exp.w) <= 2 && Math.abs(made.h - exp.h) <= 2 });
  }
  out.twoPointDraw = { rows: drawRows, pass: drawRows.every((r) => r.armedNoPreview && r.firstPreview && r.previewGrew && r.bboxOK) };

  // A2) 反向 + <24px 取消 + Esc + 右键取消
  await p.evaluate(() => BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p108b", title: "p108b" }, nodes: [] }));
  await p.locator(".type-row[data-shape=diamond]").click();
  const f = await sp(p, 500, 320); await p.mouse.click(f.x, f.y);
  const r1 = await sp(p, 700, 470); await p.mouse.move(r1.x, r1.y); await p.waitForTimeout(40);
  const r2 = await sp(p, 340, 190); await p.mouse.move(r2.x, r2.y); await p.waitForTimeout(40);
  await p.mouse.click(r2.x, r2.y);
  const reverse = await p.evaluate(() => { const n = BR.data.board.nodes[0]; return { x: n.x, y: n.y, w: n.width, h: n.height }; });
  const reverseExp = await p.evaluate(() => { const a = BR.canvas.view.unproject(500, 320), b = BR.canvas.view.unproject(340, 190); return { x: Math.round(Math.min(a.x, b.x)), y: Math.round(Math.min(a.y, b.y)), w: Math.round(Math.abs(b.x - a.x)), h: Math.round(Math.abs(b.y - a.y)) }; });
  const cancels = {};
  // <24px 取消
  await p.locator(".type-row[data-shape=ellipse]").click();
  const q1 = await sp(p, 600, 400); await p.mouse.click(q1.x, q1.y);
  const q2 = await sp(p, 618, 400); await p.mouse.click(q2.x, q2.y);
  cancels.small = await p.evaluate(() => ({ nodes: BR.data.board.nodes.length, state: BR.sectionTool.state() }));
  // Esc
  await p.locator(".type-row[data-shape=ellipse]").click();
  await p.mouse.click(q1.x, q1.y); await p.keyboard.press("Escape");
  cancels.esc = await p.evaluate(() => ({ nodes: BR.data.board.nodes.length, state: BR.sectionTool.state(), preview: !!document.querySelector("#cvn-temp .draw-preview") }));
  // 右键
  await p.locator(".type-row[data-shape=ellipse]").click();
  await p.mouse.click(q1.x, q1.y);
  const q3 = await sp(p, 700, 500); await p.mouse.click(q3.x, q3.y, { button: "right" });
  cancels.right = await p.evaluate(() => ({ nodes: BR.data.board.nodes.length, state: BR.sectionTool.state(), menu: !!document.querySelector("#cvn-context") }));
  out.reverseAndCancel = { reverse, reverseExp, reverseOK: ["x", "y", "w", "h"].every((k) => Math.abs(reverse[k] - reverseExp[k]) <= 2), cancels,
    pass: ["x", "y", "w", "h"].every((k) => Math.abs(reverse[k] - reverseExp[k]) <= 2) && cancels.small.nodes === 1 && cancels.esc.nodes === 1 && !cancels.esc.preview && cancels.right.nodes === 1 && !cancels.right.menu };

  // B) S33 实时归属：拖拽中逐帧采样（未松手 parent 已变、世界坐标不跳）
  await p.evaluate(() => {
    const mk = (id, type, x, y, w, h, z) => ({ id, type, x, y, width: w, height: h, z_index: z, title: id, text: { text: id, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p33", title: "p33" }, nodes: [mk("secA", "section", 100, 150, 300, 300, 1), mk("secB", "section", 600, 150, 300, 300, 2), { ...mk("e33", "composite_shape", 150, 250, 100, 80, 3), composite_shape: { type: "round_rect" } }] });
    BR.canvas.fit();
  });
  const c0 = await p.evaluate(() => { const r = document.querySelector('.node[data-node-id="e33"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const t1 = await wc(p, 450, 300);
  await p.mouse.move(c0.x, c0.y); await p.mouse.down();
  const samples1 = [];
  for (let i = 1; i <= 30; i++) { const x = c0.x + ((t1.x - c0.x) * i) / 30, y = c0.y + ((t1.y - c0.y) * i) / 30; await p.mouse.move(x, y); samples1.push(await p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const w = BR.canvas.view.unproject(x - r.left, y - r.top); const n = BR.data.get("e33"), a = BR.data.worldOf(n); return { parent: n.parent_id ?? null, err: +Math.hypot(a.x + n.width / 2 - w.x, a.y + n.height / 2 - w.y).toFixed(2) }; }, { x, y })); }
  const mid = samples1[samples1.length - 1];
  const t2 = await wc(p, 750, 300);
  const samples2 = [];
  for (let i = 1; i <= 30; i++) { const x = t1.x + ((t2.x - t1.x) * i) / 30, y = t1.y + ((t2.y - t1.y) * i) / 30; await p.mouse.move(x, y); samples2.push(await p.evaluate(() => { const n = BR.data.get("e33"); return { parent: n.parent_id ?? null }; })); }
  await p.mouse.up();
  const after = await p.evaluate(() => BR.data.get("e33").parent_id ?? null);
  out.liveOwnership = { initial: "secA", beforeReleaseMid: mid, beforeReleaseIntoB: samples2[samples2.length - 1], afterRelease: after,
    midDetached: mid.parent === null && mid.err < 2, intoBAfterRelease: samples2[samples2.length - 1].parent === "secB" && after === "secB",
    maxWorldError: Math.max(...samples1.map((s) => s.err)) };

  // C) S34 分区绘制即归属 + 后来者优先
  await p.evaluate(() => {
    const mk = (id, x, y, w, h, z) => ({ id, type: "section", x, y, width: w, height: h, z_index: z, title: id, text: { text: id, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p34", title: "p34" }, nodes: [mk("secA", 100, 100, 300, 300, 1),
      { id: "e34", type: "composite_shape", composite_shape: { type: "round_rect" }, x: 150, y: 150, width: 100, height: 100, z_index: 2, text: { text: "e34", font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } }] });
    BR.canvas.fit();
  });
  const w0 = await p.evaluate(() => BR.data.worldOf(BR.data.get("e34")));
  const drawSec = async (a, b) => {
    await p.locator(".type-row[data-type=section]").click();
    const s1 = await wc(p, a[0], a[1]), s2 = await wc(p, b[0], b[1]);
    await p.mouse.click(s1.x, s1.y); await p.mouse.click(s2.x, s2.y);
    return p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "section").at(-1).id);
  };
  const sec1 = await drawSec([120, 120], [300, 300]);
  const st1 = await p.evaluate((id) => ({ parent: BR.data.get("e34").parent_id, z: BR.data.get(id).z_index, w: BR.data.worldOf(BR.data.get("e34")) }), sec1);
  // 与 S34 一致：先拖动已归属分区，让元素随之前移，再画第二个分区形成“双全覆盖”
  const fromSec = await wc(p, 140, 135);
  await p.mouse.move(fromSec.x, fromSec.y); await p.mouse.down(); await p.mouse.move(fromSec.x + 80, fromSec.y + 60, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
  const w1 = await p.evaluate(() => BR.data.worldOf(BR.data.get("e34")));
  const sec2 = await drawSec([160, 120], [360, 320]);
  const st2 = await p.evaluate((id) => ({ parent: BR.data.get("e34").parent_id, z: BR.data.get(id).z_index, w: BR.data.worldOf(BR.data.get("e34")) }), sec2);
  out.sectionDrawOwner = { initial: "secA", first: { parent: st1.parent, z: st1.z, w: [st1.w.x, st1.w.y] }, sec1, sec2,
    second: { parent: st2.parent, z: st2.z, w: [st2.w.x, st2.w.y] }, afterDragWorld: [w1.x, w1.y],
    firstImmediate: st1.parent === sec1 && Math.hypot(st1.w.x - w0.x, st1.w.y - w0.y) < 2,
    laterWins: st2.parent === sec2 && st2.z > st1.z && Math.hypot(st2.w.x - w1.x, st2.w.y - w1.y) < 2 };

  // D) S35 右键拖平移 vs 右键点击菜单（清掉前几节写入的 localStorage，恢复示例画板）
  await p.evaluate(() => { BR.data.createDefault(); BR.render.draw(); if (BR.ui?.refreshList) BR.ui.refreshList(); BR.canvas.fit(); });
  await p.waitForTimeout(200);
  const pan0 = await p.evaluate(() => ({ tx: BR.canvas.view.state.tx, ty: BR.canvas.view.state.ty, w: BR.data.worldOf(BR.data.get("shape_a")) }));
  const from = await sp(p, 600, 590);
  await p.mouse.move(from.x, from.y); await p.mouse.down({ button: "right" });
  await p.mouse.move(from.x + 80, from.y + 40, { steps: 10 });
  const during = await p.evaluate(() => ({ tx: BR.canvas.view.state.tx, ty: BR.canvas.view.state.ty, menu: !!document.querySelector("#cvn-context"), cursor: document.getElementById("stage").style.cursor, w: BR.data.worldOf(BR.data.get("shape_a")) }));
  await p.mouse.up({ button: "right" });
  const blankPt = await sp(p, 600, 590); await p.mouse.click(blankPt.x, blankPt.y, { button: "right" });
  const blankMenu = await p.evaluate(() => [...document.querySelectorAll("#cvn-context button")].map((b) => b.dataset.key));
  await p.keyboard.press("Escape");
  await p.locator(".node[data-node-id=shape_a]").click({ button: "right" });
  const elemMenu = await p.evaluate(() => [...document.querySelectorAll("#cvn-context button")].map((b) => b.dataset.key));
  await p.keyboard.press("Escape");
  await p.locator(".node[data-node-id=conn_1]").click({ button: "right" });
  const connMenu = await p.evaluate(() => [...document.querySelectorAll("#cvn-context button")].map((b) => b.dataset.key));
  await p.keyboard.press("Escape");
  const beforeElem = await p.evaluate(() => ({ tx: BR.canvas.view.state.tx, w: BR.data.worldOf(BR.data.get("shape_a")) }));
  const ec = await p.evaluate(() => { const r = document.querySelector('.node[data-node-id="shape_a"]').getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(ec.x, ec.y); await p.mouse.down({ button: "right" }); await p.mouse.move(ec.x + 90, ec.y + 50, { steps: 10 });
  const elemDragDuring = await p.evaluate(() => ({ menu: !!document.querySelector("#cvn-context"), w: BR.data.worldOf(BR.data.get("shape_a")), cursor: document.getElementById("stage").style.cursor }));
  await p.mouse.up({ button: "right" });
  const afterElem = await p.evaluate(() => ({ tx: BR.canvas.view.state.tx, w: BR.data.worldOf(BR.data.get("shape_a")), cursor: document.getElementById("stage").style.cursor }));
  out.rightDrag = { pan0, during, blankMenu, elemMenu, connMenu, beforeElem, elemDragDuring, afterElem,
    blankDragPans: (during.tx !== pan0.tx || during.ty !== pan0.ty) && !during.menu && Math.hypot(during.w.x - pan0.w.x, during.w.y - pan0.w.y) < 1,
    threeMenus: blankMenu.length >= 4 && elemMenu.includes("lock") && connMenu.includes("arrow"),
    elemDragPans: Math.abs(afterElem.tx - beforeElem.tx) > 20 && !elemDragDuring.menu && Math.hypot(afterElem.w.x - beforeElem.w.x, afterElem.w.y - beforeElem.w.y) < 1 && afterElem.cursor === "default" };
  console.log(JSON.stringify({ probe: "task-108-two-point-live-pan", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
