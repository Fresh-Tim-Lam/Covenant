/* task-204 独立复验：时序组合 S179 生命线 8 类型 / S180 激活 / S185 片段默认 / S189 导出。只读 DOM/SVG + 数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const clickWorld = async (x, y) => { const c = await client(x, y); await p.mouse.click(c.x, c.y); await p.waitForTimeout(50); };
const domType = () => p.evaluate(() => { const e = document.querySelector("[data-lifeline-type]"); return e ? { type: e.dataset.lifelineType, dashed: !!e.querySelector("line[stroke-dasharray]"), shapes: e.querySelectorAll("rect,circle,polygon,path,line").length } : null; });

// S179 创建 + 8 类型切换（属性窗）
await p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [] }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); });
await p.locator('.type-row[data-type=life_line]').click(); await clickWorld(120, 100); await clickWorld(240, 460); await p.waitForTimeout(100);
const def = await p.evaluate(() => { const n = BR.data.board.nodes.find((x) => x.type === "life_line"); return { type: n?.lifeline?.type, size: n?.lifeline?.size, h: n?.height }; });
const defDom = await domType();
const types = ["actor_lifeline", "boundary", "control", "entity", "data_base", "queue", "collection", "object_lifeline"];
const seen = {};
await p.evaluate(() => { const n = BR.data.board.nodes.find((x) => x.type === "life_line"); BR.canvas.selectOnly(n.id); BR.ui.showToolbarForSelection(); BR.render.draw(); });
await p.locator('#node-toolbar [data-action=edit]').click(); await p.waitForTimeout(80);
const selCount = await p.evaluate(() => document.querySelectorAll("#prop-lf-type option").length);
for (const t of types) { await p.locator("#prop-lf-type").selectOption(t); await p.locator("#prop-ok").click(); await p.waitForTimeout(60); seen[t] = (await domType())?.type;
  await p.evaluate(() => { const n = BR.data.board.nodes.find((x) => x.type === "life_line"); BR.canvas.selectOnly(n.id); BR.ui.showToolbarForSelection(); BR.render.draw(); });
  await p.locator('#node-toolbar [data-action=edit]').click(); await p.waitForTimeout(60); }
await p.keyboard.press("Escape");
out.s179 = { def, defDom, optionCount: selCount, seen, pass: def.type === "object_lifeline" && def.size === 360 && def.h === 360 && defDom?.type === "object_lifeline" && selCount >= 8 && types.every((t) => seen[t] === t) };

// S180 右键添加激活块
await p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [{ id: "lf", type: "life_line", x: 120, y: 100, width: 100, height: 360, z_index: 1, text: { text: "对象" }, style: {}, lifeline: { type: "object_lifeline", size: 360 } }] }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); });
const lc = await client(170, 220); await p.mouse.click(lc.x, lc.y, { button: "right" }); await p.waitForTimeout(80);
const keys = await p.evaluate(() => [...document.querySelectorAll("#cvn-context [data-key]")].map((e) => e.dataset.key));
const addKey = keys.find((k) => /activation/i.test(k));
if (addKey) await p.locator(`#cvn-context [data-key=${addKey}]`).click();
await p.waitForTimeout(100);
const act = await p.evaluate(() => { const a = BR.data.board.nodes.find((n) => n.type === "activation"); const lf = BR.data.get("lf"); return a ? { parent: a.parent_id, x: a.x, w: a.width, lfX: lf.x, lfW: lf.width } : null; });
out.s180 = { keys, addKey, act, pass: !!act && act.parent === "lf" && act.w === 24 && Math.abs(act.x - (act.lfW - act.w) / 2) < 2 && await p.evaluate(() => !!document.querySelector('[data-owner-lifeline="lf"]')) };

// S185 片段默认 DOM
await p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [{ id: "f", type: "combined_fragment", x: 420, y: 160, width: 340, height: 200, z_index: 1, text: { text: "" }, style: {}, table: { title: "alt", row_sizes: [100,100], col_sizes: [120,220], cells: [{row_index:1,col_index:1,text:{text:"[ok]"}},{row_index:1,col_index:2,text:{text:"消息 1"}},{row_index:2,col_index:1,text:{text:"[else]"}},{row_index:2,col_index:2,text:{text:"消息 2"}}] } }] }); BR.render.draw(); });
const frag = await p.evaluate(() => { const g = document.querySelector('g.node[data-node-id="f"]'); const n = BR.data.get("f");
  const tab = g?.querySelector(".fragment-tab");
  return { label: tab?.textContent || "", operator: tab?.dataset.operator || "", seps: document.querySelectorAll(".fragment-operand-sep").length,
    titleBar: !!g?.querySelector(".table-title-bar"), lines: g?.querySelectorAll("line").length || 0,
    rows: n.table.row_sizes.length, cols: n.table.col_sizes.length, guard: n.table.col_sizes[0], cells: n.table.cells.length }; });
out.s185 = { frag, pass: frag.operator === "alt" && frag.label === "alt" && frag.rows === 2 && frag.cols === 2 && frag.guard === 120 && frag.cells === 4 && frag.seps === 1 && !frag.titleBar && frag.lines >= 2 };

// S189 导出激活块 parent
await p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [{ id: "lf", type: "life_line", x: 120, y: 100, width: 100, height: 360, z_index: 1, text: { text: "对象" }, style: {}, lifeline: { type: "object_lifeline", size: 360 } },
  { id: "act", type: "activation", x: 38, y: 20, width: 24, height: 120, parent_id: "lf", z_index: 2, text: { text: "" }, style: {} }] }); BR.render.draw(); });
const exp = await p.evaluate(() => { const b = JSON.parse(BoardReference.exportJSON()); return { lf: b.nodes.some((n) => n.type === "life_line"), act: b.nodes.filter((n) => n.type === "activation").map((n) => n.parent_id) }; });
out.s189 = { exp, pass: exp.lf && exp.act.includes("lf") };
console.log(JSON.stringify({ probe: "task-204-sequence", out }, null, 2));
await browser.close();
