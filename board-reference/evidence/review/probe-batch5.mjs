/* task-93 独立复验探针：取消彻底退出 / 工具栏连线入口 / SVG 图标集（真实事件 + DOM/CSS 审计）。 */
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
const st = (p) => p.evaluate(() => ({
  state: BR.connectorTool.state(), pending: BR.connectorTool.isPending(), tool: BR.canvas.state.connectorTool,
  mode: BR.canvas.state.mode, selected: [...BR.canvas.state.selection],
  connectors: BR.data.board.nodes.filter((n) => n.type === "connector").length,
  preview: !!document.querySelector("#cvn-temp path.route-preview"),
}));
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const requests = [];
  p.on("request", (r) => requests.push(r.url()));
  await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(350);
  const blank = await wc(p, 600, 590);

  // 1) 取消彻底退出：空白 / Esc / 点自身
  const cancelResults = {};
  for (const kind of ["blank", "esc", "self"]) {
    await p.locator(".type-row[data-type=connector]").click();
    await p.locator(".node[data-node-id=shape_a]").click();
    const before = await st(p);
    if (kind === "blank") await p.mouse.click(blank.x, blank.y);
    else if (kind === "esc") await p.keyboard.press("Escape");
    else await p.locator(".node[data-node-id=shape_a]").click();
    const after = await st(p);
    await p.locator(".node[data-node-id=shape_a]").click();
    const reclick = await st(p);
    cancelResults[kind] = { before, after, reclick,
      fullyExited: after.state === "idle" && !after.tool && after.mode === "select" && !after.preview,
      reclickSelectsOnly: reclick.selected.includes("shape_a") && !reclick.pending && !reclick.tool && !reclick.preview };
    await p.keyboard.press("Escape");
  }
  out.cancel = cancelResults;

  // 2) 工具栏 connect 项
  await p.locator(".node[data-node-id=shape_a]").click();
  const tb = await p.evaluate(() => {
    const bs = [...document.querySelectorAll("#node-toolbar button")].filter((b) => !b.hidden);
    return { order: bs.map((b) => b.dataset.action).join(","), connectIndex: bs.findIndex((b) => b.dataset.action === "connect"),
      svg: !!bs.find((b) => b.dataset.action === "connect")?.querySelector("svg"),
      label: bs.find((b) => b.dataset.action === "connect")?.getAttribute("aria-label") };
  });
  await p.locator("#node-toolbar [data-action=connect]").click();
  const tbState = await st(p);
  out.toolbarConnect = { ...tb, afterClick: tbState, entersPending: tbState.pending && tbState.tool && !!tbState.preview };
  await p.keyboard.press("Escape");

  // 3) SVG 图标集审计：工具栏 / 右键菜单 / 左侧列表 / 顶栏 / HUD
  await p.locator(".node[data-node-id=shape_a]").click();
  await p.waitForTimeout(120);
  const bb = await wc(p, 600, 590);
  await p.mouse.click(bb.x, bb.y, { button: "right" });
  const iconAudit = await p.evaluate(() => {
    const bad = /[\u2190-\u21FF\u2300-\u23FF\u25A0-\u27BF\u2B00-\u2BFF\u{1F000}-\u{1FAFF}]/u;
    const groups = {
      toolbar: [...document.querySelectorAll("#node-toolbar button")],
      context: [...document.querySelectorAll("#cvn-context button")],
      topbar: [...document.querySelectorAll("#topbar button")],
      sidebar: [...document.querySelectorAll(".type-row, .element-item")],
      hud: [...document.querySelectorAll("#statusbar .hud-icon")],
    };
    const lum = (rgb) => {
      const c = rgb.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
      return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
    };
    const parse = (s) => (s.match(/[\d.]+/g) || []).slice(0, 4).map(Number);
    const bgOf = (el) => {
      let e = el;
      while (e) {
        const c = parse(getComputedStyle(e).backgroundColor);
        if (c.length >= 3 && (c[3] === undefined || c[3] > 0.5)) return c;
        e = e.parentElement;
      }
      return [255, 255, 255];
    };
    const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const report = {};
    for (const [name, els] of Object.entries(groups)) {
      report[name] = {
        count: els.length,
        missingSvg: els.filter((e) => !e.querySelector("svg")).length,
        missingSvgWhich: els.filter((e) => !e.querySelector("svg")).map((e) => ({ id: e.id || null, text: (e.textContent || "").trim().slice(0, 20), aria: e.getAttribute("aria-label") })),
        emoji: els.filter((e) => bad.test(e.textContent || "") || bad.test(e.getAttribute("aria-label") || "") || bad.test(e.getAttribute("title") || "")).length,
      };
    }
    const buttons = [...groups.toolbar, ...groups.context, ...groups.topbar];
    const iconOnly = buttons.filter((b) => !(b.textContent || "").trim());
    report.iconOnly = { count: iconOnly.length, missingAriaLabel: iconOnly.filter((b) => !b.getAttribute("aria-label")).length };
    const contrast = iconOnly.map((b) => ({
      id: b.dataset.action || b.dataset.key || b.id || "(anon)",
      ratio: Number(ratio(parse(getComputedStyle(b).color), bgOf(b)).toFixed(2)),
    }));
    report.contrast = { samples: contrast.length, min: Math.min(...contrast.map((c) => c.ratio)), below3: contrast.filter((c) => c.ratio < 3) };
    return report;
  });
  out.icons = iconAudit;
  out.network = { total: requests.length, external: requests.filter((u) => /^https?:/.test(u)) };
  console.log(JSON.stringify({ probe: "task-93-cancel-toolbar-icons", out }, null, 2));
  await p.close();
} finally { await browser.close(); }
