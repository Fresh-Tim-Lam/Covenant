/* task-192 独立复验：P0-1 表格 S139 单元格编辑 + S143 默认列数 + S144 导出。只读 DOM/SVG + 数据。 */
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
const dblWorld = async (x, y) => { const c = await client(x, y); await p.mouse.dblclick(c.x, c.y); await p.waitForTimeout(80); };
const reset = () => p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [] }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); });

// S139
await reset(); await p.locator('.type-row[data-type=table]').click(); await clickWorld(120, 100); await clickWorld(540, 280); await p.waitForTimeout(80);
const before = await p.evaluate(() => { const n = BR.data.board.nodes.find((x) => x.type === "table"); return { id: n.id, w: n.width, cells: JSON.stringify(n.table?.cells || []), domCells: document.querySelectorAll(`#layer-nodes [data-cell]`).length || document.querySelectorAll(`g[data-node-id="${n.id}"] [data-cell]`).length }; });
await dblWorld(200, 210);
const dlg = await p.evaluate(() => ({ open: document.querySelector("#text-dialog")?.open, title: document.querySelector("#text-title")?.textContent || "", input: document.querySelector("#text-input")?.value }));
await p.locator("#text-input").fill("订单号"); await p.locator("#text-save").click(); await p.waitForTimeout(100);
const after = await p.evaluate((id) => { const n = BR.data.get(id); return { w: n.width, cells: JSON.stringify(n.table?.cells || []), cellTexts: [...document.querySelectorAll(`g[data-node-id="${id}"] [data-cell]`)].map((e) => e.textContent) }; }, before.id);
await dblWorld(200, 210); const echo = await p.evaluate(() => document.querySelector("#text-input")?.value); await p.keyboard.press("Escape"); await p.waitForTimeout(60);
out.s139 = { before, dlg, after, echo, pass: dlg.open && dlg.title.includes("编辑单元格") && after.cells.includes("订单号") && after.w === before.w && after.cellTexts.some((t) => t.includes("订单号")) && echo === "订单号" };

// S143 四类默认列数
const defaults = {};
for (const type of ["table", "table_uml", "table_er", "combined_fragment"]) {
  await reset(); await p.locator(`.type-row[data-type=${type}]`).click(); await clickWorld(120, 100); await clickWorld(540, 280); await p.waitForTimeout(80);
  defaults[type] = await p.evaluate((type) => { const n = BR.data.board.nodes.find((x) => x.type === "table" || x.type === type);
    return { type: n?.type, cols: n?.table?.col_sizes?.length ?? null, rows: n?.table?.row_sizes?.length ?? null, cells: n?.table?.cells?.length ?? null }; }, type);
}
const expected = { table: 3, table_uml: 2, table_er: 3, combined_fragment: 2 };
out.s143 = { defaults, pass: Object.entries(expected).every(([k, v]) => defaults[k].cols === v || defaults[k].cells === v) };

// S144 导出保留 cells
await reset(); await p.locator('.type-row[data-type=table]').click(); await clickWorld(120, 100); await clickWorld(540, 280); await p.waitForTimeout(80);
await dblWorld(200, 210); await p.locator("#text-input").fill("导出格"); await p.locator("#text-save").click(); await p.waitForTimeout(80);
const exported = await p.evaluate(() => { const b = JSON.parse(BoardReference.exportJSON()); const t = b.nodes.find((n) => n.type === "table"); return JSON.stringify(t.table?.cells || []); });
out.s144 = { exported, pass: exported.includes("导出格") };
console.log(JSON.stringify({ probe: "task-192-table", out }, null, 2));
await browser.close();
