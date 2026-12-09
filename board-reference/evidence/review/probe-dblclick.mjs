/* 独立复验探针（task-83）：双击 文字/基础图形/便签 是否真弹出编辑框。
 * 只读：不改页面源码/剧本/截图，只打印探测结果。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const results = [];
try {
  for (const id of ["text_title", "shape_a", "note_edit"]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    await page.goto(url, { waitUntil: "load" });
    await page.waitForTimeout(350);
    if (id === "note_edit") {
      await page.evaluate(() => {
        BR.data.add(BR.data.createNode("sticky_note", { id: "note_edit", x: 760, y: 560, width: 180, height: 120, text: "便签初始" }));
        BR.render.draw();
      });
    }
    await page.evaluate(() => {
      window.__dblCount = 0;
      document.querySelector("#stage").addEventListener("dblclick", (e) => {
        window.__dblCount++;
        window.__dblTarget = e.target.tagName + "/" + (e.target.closest("[data-node-id]")?.getAttribute("data-node-id") || "none");
      });
    });
    const before = await page.locator("#text-dialog").first().isVisible();
    const node = page.locator(`.node[data-node-id=${id}]`);
    await node.dblclick();
    await page.waitForTimeout(200);
    const dlg = page.locator("#text-dialog").first();
    const after = await dlg.isVisible();
    const boundId = await dlg.getAttribute("data-node-id");
    const input = await page.locator("#text-input").inputValue();
    const dblEvent = await page.evaluate(() => ({ count: window.__dblCount, target: window.__dblTarget || null }));
    results.push({ id, beforeOpen: before, afterOpen: after, boundId, input, dblEvent });
    if (after) await page.locator('#text-dialog button[value=cancel]').click();
    await page.close();
  }
  console.log(JSON.stringify({ probe: "task-83-dblclick-edit", results }));
} finally {
  await browser.close();
}
