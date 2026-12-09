/* task-85 独立复验探针：用真实鼠标/键盘事件验证四项修复，不只看 DOM 是否存在。
 * 只读：不改源码/剧本/其它证据；结果打印到 stdout。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const open = async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(350);
  return page;
};
const client = (page, x, y) => page.evaluate(({ x, y }) => {
  const r = document.querySelector("#canvas-wrap").getBoundingClientRect();
  const s = BR.canvas.view.project(x, y);
  return { x: r.left + s.x, y: r.top + s.y };
}, { x, y });
const drag = async (page, a, b) => {
  await page.mouse.move(a.x, a.y); await page.mouse.down();
  await page.mouse.move(b.x, b.y, { steps: 14 }); await page.mouse.up();
};
try {
  // 1) 容器真容器：真实拖拽 section，子元素世界坐标跟随、相对坐标不变；删除级联
  {
    const page = await open();
    const before = await page.evaluate(() => ({
      s: BR.data.worldOf(BR.data.get("section_1")),
      c: BR.data.worldOf(BR.data.get("shape_a")),
      rel: { x: BR.data.get("shape_a").x, y: BR.data.get("shape_a").y },
      parent: BR.data.get("shape_a").parent_id,
    }));
    const a = await client(page, before.s.x + 15, before.s.y + 15);
    const b = { x: a.x + 110, y: a.y + 55 };
    const under = await page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return el?.closest?.("[data-node-id]")?.getAttribute("data-node-id") || null;
    }, a);
    await drag(page, a, b);
    const after = await page.evaluate(() => ({
      s: BR.data.worldOf(BR.data.get("section_1")),
      c: BR.data.worldOf(BR.data.get("shape_a")),
      rel: { x: BR.data.get("shape_a").x, y: BR.data.get("shape_a").y },
    }));
    const ds = { x: after.s.x - before.s.x, y: after.s.y - before.s.y };
    const dc = { x: after.c.x - before.c.x, y: after.c.y - before.c.y };
    await page.evaluate(() => BR.canvas.selectOnly("section_1"));
    await page.keyboard.press("Delete");
    const cascade = await page.evaluate(() => ({ section: BR.data.get("section_1") === undefined, child: BR.data.get("shape_a") === undefined }));
    out.container = { parent: before.parent, dragStartUnderNode: under, sectionDelta: ds, childDelta: dc, relBefore: before.rel, relAfter: after.rel, cascade };
    await page.close();
  }

  // 2) pinned 工具栏：真实 hover 容器空白，目标与位置不跳
  {
    const page = await open();
    await page.locator(".node[data-node-id=shape_a]").click();
    await page.waitForFunction(() => { const t = document.querySelector("#node-toolbar"); return t && !t.hidden && t.dataset.target === "shape_a"; });
    const t0 = await page.evaluate(() => { const t = document.querySelector("#node-toolbar"); return { target: t.dataset.target, top: t.style.top, hidden: t.hidden }; });
    const hoverAt = await client(page, 870, 70);
    const under = await page.evaluate(({ x, y }) => {
      const el = document.elementFromPoint(x, y);
      return el?.closest?.("[data-node-id]")?.getAttribute("data-node-id") || null;
    }, hoverAt);
    await page.mouse.move(hoverAt.x, hoverAt.y);
    await page.waitForTimeout(260);
    const t1 = await page.evaluate(() => { const t = document.querySelector("#node-toolbar"); return { target: t.dataset.target, top: t.style.top, hidden: t.hidden }; });
    out.toolbarPinned = { before: t0, after: t1, hoverUnderNode: under, unchanged: JSON.stringify(t0) === JSON.stringify(t1) };
    await page.close();
  }

  // 3) 画笔包围框真实拖拽：lines 与 x/y 等量平移
  {
    const page = await open();
    const p0 = await page.evaluate(() => JSON.parse(JSON.stringify(BR.data.get("paint_1"))));
    const c = await client(page, p0.x + p0.width / 2, p0.y + p0.height / 2);
    await drag(page, c, { x: c.x + 65, y: c.y + 35 });
    const p1 = await page.evaluate(() => JSON.parse(JSON.stringify(BR.data.get("paint_1"))));
    out.paint = {
      nodeDelta: { x: p1.x - p0.x, y: p1.y - p0.y },
      lineDelta: { x: p1.paint.lines[0].x - p0.paint.lines[0].x, y: p1.paint.lines[0].y - p0.paint.lines[0].y },
      lineCount: p1.paint.lines.length,
    };
    await page.close();
  }

  // 4) 右键菜单：三上下文 + 键盘 + 点外关闭 + 子菜单键盘
  {
    const page = await open();
    const blank = await client(page, 600, 590);
    await page.mouse.click(blank.x, blank.y, { button: "right" });
    const blankMenu = await page.evaluate(() => {
      const m = document.querySelector("#cvn-context");
      return m && { role: m.getAttribute("role"), label: m.getAttribute("aria-label"), items: [...m.querySelectorAll("button")].map((b) => b.dataset.key), focus: document.activeElement?.dataset?.key || null };
    });
    await page.keyboard.press("Escape");
    const escClosed = await page.evaluate(() => document.querySelector("#cvn-context") === null);
    await page.mouse.click(blank.x, blank.y, { button: "right" });
    await page.mouse.click(300, 120); // 点菜单外（顶栏区域）
    const outsideClosed = await page.evaluate(() => document.querySelector("#cvn-context") === null);

    await page.locator(".node[data-node-id=shape_a]").click({ button: "right" });
    const elemKeys = await page.evaluate(() => [...document.querySelectorAll("#cvn-context button")].map((b) => b.dataset.key));
    const elemFocus0 = await page.evaluate(() => document.activeElement?.dataset?.key || null);
    const elemPos0 = await page.evaluate(() => { const n = BR.data.get("shape_a"); return { x: n.x, y: n.y }; });
    await page.keyboard.press("ArrowDown");
    const elemKeyboard = await page.evaluate(() => ({
      menuStillOpen: !!document.querySelector("#cvn-context"),
      focus: document.activeElement?.dataset?.key || null,
      pos: (() => { const n = BR.data.get("shape_a"); return { x: n.x, y: n.y }; })(),
    }));
    out.elementMenuKeyboard = { focus0: elemFocus0, pos0: elemPos0, afterArrowDown: elemKeyboard };
    await page.keyboard.press("Escape");
    await page.locator(".node[data-node-id=conn_1]").click({ button: "right" });
    const connKeys = await page.evaluate(() => [...document.querySelectorAll("#cvn-context button")].map((b) => b.dataset.key));
    // 打开箭头子菜单，验证 ↑↓ 只在子菜单内移动、ArrowLeft 回父、Esc 全关
    await page.locator('#cvn-context button[data-key=arrow]').click();
    const focused = () => page.evaluate(() => {
      const a = document.activeElement;
      return { tag: a?.tagName || null, id: a?.id || null, key: a?.dataset?.key || null, inSub: !!a?.closest?.("#cvn-context-sub"), inMenu: !!a?.closest?.("#cvn-context"), subExists: !!document.querySelector("#cvn-context-sub"), menuExists: !!document.querySelector("#cvn-context") };
    });
    const sub0 = await page.evaluate(() => ({ open: !!document.querySelector("#cvn-context-sub"), focus: document.activeElement?.dataset?.key || null, count: document.querySelectorAll("#cvn-context-sub button").length }));
    const f0 = await focused();
    const connBefore = await page.evaluate(() => { const n = BR.data.get("conn_1"); return { x: n.x, y: n.y }; });
    await page.keyboard.press("ArrowDown");
    const connAfter = await page.evaluate(() => { const n = BR.data.get("conn_1"); return { x: n.x, y: n.y }; });
    out.submenuArrowMovedNode = { before: connBefore, after: connAfter };
    const f1 = await focused();
    await page.keyboard.press("ArrowDown");
    const f2 = await focused();
    await page.keyboard.press("ArrowLeft");
    const backToParent = await page.evaluate(() => ({ subGone: !document.querySelector("#cvn-context-sub"), focus: document.activeElement?.dataset?.key || null }));
    const f3 = await focused();
    out.submenuFocusTrace = { f0, f1, f2, f3 };
    await page.keyboard.press("Escape");
    const subEsc = await page.evaluate(() => !document.querySelector("#cvn-context") && !document.querySelector("#cvn-context-sub"));
    out.contextMenu = { blankMenu, escClosed, outsideClosed, elemKeys, connKeys, sub0, backToParent, escClosedAll: subEsc };
    await page.close();
  }
  console.log(JSON.stringify({ probe: "task-85-batch2-real-events", out }, null, 2));
} finally {
  await browser.close();
}
