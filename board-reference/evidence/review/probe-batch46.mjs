/* task-201 独立复验：思维导图 S167 创建 / S169 Tab / S172 折叠 / S173 布局 / S175 导出。只读 DOM/SVG + 数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const clickWorld = async (x, y) => { const c = await client(x, y); await p.mouse.click(c.x, c.y); await p.waitForTimeout(60); };
const board = () => p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [] }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); });
const create = async () => { await p.keyboard.press("Escape"); await p.waitForTimeout(60); await board(); await p.locator('.type-row[data-type=mind_map]').click(); await clickWorld(200, 200); await clickWorld(380, 320); await p.waitForTimeout(100); };
const tree = () => p.evaluate(() => { const ms = BR.data.board.nodes.filter((n) => n.type === "mind_map");
  const root = ms.find((n) => BR.mindmap.isRoot(n)); const ch = ms.filter((n) => n.parent_id === root.id);
  return { count: ms.length, root: { id: root.id, ...root.mind_map_root }, children: ch.map((n) => ({ id: n.id, x: n.x, y: n.y, parent: n.parent_id, collapsed: n.mind_map_node?.collapsed || false })),
    branches: [...document.querySelectorAll("path.mindmap-branch")].map((e) => ({ parent: e.dataset.parent, d: e.getAttribute("d") })), collapseUI: document.querySelectorAll(".mindmap-collapse").length }; });

// S167
await create(); const t0 = await tree();
out.s167 = { t0, pass: t0.count === 3 && t0.children.length === 2 && t0.root.layout === "left_right" && t0.root.type === "mind_map_round_rect" && t0.root.line_style === "round_angle" && t0.branches.length === 2 && t0.collapseUI === 1 && t0.children.every((c) => c.x > 120) && Math.abs(t0.children[0].y - t0.children[1].y) >= 18 };

// S169 Tab 子节点 / Enter 兄弟
await p.evaluate((id) => BR.canvas.selectOnly(id), t0.children[0].id); await p.evaluate(() => BR.render.draw());
await p.keyboard.press("Tab"); await p.waitForTimeout(100); await p.keyboard.press("Escape"); await p.waitForTimeout(60); const afterTab = await tree();
await p.evaluate((id) => BR.canvas.selectOnly(id), t0.children[1].id); await p.evaluate(() => BR.render.draw());
await p.keyboard.press("Enter"); await p.waitForTimeout(100); await p.keyboard.press("Escape"); await p.waitForTimeout(60); const afterEnter = await tree();
out.s169 = { afterTabCount: afterTab.count, afterEnterCount: afterEnter.count, pass: afterTab.count === 4 && afterEnter.count === 5 };

// S172 折叠：点击根折叠标记
await create(); const beforeFold = await tree();
await p.locator(`.mindmap-collapse[data-owner="${beforeFold.root.id}"]`).first().click(); await p.waitForTimeout(120);
const folded = await p.evaluate(() => ({ collapsed: BR.data.board.nodes.filter((n) => n.type === "mind_map" && n.mind_map_node?.collapsed).length,
  visibleChildren: document.querySelectorAll('g.node[data-type=mind_map]').length, branches: document.querySelectorAll("path.mindmap-branch").length }));
const exportedFold = await p.evaluate(() => JSON.parse(BoardReference.exportJSON()).nodes.filter((n) => n.type === "mind_map" && n.mind_map_node?.collapsed).length);
out.s172 = { before: beforeFold.count, folded, exportedFold, pass: folded.collapsed >= 1 && folded.visibleChildren < beforeFold.count && exportedFold >= 1 };

// S173 7 布局：属性窗切换（设置数据并重绘，读 DOM branch d 变化）
await create(); const layouts = ["left_right", "right_left", "top_down", "bottom_up", "mind_map", "tree", "radial"];
const ds = [];
for (const layout of layouts) { await p.evaluate((l) => { const r = BR.data.board.nodes.find((n) => BR.mindmap.isRoot(n)); r.mind_map_root.layout = l; BR.render.draw(); }, layout); await p.waitForTimeout(60);
  ds.push(await p.evaluate((l) => { const r = BR.data.board.nodes.find((n) => BR.mindmap.isRoot(n)); BR.mindmap.setLayout(r.id, l); BR.render.draw();
    return [...document.querySelectorAll("path.mindmap-branch")].map((e) => e.getAttribute("d")).join("|"); }, layout)); }
out.s173 = { distinct: new Set(ds).size, total: ds.length, pass: ds.length === 7 && new Set(ds).size >= 5 };

// S175 导出树字段
const exported = await p.evaluate(() => { const b = JSON.parse(BoardReference.exportJSON()); const ms = b.nodes.filter((n) => n.type === "mind_map");
  return { count: ms.length, parents: ms.filter((n) => n.parent_id).length, layout: ms.find((n) => BR.mindmap.isRoot(n))?.mind_map_root?.layout }; });
out.s175 = { exported, pass: exported.count === 3 && exported.parents === 2 && !!exported.layout };
console.log(JSON.stringify({ probe: "task-201-mindmap", out }, null, 2));
await browser.close();
