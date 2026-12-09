/* task-91 独立复验探针：点击-点击连线状态机（真实鼠标/键盘事件，逐态取证）。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";

const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const out = {};
const wc = (p, x, y) => p.evaluate(({ x, y }) => {
  const r = document.querySelector("#canvas-wrap").getBoundingClientRect();
  const s = BR.canvas.view.project(x, y);
  return { x: r.left + s.x, y: r.top + s.y };
}, { x, y });
const snap = (p) => p.evaluate(() => {
  const path = document.querySelector("#cvn-temp path.route-preview");
  return {
    nodes: BR.data.board.nodes.length,
    connectors: BR.data.board.nodes.filter((n) => n.type === "connector").length,
    state: BR.connectorTool.state(), pending: BR.connectorTool.isPending(), tool: BR.canvas.state.connectorTool,
    preview: !!path, d: path?.getAttribute("d") || null,
    halo: !!document.querySelector("#cvn-temp .snap-halo"), mark: !!document.querySelector("#cvn-temp .snap-mark"),
  };
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  const blank = await wc(p, 600, 590);

  // 进入工具与 idle 点空白无视
  await p.locator(".type-row[data-type=connector]").click();
  const s0 = await snap(p);
  await p.mouse.click(blank.x, blank.y);
  const s1 = await snap(p);
  out.idleBlankIgnored = { before: s0, after: s1, unchanged: ["nodes", "connectors", "preview", "d"].every((k) => s0[k] === s1[k]) && !s1.pending && s1.state === "idle" };

  // idle 点元素 → pending，预览随鼠标变
  await p.locator(".node[data-node-id=shape_a]").click();
  const s2 = await snap(p);
  await p.mouse.move(...Object.values(await wc(p, 340, 310)));
  const s3 = await snap(p);
  await p.mouse.move(...Object.values(await wc(p, 430, 170)));
  const s4 = await snap(p);
  const t = await wc(p, 480, 200); await p.mouse.move(t.x, t.y); await p.waitForTimeout(80);
  const s5 = await snap(p);
  out.pendingFollow = { opened: s2, move1: s3, move2: s4, overTarget: s5,
    previewFollows: s2.preview && s3.preview && s4.preview && s3.d !== s4.d && (s3.d.match(/L/g) || []).length >= 2,
    targetHighlight: s5.halo && s5.mark };

  // pending 点空白 → 取消；核对状态是否回 idle
  await p.mouse.click(blank.x, blank.y);
  const s6 = await snap(p);
  await p.locator(".node[data-node-id=shape_a]").click();
  const s7 = await snap(p);
  out.pendingBlankCancel = { afterCancel: s6, canRestart: s7.pending,
    noConnectorAdded: s6.connectors === s0.connectors, previewGone: !s6.preview,
    stateIsIdle: s6.state === "idle", toolStillArmed: s6.tool === true };

  // pending 点另一元素 → 完成并退出；随后点空白无视
  await p.locator(".node[data-node-id=shape_b]").click();
  const s8 = await snap(p);
  const anchors = await p.evaluate(() => {
    const cs = BR.data.board.nodes.filter((n) => n.type === "connector");
    const n = cs[cs.length - 1];
    return { start: n.connector.start?.attached_object?.id || null, end: n.connector.end?.attached_object?.id || null };
  });
  await p.mouse.click(blank.x, blank.y);
  const s9 = await snap(p);
  out.complete = { afterComplete: s8, anchors, afterLaterBlank: s9,
    addedOne: s8.connectors === s0.connectors + 1, exited: !s8.tool && !s8.pending && s8.state === "idle",
    laterBlankIgnored: s9.connectors === s8.connectors && !s9.preview };

  // pending Esc / 点自身取消
  await p.locator(".type-row[data-type=connector]").click();
  await p.locator(".node[data-node-id=shape_a]").click();
  const beforeEsc = await snap(p);
  await p.keyboard.press("Escape");
  const afterEsc = await snap(p);
  await p.locator(".node[data-node-id=shape_a]").click();
  const beforeSelf = await snap(p);
  await p.locator(".node[data-node-id=shape_a]").click();
  const afterSelf = await snap(p);
  out.cancels = { beforeEsc, afterEsc, beforeSelf, afterSelf,
    escCancelled: beforeEsc.pending && !afterEsc.pending && afterEsc.connectors === s8.connectors,
    selfCancelled: beforeSelf.pending && !afterSelf.pending && afterSelf.connectors === s8.connectors };

  // 工具栏连线按钮 = 第一次点元素
  await p.keyboard.press("Escape");
  await p.locator(".node[data-node-id=shape_a]").click();
  await p.locator("#node-toolbar [data-action=connect]").click();
  const s10 = await snap(p);
  out.toolbarEquivalent = { state: s10, pending: s10.pending, preview: s10.preview };
  await p.keyboard.press("Escape"); // 取消 pending
  await p.keyboard.press("Escape"); // idle 下退出连线工具
  const toolExited = await snap(p);

  // 连接点拖拽已禁用（确认工具已退出后再测）
  await p.locator(".node[data-node-id=shape_a]").click();
  const ports = await p.locator(".port").count();
  const cBefore = (await snap(p)).connectors;
  const from = await p.evaluate(() => { const e = document.querySelector('.port[data-port=right]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  const to = await p.evaluate(() => { const e = document.querySelector('.node[data-node-id=shape_c]'); const r = e.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
  await p.mouse.move(from.x, from.y); await p.mouse.down(); await p.mouse.move(to.x, to.y, { steps: 12 }); await p.mouse.up();
  const s11 = await snap(p);
  out.portDragDisabled = { ports, toolBefore: toolExited.tool, connectorsBefore: cBefore, connectorsAfter: s11.connectors, pending: s11.pending, tool: s11.tool,
    disabled: s11.connectors === cBefore && !s11.pending };
  console.log(JSON.stringify({ probe: "task-91-click-click-state-machine", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
