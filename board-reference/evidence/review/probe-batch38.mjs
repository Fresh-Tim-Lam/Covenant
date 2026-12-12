/* task-179 独立复验：S104 复制/粘贴三入口拒绝文案与节点数。只读 DOM toast + 节点数。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const board = () => p.evaluate(() => {
  const mk = (id, x, y) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y, width: 120, height: 80, z_index: 1, text: { text: id }, style: {} });
  const cn = (id, s, e) => ({ id, type: "connector", z_index: 2, connector: { start: s, end: e, turning_point: [] }, flow: "right_angled_polyline", arrow: "triangle_arrow" });
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb_104", title: "104" }, nodes: [mk("A", 100, 200), mk("B", 500, 200),
    cn("h", { attached_object: { id: "A", snap_to: "right", position: .5 } }, { attached_object: { id: "B", snap_to: "left", position: .5 } }),
    cn("f", { position: { x: 100, y: 400 } }, { position: { x: 700, y: 400 } }),
    cn("s", { attached_object: { id: "A", snap_to: "right", position: .8 } }, { seg_ref: { connector_id: "h", u: .5 }, position: { x: 400, y: 240 } })] });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw();
});
const toast = () => p.evaluate(() => document.querySelector("#toast")?.textContent || "");
const nodes = () => p.evaluate(() => BR.data.board.nodes.length);
const select = (id) => p.evaluate((id) => { BR.canvas.selectOnly(id); BR.ui.showToolbarForSelection(); BR.render.draw(); }, id);
const rightClickNode = async () => { const r = await p.evaluate(() => { const b = document.querySelector("#canvas-wrap").getBoundingClientRect(); return { x: b.left, y: b.top }; }); await p.mouse.click(r.x + 400, r.y + 400, { button: "right" }); await p.waitForTimeout(50); };
const results = {};
for (const id of ["f", "s"]) {
  await board(); await select(id);
  await p.locator('#node-toolbar [data-action=duplicate]').click(); await p.waitForTimeout(80);
  results[`${id}_toolbar`] = { toast: await toast(), nodes: await nodes() };
  await board(); await select(id); await rightClickNode();
  await p.locator('#cvn-context button[data-key=copy]').click(); await p.waitForTimeout(80);
  results[`${id}_context`] = { toast: await toast(), nodes: await nodes() };
}
// 旧剪贴板粘贴
await board();
await p.evaluate(() => { const old = { id: "old", type: "connector", z_index: 2, connector: { start: { position: { x: 100, y: 500 } }, end: { seg_ref: { connector_id: "h", u: .3 }, position: { x: 400, y: 240 } }, turning_point: [] }, flow: "right_angled_polyline" };
  BR.context.setClipboard([old]); });
const blank = await p.evaluate(() => { const r = document.querySelector("#canvas-wrap").getBoundingClientRect(); return { x: r.left + 900, y: r.top + 550 }; });
await p.mouse.click(blank.x, blank.y, { button: "right" }); await p.waitForTimeout(50);
const hasPaste = await p.evaluate(() => !!document.querySelector('#cvn-context button[data-key=paste]'));
if (hasPaste) await p.locator('#cvn-context button[data-key=paste]').click();
await p.waitForTimeout(80);
results.oldClipboardPaste = { toast: await toast(), nodes: await nodes(), hasPaste };
const texts = Object.entries(results).filter(([k]) => k !== "oldClipboardPaste").map(([k, v]) => `${k}: ${v.toast}`);
out.s104 = { results, allSameToast: new Set(Object.values(results).map((r) => r.toast)).size === 1, allNodesUnchanged: Object.values(results).every((r) => r.nodes === 5),
  toast: Object.values(results)[0].toast, texts };
out.pass = out.s104.allSameToast && out.s104.allNodesUnchanged && out.s104.toast.includes("不能复制") && results.oldClipboardPaste.nodes === 5;
console.log(JSON.stringify({ probe: "task-179-copy-guard-toast", out }, null, 2));
await browser.close();
