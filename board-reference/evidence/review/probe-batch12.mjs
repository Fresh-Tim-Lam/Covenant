/* task-111 独立复验探针：先占有 / 层级按钮 hit-test / 画笔归属 / 分区嵌套。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const wc = (p, x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const center = (p, id) => p.evaluate((id) => { const r = document.querySelector(`.node[data-node-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
const world = (p, id) => p.evaluate((id) => { const w = BR.data.worldOf(BR.data.get(id)); return { x: +w.x.toFixed(2), y: +w.y.toFixed(2) }; }, id);
const parent = (p, id) => p.evaluate((id) => BR.data.get(id)?.parent_id ?? null, id);
const dragWorld = async (p, from, to, dx, dy) => { await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(from.x + dx, from.y + dy, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60); };
const drawSec = async (p, a, b) => {
  await p.locator(".type-row[data-type=section]").click();
  const s1 = await wc(p, a[0], a[1]), s2 = await wc(p, b[0], b[1]);
  await p.mouse.click(s1.x, s1.y); await p.mouse.click(s2.x, s2.y);
  return p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "section").at(-1).id);
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) 先占有：新分区完全包住不抢；删除原归属后无归属，新建分区首次分配
  await p.evaluate(() => {
    const sec = (id, x, y, w, h, z) => ({ id, type: "section", x, y, width: w, height: h, z_index: z, title: id, text: { text: id }, style: {} });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p111a", title: "p111a" }, nodes: [
      sec("secA", 100, 100, 400, 400, 1),
      { id: "e", type: "composite_shape", composite_shape: { type: "rect" }, x: 200, y: 200, width: 100, height: 80, z_index: 2, text: { text: "e" }, style: {} }] });
    BR.canvas.fit();
  });
  const initP = await parent(p, "e"), w0 = await world(p, "e");
  const secB = await drawSec(p, [80, 80], [520, 520]);
  const afterB = await parent(p, "e"), w1 = await world(p, "e");
  const bFrom = await wc(p, 100, 115);
  await dragWorld(p, bFrom, null, 90, 70);
  const eAfterBDrag = await world(p, "e");
  // 按 S36：先把元素主动拖出（解除归属）再删 A，否则级联会连带删除子元素
  const ec0 = await center(p, "e"); const eOut = await wc(p, 750, 600);
  await p.mouse.move(ec0.x, ec0.y); await p.mouse.down(); await p.mouse.move(eOut.x, eOut.y, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
  const eDetached = await parent(p, "e");
  await p.evaluate(() => BR.canvas.selectOnly("secA"));
  await p.keyboard.press("Delete");
  const afterDel = await parent(p, "e");
  await p.evaluate(() => BR.canvas.fit());
  const secD = await drawSec(p, [680, 530], [820, 670]);
  const afterD = await parent(p, "e"), w2 = await world(p, "e");
  out.firstOccupier = { initP, afterB, secB, eDetached, afterDel, secD, afterD,
    keptByA: initP === "secA" && afterB === "secA", noJumpOnNewSec: Math.hypot(w1.x - w0.x, w1.y - w0.y) < 2,
    bDragNoFollow: Math.hypot(eAfterBDrag.x - w1.x, eAfterBDrag.y - w1.y) < 1,
    detachedByDrag: eDetached === null, survivesDelete: await p.evaluate(() => BR.data.get("e") !== undefined),
    detachedAfterDelete: afterDel === null, assignedToD: afterD === secD };

  // B) S38 层级：elementFromPoint 命中关系
  await p.evaluate(() => {
    const mk = (id, x, y, z) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 200, height: 150, z_index: z, text: { text: id }, style: { fill_color: "#e8f1ff", border_color: "#2563eb" } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p38", title: "p38" }, nodes: [
      { id: "sec", type: "section", x: 100, y: 100, width: 600, height: 450, z_index: 1, title: "s", text: { text: "s" }, style: {} },
      mk("n1", 200, 200, 2), mk("n2", 300, 300, 3),
      { id: "p38", type: "paint", x: 260, y: 260, width: 180, height: 30, z_index: 4, paint: { type: "marker", lines: [{ x: 0, y: 15 }, { x: 180, y: 15 }], width: 10, color: "#2563eb" } }] });
    BR.canvas.fit();
  });
  const hit = () => p.evaluate(() => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(), s = BR.canvas.view.project(350, 350);
    const el = document.elementFromPoint(r.left + s.x, r.top + s.y); return el?.closest?.("[data-node-id]")?.getAttribute("data-node-id") || null; });
  const toolbar = async (id, action) => { await p.evaluate((id) => { BR.canvas.selectOnly(id); BR.ui.showToolbarForSelection(); }, id); await p.locator(`#node-toolbar button[data-action=${action}]`).click(); };
  await toolbar("n1", "front"); const hitFront = await hit();
  await toolbar("n1", "back"); const hitBack = await hit();
  await toolbar("p38", "front");
  const paintLast = await p.evaluate(() => { const ids = [...document.querySelectorAll("#layer-nodes [data-node-id]")].map((e) => e.getAttribute("data-node-id")); return { last: ids.at(-1), z: BR.data.get("p38").z_index, n1: BR.data.get("n1").z_index }; });
  await toolbar("sec", "front");
  const secLayer = await p.evaluate(() => ({ inSectionLayer: !!document.querySelector("#layer-sections [data-node-id=sec]"), hit: (() => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(), s = BR.canvas.view.project(350, 350); const el = document.elementFromPoint(r.left + s.x, r.top + s.y); return el?.closest?.("[data-node-id]")?.getAttribute("data-node-id") || null; })() }));
  out.layers = { hitFront, hitBack, paintLast, secLayer,
    pass: hitFront === "n1" && hitBack === "n2" && paintLast.last === "p38" && paintLast.z > paintLast.n1 && secLayer.inSectionLayer && secLayer.hit !== "sec" };

  // C) S39 画笔归属
  await p.evaluate(() => {
    const paint = { id: "p39", type: "paint", x: 150, y: 250, width: 120, height: 10, z_index: 2, paint: { type: "marker", lines: [{ x: 0, y: 5 }, { x: 120, y: 5 }], width: 10, color: "#2563eb" } };
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p39", title: "p39" }, nodes: [
      { id: "secA", type: "section", x: 100, y: 150, width: 300, height: 300, z_index: 1, title: "A", text: { text: "A" }, style: {} }, paint] });
    BR.canvas.fit();
  });
  const pInit = await parent(p, "p39"), pw0 = await world(p, "p39");
  const sc = await p.evaluate(() => BR.canvas.view.state.scale);
  const aFrom = await wc(p, 130, 165); await dragWorld(p, aFrom, null, 80, 60);
  const pw1 = await world(p, "p39");
  const expectedDelta = { x: 80 / sc, y: 60 / sc };
  const pc = await center(p, "p39"); const outPt = await wc(p, 750, 600);
  await p.mouse.move(pc.x, pc.y); await p.mouse.down(); await p.mouse.move(outPt.x, outPt.y, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
  const pDetached = await parent(p, "p39");
  await p.evaluate(() => BR.canvas.fit());
  const secNew = await drawSec(p, [680, 570], [820, 630]);
  const pNew = await parent(p, "p39");
  const secNew2 = await drawSec(p, [690, 575], [810, 625]);
  const pKept = await parent(p, "p39");
  out.paintOwner = { init: pInit, afterDrag: [pw1.x - pw0.x, pw1.y - pw0.y], expectedDelta, scale: sc, detached: pDetached, secNew, assigned: pNew, secNew2, kept: pKept,
    pass: pInit === "secA" && Math.hypot(pw1.x - pw0.x - expectedDelta.x, pw1.y - pw0.y - expectedDelta.y) < 2 && pDetached === null && pNew === secNew && pKept === secNew };

  // D) S40 嵌套
  await p.evaluate(() => {
    const sec = (id, x, y, w, h, z, par) => ({ id, type: "section", x, y, width: w, height: h, z_index: z, title: id, text: { text: id }, style: {}, parent_id: par });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p40", title: "p40" }, nodes: [
      sec("secA", 100, 100, 400, 400, 1), sec("secB", 50, 50, 200, 200, 2, "secA"),
      { id: "e40", type: "composite_shape", composite_shape: { type: "rect" }, x: 20, y: 20, width: 100, height: 80, z_index: 3, parent_id: "secB", text: { text: "e" }, style: {} },
      { id: "p40", type: "paint", x: 30, y: 30, width: 100, height: 10, z_index: 4, parent_id: "secB", paint: { type: "marker", lines: [{ x: 0, y: 5 }, { x: 100, y: 5 }], width: 10, color: "#2563eb" } }] });
    BR.canvas.fit();
  });
  const nw = {}; for (const id of ["secA", "secB", "e40", "p40"]) nw[id] = await world(p, id);
  const depthB = await p.evaluate(() => BR.data.depthOf("secB"));
  const dragA = await wc(p, 120, 115); await dragWorld(p, dragA, null, 80, 60);
  const nw2 = {}; for (const id of ["secA", "secB", "e40", "p40"]) nw2[id] = await world(p, id);
  const dragB = await wc(p, 240, 205); await dragWorld(p, dragB, null, 50, 40);
  const nw3 = {}; for (const id of ["secA", "secB", "e40", "p40"]) nw3[id] = await world(p, id);
  const dA = { dx: nw2.secA.x - nw.secA.x, dy: nw2.secA.y - nw.secA.y };
  const dB = { dx: nw3.secB.x - nw2.secB.x, dy: nw3.secB.y - nw2.secB.y };
  const follows = (ids, wOld, wNew, d) => ids.every((id) => Math.hypot((wNew[id].x - wOld[id].x) - d.dx, (wNew[id].y - wOld[id].y) - d.dy) < 1);
  const dragAOK = dA.dx > 20 && follows(["secB", "e40", "p40"], nw, nw2, dA);
  const dragBOK = dB.dx > 20 && Math.hypot(nw3.secA.x - nw2.secA.x, nw3.secA.y - nw2.secA.y) < 1 && follows(["e40", "p40"], nw2, nw3, dB);
  // 拖出 B 仍在 A
  await p.evaluate(() => { /* 重设嵌套 */ BR.data.createDefault(); });
  await p.evaluate(() => {
    const sec = (id, x, y, w, h, z, par) => ({ id, type: "section", x, y, width: w, height: h, z_index: z, title: id, text: { text: id }, style: {}, parent_id: par });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p40b", title: "p40b" }, nodes: [sec("secA", 100, 100, 400, 400, 1), sec("secB", 50, 50, 200, 200, 2, "secA"),
      { id: "e40", type: "composite_shape", composite_shape: { type: "rect" }, x: 20, y: 20, width: 100, height: 80, z_index: 3, parent_id: "secB", text: { text: "e" }, style: {} }] });
    BR.canvas.fit();
  });
  const ec = await center(p, "e40"); const tgt = await wc(p, 200, 430);
  await p.mouse.move(ec.x, ec.y); await p.mouse.down(); await p.mouse.move(tgt.x, tgt.y, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
  const eParent = await parent(p, "e40");
  // 深度限制
  await p.evaluate(() => {
    const sec = (id, w, h, par) => ({ id, type: "section", x: 20, y: 20, width: w, height: h, z_index: 1, title: id, text: { text: id }, style: {}, parent_id: par });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p40d", title: "p40d" }, nodes: [
      sec("s1", 900, 700), sec("s2", 800, 650, "s1"), sec("s3", 700, 600, "s2"), sec("s4", 600, 550, "s3"), sec("s5", 500, 500, "s4"), sec("s6", 400, 450, "s5")] });
    BR.canvas.fit();
  });
  const depth6 = await p.evaluate(() => BR.data.depthOf("s6"));
  const g = await drawSec(p, [220, 220], [320, 320]);
  const gInfo = await p.evaluate((id) => ({ p: BR.data.get(id).parent_id ?? null, d: BR.data.depthOf(id) }), g);
  await p.evaluate(() => BR.canvas.selectOnly("s1")); await p.keyboard.press("Delete");
  const afterCascade = await p.evaluate((id) => ({ gone: [2, 3, 4, 5, 6].every((i) => BR.data.get("s" + i) === undefined), topKept: BR.data.get(id) !== undefined }), g);
  out.nested = { initialWorld: nw, depthB, dA, dB, afterA: nw2, afterB: nw3, dragAOK, dragBOK, eParentOutsideB: eParent, depth6, gInfo, afterCascade,
    pass: depthB === 1 && dragAOK && dragBOK && eParent === "secA" && depth6 === 5 && gInfo.p === null && gInfo.d === 0 && afterCascade.gone && afterCascade.topKept };
  console.log(JSON.stringify({ probe: "task-111-firstowner-layer-paint-nested", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
