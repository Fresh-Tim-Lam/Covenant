/* task-102 独立复验探针：拖出分区脱离/改归属 + 分区首点无矩形预览（真实事件 + DOM 坐标）。 */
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
const elemCenter = (p, id) => p.evaluate((id) => { const r = document.querySelector(`.node[data-node-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, id);
const info = (p) => p.evaluate(() => {
  const n = BR.data.get("a28"), w = BR.data.worldOf(n);
  return { parent: n.parent_id, rel: { x: n.x, y: n.y }, world: { x: Number(w.x.toFixed(2)), y: Number(w.y.toFixed(2)) },
    secA: BR.data.worldOf(BR.data.get("secA")).x, secB: BR.data.worldOf(BR.data.get("secB")).x };
});
const dragTo = async (p, from, toWorld, sampleJump) => {
  const to = await wc(p, toWorld.x, toWorld.y);
  await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 14 });
  await p.waitForTimeout(40);
  const pre = sampleJump ? await info(p) : null;
  await p.mouse.up(); await p.waitForTimeout(60);
  const post = await info(p);
  return { post, jump: pre ? Math.hypot(post.world.x - pre.world.x, post.world.y - pre.world.y) : null };
};
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);

  // A) S28 拖出 / 不跟随 / 拖回 A / 拖入 B
  await p.evaluate(() => {
    const mk = (id, type, x, y, w, h, title) => ({ id, type, x, y, width: w, height: h, z_index: 1, title,
      text: { text: title, font_size: 14 }, style: { fill_color: "#fff", border_color: "#2563eb" } });
    BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p28", title: "p28" }, nodes: [
      { ...mk("secA", "section", 200, 150, 500, 350, "A"), title: "A" }, { ...mk("secB", "section", 800, 150, 400, 350, "B"), title: "B" },
      { ...mk("a28", "composite_shape", 300, 250, 140, 90, "a28"), composite_shape: { type: "round_rect" } }] });
    BR.canvas.fit();
  });
  const init = await info(p);
  const detached = await dragTo(p, await elemCenter(p, "a28"), { x: 700, y: 620 }, true);
  const afterDetachWorld = (await info(p)).world;
  const secHeader = await wc(p, 230, 165);
  const secBefore = (await info(p)).secA;
  await p.mouse.move(secHeader.x, secHeader.y); await p.mouse.down();
  await p.mouse.move(secHeader.x + 120, secHeader.y + 90, { steps: 14 }); await p.mouse.up(); await p.waitForTimeout(60);
  const afterSecDrag = await info(p);
  const backA = await dragTo(p, await elemCenter(p, "a28"), { x: 500, y: 360 }, true);
  const intoB = await dragTo(p, await elemCenter(p, "a28"), { x: 1000, y: 360 }, true);
  out.detach = { init, detached: detached.post, detachJump: detached.jump,
    detachedWorldCenter: { x: afterDetachWorld.x + 70, y: afterDetachWorld.y + 45 },
    afterSectionDrag: afterSecDrag, sectionMoved: Math.abs(afterSecDrag.secA - secBefore) > 50,
    childNotFollowed: Math.hypot(afterSecDrag.world.x - afterDetachWorld.x, afterSecDrag.world.y - afterDetachWorld.y) < 1,
    backToA: backA.post, backAJump: backA.jump, intoB: intoB.post, intoBJump: intoB.jump };

  // B) S29 首点只有角点、无矩形预览
  await p.evaluate(() => BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_p29", title: "p29" }, nodes: [] }));
  await p.locator(".type-row[data-type=section]").click();
  const armed = await p.evaluate(() => ({ state: BR.sectionTool.state(), cursor: document.getElementById("stage").style.cursor }));
  const q1 = await wc(p, 660, 380); await p.mouse.click(q1.x, q1.y);
  const probe = () => p.evaluate(() => ({
    state: BR.sectionTool.state(), cursor: document.getElementById("stage").style.cursor,
    previewRects: document.querySelectorAll("#cvn-section-preview rect, #cvn-temp rect").length,
    corners: document.querySelectorAll("#cvn-section-preview .section-corner").length,
    sections: BR.data.board.nodes.filter((n) => n.type === "section").length,
    menu: !!document.querySelector("#cvn-context"),
  }));
  const first = await probe();
  const q2 = await wc(p, 840, 520); await p.mouse.move(q2.x, q2.y); await p.waitForTimeout(80);
  const moved = await probe();
  await p.mouse.click(q2.x, q2.y);
  const second = await probe();
  // Esc 取消
  await p.locator(".type-row[data-type=section]").click();
  const q3 = await wc(p, 660, 300); await p.mouse.click(q3.x, q3.y); await p.keyboard.press("Escape");
  const esc = await probe();
  // 右键取消
  await p.locator(".type-row[data-type=section]").click();
  const q4 = await wc(p, 660, 300); await p.mouse.click(q4.x, q4.y);
  const q5 = await wc(p, 820, 480); await p.mouse.click(q5.x, q5.y, { button: "right" });
  const rc = await probe();
  out.sectionTool = { armed, first, moved, second, esc, rightClick: rc,
    pass: armed.state === "armed" && armed.cursor === "crosshair" &&
      first.state === "firstCorner" && first.previewRects === 0 && first.corners === 1 && first.cursor === "crosshair" &&
      moved.previewRects === 0 && moved.corners === 1 &&
      second.state === "done" && second.sections === 1 && second.corners === 0 &&
      esc.state === "idle" && esc.sections === 1 && esc.corners === 0 &&
      rc.state === "idle" && rc.sections === 1 && rc.corners === 0 && !rc.menu };
  console.log(JSON.stringify({ probe: "task-102-detach-section-preview", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
