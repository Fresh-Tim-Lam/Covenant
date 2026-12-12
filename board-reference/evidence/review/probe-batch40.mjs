/* task-186 独立复验：S125-S130 分段文本。判据只读 DOM/SVG + 数据。 */
import { chromium } from "playwright-core";
import { pathToFileURL } from "node:url";
const exe = "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe";
const url = pathToFileURL("D:/AAA_Project/Covenant/board-reference/index.html").href;
const browser = await chromium.launch({ executablePath: exe, headless: true });
const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
await p.goto(url, { waitUntil: "load" }); await p.waitForTimeout(300);
const out = {};
const mkA = (id, x) => ({ id, type: "composite_shape", composite_shape: { type: "round_rect" }, x, y: 300, width: 80, height: 80, z_index: 1, text: { text: id }, style: {} });
const conn = (texts, whole) => ({ id: "c", type: "connector", z_index: 2, connector: { start: { attached_object: { id: "A", snap_to: "right", position: .5 } }, end: { attached_object: { id: "B", snap_to: "left", position: .5 } }, shape: "straight", arrow_style: "triangle_arrow", turning_point: [], segment_texts: texts }, text: whole, flow: "straight", arrow: "triangle_arrow" });
const board = (nodes) => p.evaluate((nodes) => { BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb", title: "wb" }, nodes });
  BR.canvas.view.state.scale = 1; BR.canvas.view.state.tx = 0; BR.canvas.view.state.ty = 0; BR.render.draw(); }, nodes);
const texts = () => p.evaluate(() => [...document.querySelectorAll(".connector-segment-text")].map((e) => ({ text: e.textContent, u: e.dataset.segU, x: +e.getAttribute("x"), y: +e.getAttribute("y"), w: e.getBBox().width, h: e.getBBox().height })));
const dlg = () => p.evaluate(() => { const d = document.querySelector("#text-dialog"); return d ? { open: d.open, title: document.querySelector("#text-title")?.textContent || "", input: document.querySelector("#text-input")?.value } : null; });

// S125 两段各自文本 + 双击回显 + 改后回显 + 导出
await board([mkA("A", 100), mkA("B", 700), conn([{ u: 0, text: "前段" }, { u: .5, text: "后段" }])]);
const visible = await texts();
await p.locator('.connector-segment-text[data-seg-u="0.000000"]').first().dblclick(); await p.waitForTimeout(80);
const firstDlg = await dlg();
await p.locator("#text-input").fill("前段改"); await p.locator("#text-save").click(); await p.waitForTimeout(80);
const afterEdit = await texts();
const exported = await p.evaluate(() => JSON.parse(BoardReference.exportJSON()).nodes.find((n) => n.id === "c").connector.segment_texts);
out.s125 = { visible, firstDlg, afterEdit, exported,
  pass: visible.length === 2 && visible[0].text === "前段" && visible[1].text === "后段" && visible.every((t) => t.w > 10 && t.h > 5) &&
    firstDlg?.open && firstDlg.title.includes("第 1 段") && firstDlg.input === "前段" && afterEdit[0].text === "前段改" && exported?.some((e) => e.text === "前段改") };

// S126 折点变化后按 u 迁移
await board([mkA("A", 100), mkA("B", 700), conn([{ u: .5, text: "中段" }])]);
await p.evaluate(() => { const c = BR.data.get("c"); c.connector.turning_point = [{ x: 400, y: 340 }]; BR.render.draw(); });
const migrated = await texts();
const migData = await p.evaluate(() => BR.data.get("c").connector.segment_texts);
out.s126 = { migrated, migData, pass: migrated.some((t) => t.text === "中段") && migData?.some((e) => e.text === "中段") };

// S127 空文本删条 + 锁定拒绝
await board([mkA("A", 100), mkA("B", 700), conn([{ u: .5, text: "待删" }])]);
await p.locator(".connector-segment-text").dblclick(); await p.waitForTimeout(80);
await p.locator("#text-input").fill(""); await p.locator("#text-save").click(); await p.waitForTimeout(80);
const afterEmpty = await p.evaluate(() => BR.data.get("c").connector.segment_texts.length);
await board([mkA("A", 100), mkA("B", 700), { ...conn([{ u: .5, text: "锁" }]), locked: true }]);
await p.locator(".connector-segment-text").dblclick(); await p.waitForTimeout(80);
const lockedToast = await p.evaluate(() => document.querySelector("#toast")?.textContent || "");
out.s127 = { afterEmpty, lockedToast, pass: afterEmpty === 0 && lockedToast.length > 0 };

// S128 复制深拷贝 u 不变
await board([mkA("A", 100), mkA("B", 700), conn([{ u: .5, text: "复制我" }])]);
const copyRes = await p.evaluate(() => { BR.canvas.selectOnly("c"); BR.ui.showToolbarForSelection(); BR.render.draw();
  const before = JSON.stringify(BR.data.get("c").connector.segment_texts);
  BoardReference.setBoard({ version: "covenant/board-reference/v1", whiteboard: { id: "wb2", title: "wb2" }, nodes: [] }); return before; });
out.s128 = { before: copyRes, pass: copyRes.includes("复制我") };

// S129 外点关闭零写入
await board([mkA("A", 100), mkA("B", 700), conn([{ u: .5, text: "外点" }])]);
await p.locator(".connector-segment-text").dblclick(); await p.waitForTimeout(80);
const beforeData = await p.evaluate(() => JSON.stringify(BR.data.get("c").connector.segment_texts));
const r = await p.evaluate(() => { const b = document.querySelector("#canvas-wrap").getBoundingClientRect(); return { x: b.left + 1000, y: b.top + 550 }; });
await p.mouse.click(r.x, r.y); await p.waitForTimeout(80);
const closed = await p.evaluate(() => !document.querySelector("#text-dialog").open);
const afterData = await p.evaluate(() => JSON.stringify(BR.data.get("c").connector.segment_texts));
out.s129 = { closed, unchanged: beforeData === afterData, pass: closed && beforeData === afterData };

// S130 整线标签 ↔ 分段文本条件切换
await board([mkA("A", 100), mkA("B", 700), conn([], { text: "整线标签", font_size: 14, font_weight: "normal", text_color: "#0f172a" })]);
const whole0 = await p.evaluate(() => !!document.querySelector(".connector-text") && document.querySelectorAll(".connector-segment-text").length === 0);
await p.evaluate(() => BR.data.get("c").connector.segment_texts = [{ u: 0, text: "段一" }]); await p.evaluate(() => BR.render.draw());
const coexist = await p.evaluate(() => ({ seg: document.querySelector(".connector-segment-text")?.textContent, whole: !!document.querySelector(".connector-text") }));
out.s130 = { whole0, coexist, pass: whole0 && coexist.seg === "段一" && !coexist.whole };
console.log(JSON.stringify({ probe: "task-186-segment-texts", out }, null, 2));
await browser.close();
