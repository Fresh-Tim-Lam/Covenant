/* task-187 独立复验：10 类复杂节点真实两击创建 + DOM 渲染 + 文字 + 删除。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const types = ["table", "group", "table_uml", "table_er", "image", "svg", "life_line", "activation", "combined_fragment", "mind_map"];
const client = (x, y) => p.evaluate(({ x, y }) => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); const s = BR.canvas.view.project(x, y); return { x: r.left + s.x, y: r.top + s.y }; }, { x, y });
const clickWorld = async (x, y) => { const c = await client(x, y); await p.mouse.click(c.x, c.y); await p.waitForTimeout(50); };
for (const type of types) {
  await p.evaluate(() => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes: [] }); BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); });
  await p.locator(`.type-row[data-type=${type}]`).click(); await p.waitForTimeout(60);
  await clickWorld(180, 180); await clickWorld(380, 300); await p.waitForTimeout(80);
  const created = await p.evaluate(() => { const ns = BR.data.board.nodes.filter((n) => n.type !== "connector"); const n = ns[0];
    const g = n ? document.querySelector(`.node[data-node-id="${n.id}"]`) : null; const b = g?.getBoundingClientRect();
    return { count: ns.length, type: n?.type, w: n?.width, h: n?.height, dom: !!g, visible: !!b && b.width > 20 && b.height > 10,
      svgChildren: g ? g.querySelectorAll("rect,line,path,text,image,circle,ellipse").length : 0, text: g?.textContent?.slice(0, 40) || "", id: n?.id }; });
  // 文字编辑
  let edited = null;
  if (created.id) {
    await p.locator(`.node[data-node-id="${created.id}"]`).dblclick(); await p.waitForTimeout(80);
    const which = await p.evaluate(() => document.querySelector("#text-dialog")?.open ? "text" : document.querySelector("#prop-dialog")?.open ? "prop" : null);
    if (which === "text") { await p.locator("#text-input").fill("测试"); await p.locator("#text-save").click(); }
    else if (which === "prop") { await p.locator("#prop-text").fill("测试"); await p.locator("#prop-ok").click(); }
    await p.waitForTimeout(80);
    edited = await p.evaluate((id) => { const n = BR.data.get(id); return { text: n.text?.text || null, dom: document.querySelector(`.node[data-node-id="${id}"]`)?.textContent?.slice(0, 40) || "" }; }, created.id);
  }
  // 删除
  if (created.id) { await p.evaluate((id) => { BR.canvas.setMode("select"); BR.canvas.selectOnly(id); BR.render.draw(); }, created.id); await p.keyboard.press("Delete"); await p.waitForTimeout(80); }
  const afterDelete = await p.evaluate(() => BR.data.board.nodes.filter((n) => n.type !== "connector").length);
  out[type] = { created, edited, afterDelete,
    pass: created.count === 1 && created.type === type && created.visible && created.svgChildren >= (type === "activation" ? 1 : 2) && edited?.text === "测试" && afterDelete === 0 };
}
console.log(JSON.stringify({ probe: "task-187-ten-node-types", out }, null, 2));
await browser.close();
