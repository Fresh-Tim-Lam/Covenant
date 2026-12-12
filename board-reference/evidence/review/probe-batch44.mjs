/* task-195 独立复验：group 成组/移动/解组/导出。只读 DOM/SVG + 数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const node = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "rect" }, x, y, width: 120, height: 80, z_index: 1, text: { text: id }, style: {} });
const board = (nodes) => p.evaluate((nodes) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); }, nodes);
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const worldOf = (id) => p.evaluate((id) => BR.data.worldOf(BR.data.get(id)), id);

// S147 成组 + undo
await board([node("a", 100, 100), node("b", 260, 120), node("c", 180, 240)]);
const before = Object.fromEntries(await Promise.all(["a", "b", "c"].map(async (id) => [id, await worldOf(id)])));
await p.evaluate(() => { BR.state.selection = new Set(["a", "b", "c"]); BR.canvas.redraw(); });
await p.keyboard.press("Control+g"); await p.waitForTimeout(100);
const grouped = await p.evaluate(() => { const g = BR.data.board.nodes.find((n) => n.type === "group");
  return { g: g ? { id: g.id, x: g.x, y: g.y, w: g.width, h: g.height, z: g.z_index } : null,
    parents: ["a", "b", "c"].map((id) => BR.data.get(id).parent_id), domGroup: !!document.querySelector(".node[data-type=group]"), outlines: document.querySelectorAll(".group-member-outline").length }; });
const after = Object.fromEntries(await Promise.all(["a", "b", "c"].map(async (id) => [id, await worldOf(id)])));
const worldSame = ["a", "b", "c"].every((id) => Math.abs(after[id].x - before[id].x) < 1 && Math.abs(after[id].y - before[id].y) < 1);
await p.keyboard.press("Control+z"); await p.waitForTimeout(100);
const undone = await p.evaluate(() => ({ group: BR.data.board.nodes.some((n) => n.type === "group"), parents: BR.data.board.nodes.map((n) => n.parent_id || null) }));
out.s147 = { grouped, worldSame, undone,
  pass: grouped.g?.x === 100 && grouped.g?.y === 100 && grouped.g?.w === 280 && grouped.g?.h === 220 && grouped.parents.every((id) => id === grouped.g.id) && grouped.domGroup && grouped.outlines === 3 && worldSame && !undone.group && undone.parents.every((v) => v === null) };

// S148 拖动组 → 成员世界坐标跟随
await board([node("a", 100, 100), node("b", 260, 120)]);
await p.evaluate(() => { BR.state.selection = new Set(["a", "b"]); BR.canvas.redraw(); });
await p.keyboard.press("Control+g"); await p.waitForTimeout(100);
const wBefore = Object.fromEntries(await Promise.all(["a", "b"].map(async (id) => [id, await worldOf(id)])));
const gId = await p.evaluate(() => BR.data.board.nodes.find((n) => n.type === "group").id);
const gp = await p.evaluate((id) => { const r = document.querySelector(`.node[data-node-id="${id}"]`).getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; }, gId);
const target = await client(500, 500);
await p.mouse.move(gp.x, gp.y); await p.mouse.down(); await p.mouse.move(target.x, target.y, { steps: 12 }); await p.mouse.up(); await p.waitForTimeout(100);
const wAfter = Object.fromEntries(await Promise.all(["a", "b"].map(async (id) => [id, await worldOf(id)])));
const dx = wAfter.a.x - wBefore.a.x, dy = wAfter.a.y - wBefore.a.y;
out.s148 = { dx: +dx.toFixed(1), dy: +dy.toFixed(1), bFollows: Math.abs((wAfter.b.x - wBefore.b.x) - dx) < 1 && Math.abs((wAfter.b.y - wBefore.b.y) - dy) < 1,
  pass: Math.hypot(dx, dy) > 20 && Math.abs((wAfter.b.x - wBefore.b.x) - dx) < 1 && Math.abs((wAfter.b.y - wBefore.b.y) - dy) < 1 };

// S150 解组
await p.evaluate((id) => { BR.canvas.selectOnly(id); BR.render.draw(); }, gId);
await p.locator('#node-toolbar [data-action=ungroup]').click().catch(async () => { await p.evaluate(() => { const m = document.querySelector('#cvn-context [data-key=ungroup]'); if (m) m.click(); }); });
await p.waitForTimeout(100);
const ungrouped = await p.evaluate(() => ({ group: BR.data.board.nodes.some((n) => n.type === "group"), parents: BR.data.board.nodes.filter((n) => n.parent_id).length }));
out.s150 = { ungrouped, pass: !ungrouped.group && ungrouped.parents === 0 };

// S155 导出 parent_id
await board([node("a", 100, 100), node("b", 260, 120)]);
await p.evaluate(() => { BR.state.selection = new Set(["a", "b"]); BR.canvas.redraw(); }); await p.keyboard.press("Control+g"); await p.waitForTimeout(100);
const exported = await p.evaluate(() => { const b = JSON.parse(BoardReference.exportJSON()); return { group: b.nodes.some((n) => n.type === "group"), children: b.nodes.filter((n) => n.parent_id).length }; });
out.s155 = { exported, pass: exported.group && exported.children === 2 };
console.log(JSON.stringify({ probe: "task-195-group", out }, null, 2));
await browser.close();
