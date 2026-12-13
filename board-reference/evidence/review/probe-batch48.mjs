/* task-207 独立复验：S191 画笔自由绘制 / S192 高亮笔与马克笔。只读 DOM/SVG + 数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const paint = (color) => p.evaluate((color) => { const ps = BR.data.board.nodes.filter((n) => n.type === "paint"); const n = ps.at(-1);
  const pl = [...document.querySelectorAll("g[data-type=paint] polyline")].pop();
  return { count: ps.length, type: n?.paint?.type, lines: n?.paint?.lines?.length || 0, w: n?.width, h: n?.height,
    domPts: pl?.getAttribute("points")?.trim().split(/\s+/).length || 0, opacity: pl?.getAttribute("opacity"), stroke: pl?.getAttribute("stroke"), width: pl?.getAttribute("stroke-width"), color }; }, color);
const stroke = async (from, to) => { const a = await client(from[0], from[1]), b = await client(to[0], to[1]);
  await p.mouse.move(a.x, a.y); await p.mouse.down();
  for (let i = 1; i <= 20; i++) await p.mouse.move(a.x + (b.x - a.x) * i / 20, a.y + (b.y - a.y) * i / 20);
  await p.mouse.up(); await p.waitForTimeout(100); };
const reset = () => p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [] }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); });

// S191
await reset(); await p.locator('.type-row[data-paint=highlight]').click(); await p.waitForTimeout(60);
const active = await p.evaluate(() => document.querySelector('.type-row[data-paint=highlight]').classList.contains("active") && document.querySelector("#status-text").textContent.includes("画笔"));
await stroke([100, 250], [520, 380]); const first = await paint("highlight");
await stroke([180, 200], [600, 300]); const second = await paint("highlight");
await p.keyboard.press("Escape"); await p.waitForTimeout(60);
await stroke([200, 400], [500, 500]); const afterEsc = await paint("highlight");
await p.keyboard.press("Control+z"); await p.waitForTimeout(100); const afterUndo = await paint("highlight");
const exp = await p.evaluate(() => { const b = JSON.parse(BoardReference.exportJSON()); return b.nodes.filter((n) => n.type === "paint").map((n) => ({ lines: n.paint.lines.length, type: n.paint.type })); });
out.s191 = { active, first, second, afterEsc, afterUndo, exp,
  pass: active && first.count === 1 && first.type === "highlight" && first.lines >= 5 && first.domPts >= 5 && first.opacity === ".45" && second.count === 2 && afterEsc.count === 2 && afterUndo.count === 1 && exp.length === 1 && exp[0].lines >= 5 };

// S192 高亮笔 vs 马克笔
await reset(); await p.locator('.type-row[data-paint=highlight]').click(); await stroke([100, 200], [400, 260]); const hi = await paint("highlight");
await p.locator('.type-row[data-paint=marker]').click(); await stroke([100, 400], [400, 460]); const mk = await paint("marker");
const diff = { type: hi.type !== mk.type, opacity: hi.opacity !== mk.opacity, strokeWidth: hi.width !== mk.width, stroke: hi.stroke !== mk.stroke,
  dataColor: await p.evaluate(() => { const a = BR.data.board.nodes.find((n) => n.type === "paint" && n.paint.type === "highlight"), b = BR.data.board.nodes.find((n) => n.type === "paint" && n.paint.type === "marker");
    return { hi: a?.style?.stroke || a?.paint?.color, mk: b?.style?.stroke || b?.paint?.color }; }) };
await p.evaluate((id) => BR.canvas.selectOnly(id), (await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "paint").at(-1).id)));
await p.keyboard.press("Control+d"); await p.waitForTimeout(100);
const copied = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type === "paint").map((n) => n.paint.type));
out.s192 = { hi, mk, diff, copied, pass: hi.type === "highlight" && mk.type === "marker" && diff.opacity && diff.type && diff.dataColor.hi !== diff.dataColor.mk && copied.filter((x) => x === "marker").length >= 2 };
console.log(JSON.stringify({ probe: "task-207-paint", out }, null, 2));
await browser.close();
