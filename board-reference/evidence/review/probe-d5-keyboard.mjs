/* task-87 独立复验探针：用真实键盘事件验证 D5 修复。只读，不改源码/剧本/截图。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const snap = (page, id) => page.evaluate((id) => {
  const n = BR.data.get(id);
  const m = document.querySelector("#cvn-context");
  const s = document.querySelector("#cvn-context-sub");
  const a = document.activeElement;
  return {
    pos: n ? { x: n.x, y: n.y } : null,
    locked: n ? n.locked : null,
    arrow: n?.connector ? n.connector.arrow_style : null,
    menuOpen: !!m, subOpen: !!s,
    focusKey: a?.dataset?.key || null,
    focusInMenu: !!a?.closest?.("#cvn-context"),
    focusInSub: !!a?.closest?.("#cvn-context-sub"),
  };
}, id);
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await page.goto(url, { waitUntil: "load" });
  await page.waitForTimeout(350);

  // 1) 元素：选中后右键，↓↓ 不动节点、菜单保持、焦点在菜单内；Enter 执行并关闭
  const e0 = await snap(page, "shape_a");
  await page.locator(".node[data-node-id=shape_a]").click({ button: "right" });
  const e1 = await snap(page, "shape_a");
  await page.keyboard.press("ArrowDown");
  const e2 = await snap(page, "shape_a");
  await page.keyboard.press("ArrowDown");
  const e3 = await snap(page, "shape_a");
  await page.keyboard.press("Enter");
  const e4 = await snap(page, "shape_a");
  out.element = { before: e0, opened: e1, down1: e2, down2: e3, afterEnter: e4,
    posUnchanged: JSON.stringify(e0.pos) === JSON.stringify(e3.pos), menuHeld: e1.menuOpen && e2.menuOpen && e3.menuOpen,
    focusHeld: e2.focusInMenu && e3.focusInMenu, enterWorked: e4.locked === true && !e4.menuOpen };

  // 2) 连线：↓↓ 不动连线；→ 开子菜单；子菜单 ↓↓ Enter 改箭头；← 回父；Esc 关
  await page.locator(".node[data-node-id=conn_1]").click({ button: "right" });
  const c0 = await snap(page, "conn_1");
  await page.keyboard.press("ArrowDown");
  const c1 = await snap(page, "conn_1");
  await page.keyboard.press("ArrowUp");
  const c2 = await snap(page, "conn_1");
  await page.keyboard.press("ArrowRight");
  const c3 = await snap(page, "conn_1");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  const c4 = await snap(page, "conn_1");
  await page.keyboard.press("Enter");
  const c5 = await snap(page, "conn_1");
  await page.locator(".node[data-node-id=conn_1]").click({ button: "right" });
  await page.keyboard.press("ArrowRight");
  const c6 = await snap(page, "conn_1");
  await page.keyboard.press("ArrowLeft");
  const c7 = await snap(page, "conn_1");
  await page.keyboard.press("Escape");
  const c8 = await snap(page, "conn_1");
  out.connector = { opened: c0, down: c1, up: c2, right: c3, subDown2: c4, afterEnter: c5, reopenedSub: c6, afterLeft: c7, afterEsc: c8,
    posUnchanged: [c0, c1, c2, c3, c4, c5].every((s) => JSON.stringify(s.pos) === JSON.stringify(c0.pos)),
    submenuRoundTrip: c3.subOpen && c3.focusInSub && !c6.subOpen === false && c7.focusKey === "arrow" && c7.menuOpen && !c7.subOpen,
    escClosed: !c8.menuOpen && !c8.subOpen, enterChangedArrow: c5.arrow === "empty_triangle_arrow" };

  // 3) S11 新增用例：有选中时开空白菜单，方向键不动节点
  await page.evaluate(() => BR.canvas.selectOnly("shape_a"));
  const b0 = await snap(page, "shape_a");
  const blank = await page.evaluate(() => {
    const r = document.querySelector("#canvas-wrap").getBoundingClientRect();
    return { x: r.left + 600, y: r.top + 590 };
  });
  await page.mouse.click(blank.x, blank.y, { button: "right" });
  await page.keyboard.press("ArrowDown");
  const b1 = await snap(page, "shape_a");
  out.blankWithSelection = { before: b0, after: b1, posUnchanged: JSON.stringify(b0.pos) === JSON.stringify(b1.pos), menuHeld: b1.menuOpen, focusInMenu: b1.focusInMenu };
  // 点外关闭回归
  await page.mouse.click(300, 120);
  const b2 = await snap(page, "shape_a");
  out.outsideClick = { closed: !b2.menuOpen };

  // 4) 开发者还声明 Home/End/Tab/Space 被菜单消费：补测
  await page.locator(".node[data-node-id=shape_a]").click({ button: "right" });
  await page.keyboard.press("End");
  const k1 = await snap(page, "shape_a");
  await page.keyboard.press("Home");
  const k2 = await snap(page, "shape_a");
  await page.keyboard.press("Tab");
  const k3 = await snap(page, "shape_a");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("Space");
  const k4 = await snap(page, "shape_a");
  const status = await page.locator("#status-text").innerText();
  out.otherKeys = { afterEnd: k1.focusKey, afterHome: k2.focusKey, afterTab: { key: k3.focusKey, inMenu: k3.focusInMenu, open: k3.menuOpen }, afterSpace: { open: k4.menuOpen, focus: k4.focusKey }, status };
  await page.keyboard.press("Escape");
  console.log(JSON.stringify({ probe: "task-87-D5-keyboard", out }, null, 2));
  await page.close();
} finally {
  await browser.close();
}
