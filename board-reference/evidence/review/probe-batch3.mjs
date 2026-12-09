/* task-89 独立复验探针：真实鼠标事件验证 连线实时路由/工具栏连线/两点分区/独立锚点。
 * 只读：不改源码/剧本/截图，只打印探测结果。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const open = async () => {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350); return p;
};
const wc = (p, x, y) => p.evaluate(({ x, y }) => {
  const r = document.querySelector("#canvas-wrap").getBoundingClientRect();
  const s = BR.canvas.view.project(x, y);
  return { x: r.left + s.x, y: r.top + s.y };
}, { x, y });
const route = (p) => p.evaluate(() => {
  const path = document.querySelector("#cvn-temp path.route-preview");
  return { exists: !!path, d: path?.getAttribute("d") || null, bends: ((path?.getAttribute("d") || "").match(/L/g) || []).length,
    halo: !!document.querySelector("#cvn-temp .snap-halo"), mark: !!document.querySelector("#cvn-temp .snap-mark") };
});
const countConn = (p) => p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").length);
try {
  // A) 实时正交路由 + 吸附高亮 + 拖到空白松手行为
  {
    const p = await open();
    const c0 = await countConn(p);
    await p.locator(".node[data-node-id=shape_a]").click();
    await p.locator("#node-toolbar [data-action=connect]").click();
    const a = await wc(p, 195, 206);
    await p.mouse.move(a.x, a.y); await p.mouse.down();
    const m1 = await wc(p, 330, 260); await p.mouse.move(m1.x, m1.y, { steps: 8 }); await p.waitForTimeout(120);
    const r1 = await route(p);
    const m2 = await wc(p, 430, 150); await p.mouse.move(m2.x, m2.y, { steps: 8 }); await p.waitForTimeout(120);
    const r2 = await route(p);
    const t = await wc(p, 480, 200); await p.mouse.move(t.x, t.y, { steps: 10 }); await p.waitForTimeout(120);
    const r3 = await route(p);
    await p.mouse.up();
    const c1 = await countConn(p);
    out.liveRoute = { mid1: r1, mid2: r2, atTarget: r3, followsMouse: r1.exists && r2.exists && r1.d !== r2.d && r1.bends >= 2 && r2.bends >= 2,
      snapHighlight: r3.halo && r3.mark, connectorsBefore: c0, connectorsAfter: c1 };
    // 空白处松手：重新进入连线模式后再拖
    await p.locator(".node[data-node-id=shape_a]").click();
    await p.locator("#node-toolbar [data-action=connect]").click();
    const modeBeforeBlank = await p.evaluate(() => ({ mode: BR.canvas.state.mode, tool: BR.canvas.state.connectorTool }));
    const cBeforeBlank = await countConn(p);
    const blankA = await wc(p, 195, 206);
    const blankB = await wc(p, 1080, 660);
    await p.mouse.move(blankA.x, blankA.y); await p.mouse.down(); await p.mouse.move(blankB.x, blankB.y, { steps: 10 }); await p.waitForTimeout(100);
    const blankDuring = await route(p);
    await p.mouse.up();
    const afterBlank = await p.evaluate(() => ({ mode: BR.canvas.state.mode, connectorTool: BR.canvas.state.connectorTool,
      connectors: BR.data.board.nodes.filter((n) => n.type === "connector").map((n) => ({ id: n.id, start: n.connector.start, end: n.connector.end })) }));
    out.blankDrop = { modeBeforeBlank, connectorsBefore: cBeforeBlank, during: blankDuring, connectorsAfter: await countConn(p), afterBlank };
    await p.close();
  }

  // B) 工具栏顺序 + 点击连线按钮
  {
    const p = await open();
    await p.locator(".node[data-node-id=shape_a]").click();
    const order = await p.evaluate(() => [...document.querySelectorAll("#node-toolbar button")].filter((b) => !b.hidden).map((b) => b.dataset.action).join(","));
    await p.locator("#node-toolbar [data-action=connect]").click();
    const st = await p.evaluate(() => ({ mode: BR.canvas.state.mode, tool: BR.canvas.state.connectorTool }));
    out.toolbar = { order, expected: "edit,connect,duplicate,lock,front,back,delete", state: st };
    await p.close();
  }

  // C) 两点分区状态机 + Esc/右键取消
  {
    const p = await open();
    const n0 = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "section").length);
    await p.locator(".type-row[data-type=section]").click();
    const s0 = await p.evaluate(() => ({ state: BR.sectionTool.state(), cursor: document.querySelector("#stage").style.cursor }));
    const q1 = await wc(p, 660, 380); await p.mouse.click(q1.x, q1.y);
    const s1 = await p.evaluate(() => ({ state: BR.sectionTool.state(), preview: !!document.querySelector("#cvn-section-preview rect"), w: document.querySelector("#cvn-section-preview rect")?.getAttribute("width") || null }));
    const q2 = await wc(p, 840, 520); await p.mouse.move(q2.x, q2.y); await p.waitForTimeout(80);
    const s2 = await p.evaluate(() => ({ w: document.querySelector("#cvn-section-preview rect")?.getAttribute("width") || null, h: document.querySelector("#cvn-section-preview rect")?.getAttribute("height") || null }));
    await p.mouse.click(q2.x, q2.y);
    const s3 = await p.evaluate(() => ({ state: BR.sectionTool.state(), count: BR.data.board.nodes.filter((n) => n.type === "section").length }));
    // Esc 取消
    await p.locator(".type-row[data-type=section]").click();
    const e1 = await wc(p, 660, 300); await p.mouse.click(e1.x, e1.y); await p.keyboard.press("Escape");
    const esc = await p.evaluate(() => ({ state: BR.sectionTool.state(), count: BR.data.board.nodes.filter((n) => n.type === "section").length, menu: !!document.querySelector("#cvn-context") }));
    // 右键取消
    await p.locator(".type-row[data-type=section]").click();
    const r1 = await wc(p, 660, 300); await p.mouse.click(r1.x, r1.y);
    const r2p = await wc(p, 820, 480); await p.mouse.click(r2p.x, r2p.y, { button: "right" });
    const rc = await p.evaluate(() => ({ state: BR.sectionTool.state(), count: BR.data.board.nodes.filter((n) => n.type === "section").length, menu: !!document.querySelector("#cvn-context") }));
    out.sectionTool = { initial: s0, firstClick: s1, previewAfterMove: s2, afterSecond: s3, initialCount: n0, esc, rightClickCancel: rc };
    await p.close();
  }

  // D) 独立锚点：错开、端点手柄、移动/缩放跟随
  {
    const p = await open();
    const make = async (to) => {
      const from = await wc(p, 195, 206); const dest = await wc(p, to[0], to[1]);
      await p.locator(".node[data-node-id=shape_a]").click();
      await p.locator("#node-toolbar [data-action=connect]").click();
      await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(dest.x, dest.y, { steps: 10 }); await p.mouse.up();
    };
    await make([480, 200]); await make([735, 206]);
    const pos = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").slice(-2).map((n) => n.connector.start.attached_object.position));
    const w = await p.evaluate(() => BR.data.get("shape_a").width);
    const gapPx = Math.abs(pos[0] - pos[1]) * w;
    const cid = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "connector").at(-1).id);
    await p.evaluate((id) => BR.canvas.selectOnly(id), cid);
    const handles = await p.evaluate(() => document.querySelectorAll(".conn-handle").length);
    const before = await p.evaluate(() => BR.data.get(BR.data.board.nodes.filter((n) => n.type === "connector").at(-1).id).connector.start.attached_object.position);
    const h = await p.evaluate(() => { const e = document.querySelector('.conn-handle[data-end=start]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    await p.mouse.move(h.x, h.y); await p.mouse.down(); await p.mouse.move(h.x, h.y + 26, { steps: 10 }); await p.mouse.up();
    const after = await p.evaluate(() => BR.data.get(BR.data.board.nodes.filter((n) => n.type === "connector").at(-1).id).connector.start.attached_object.position);
    const g0 = await p.evaluate((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board).s, cid);
    await p.evaluate(() => BR.data.update("shape_a", { x: BR.data.get("shape_a").x + 40 }));
    const g1 = await p.evaluate((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board).s, cid);
    await p.evaluate(() => BR.data.update("shape_a", { width: BR.data.get("shape_a").width + 30 }));
    const g2 = await p.evaluate((id) => BR.render.connectorGeometry(BR.data.get(id), BR.data.board).s, cid);
    out.anchors = { positions: pos, elementWidth: w, gapPx, handles, handleChanged: before !== after,
      moveFollow: { dx: g1.x - g0.x, dy: g1.y - g0.y }, resizeFollow: { dx: g2.x - g1.x, dy: g2.y - g1.y } };
    await p.close();
  }
  console.log(JSON.stringify({ probe: "task-89-batch3-real-events", out }, null, 2));
} finally { await browser.close(); }
