#!/usr/bin/env node
/** board-reference 极简真实浏览器场景 runner（Edge/Chromium headless，逐步截图留证）。
 * 用法：node board-reference/run-scenarios.mjs [--only S1]
 * 只写 board-reference/evidence/**，不触碰 Covenant 其它目录。 */
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const pageUrl = pathToFileURL(join(here, "index.html")).href;
const edges = [
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
  "C:/Program Files/Google/Chrome/Application/chrome.exe",
];
const executablePath = edges.find((p) => { try { readFileSync(p); return true; } catch { return false; } });
if (!executablePath) { console.error("未找到 Edge/Chrome"); process.exit(2); }
const only = process.argv.indexOf("--only") >= 0 ? process.argv[process.argv.indexOf("--only") + 1] : null;
const outFlag = process.argv.indexOf("--out") >= 0 ? process.argv[process.argv.indexOf("--out") + 1] : null;
const outRoot = outFlag ? resolve(process.cwd(), outFlag) : join(here, "evidence");
const scenarioDir = join(here, "scenarios");
const files = readdirSync(scenarioDir).filter((f) => f.endsWith(".json")).sort();
const scenarios = files.map((f) => JSON.parse(readFileSync(join(scenarioDir, f), "utf8"))).filter((s) => !only || s.id === only);
if (!scenarios.length) { console.error("无场景"); process.exit(2); }
const report = { runner: "board-reference/run-scenarios.mjs", browser: executablePath, startedAt: new Date().toISOString(), scenarios: [], summary: { total: 0, passed: 0, failed: 0 } };

async function canvasBox(page) { return page.locator("#canvas-wrap").boundingBox(); }
async function screenPoint(page, x, y) { const b = await canvasBox(page); return { x: b.x + x, y: b.y + y }; }
async function worldToClient(page, p) {
  return page.evaluate(({ x, y }) => {
    const b = document.querySelector("#canvas-wrap").getBoundingClientRect();
    const s = BR.canvas.view.project(x, y);
    return { x: b.left + s.x, y: b.top + s.y };
  }, p);
}
async function centerOf(page, selector) {
  const b = await page.locator(selector).first().boundingBox();
  if (!b) throw new Error(`选择器不可见/无边界: ${selector}`);
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
function assertEqual(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) throw new Error(`${msg}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
}

async function runAction(page, step, shot) {
  switch (step.action) {
    case "goto": await page.goto(pageUrl, { waitUntil: "load" }); await page.waitForTimeout(300); break;
    case "reload": await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300); break;
    case "click": await page.locator(step.selector).first().click({ timeout: 5000 }); break;
    case "clickAt": await page.mouse.click(step.x, step.y); break;
    case "dblclickAt": { if (step.toWorldEval) { const p = await worldToClient(page, await page.evaluate(step.toWorldEval)); await page.mouse.dblclick(p.x, p.y); } else await page.mouse.dblclick(step.x, step.y); break; }
    case "selectOption": await page.locator(step.selector).first().selectOption(step.value); break;
    case "dblclick": await page.locator(step.selector).first().dblclick({ timeout: 5000, force: true }); break;
    case "fill": await page.locator(step.selector).first().fill(step.value, { timeout: 5000 }); break;
    case "key": await page.keyboard.press(step.key); break;
    case "mouseClick": { const p = await screenPoint(page, step.x, step.y); await page.mouse.click(p.x, p.y); break; }
    case "rightDrag": {
      const a = step.fromSelector ? await centerOf(page, step.fromSelector) : await screenPoint(page, step.from[0], step.from[1]);
      const b = step.toWorld ? await worldToClient(page, step.toWorld) : { x: a.x + (step.dx || 0), y: a.y + (step.dy || 0) };
      await page.mouse.move(a.x, a.y); await page.mouse.down({ button: "right" }); await page.mouse.move(b.x, b.y, { steps: 12 }); await page.waitForTimeout(60);
      if (step.assertDuring) { const ok = await page.evaluate(step.assertDuring); if (!ok) throw new Error(step.duringMessage || "右键拖拽中实时断言失败"); }
      await page.mouse.up({ button: "right" }); break;
    }
    case "mouseClickWorld": { const p = await worldToClient(page, step.world); await page.mouse.click(p.x, p.y); break; }
    case "mouseMove": { const p = await screenPoint(page, step.x, step.y); await page.mouse.move(p.x, p.y); break; }
    case "mouseMoveWorld": { const p = await worldToClient(page, step.world); await page.mouse.move(p.x, p.y); break; }
    case "rightClick": {
      if (step.selector) await page.locator(step.selector).first().click({ button: "right", timeout: 5000, force: true });
      else if (step.toWorldEval) { const p = await worldToClient(page, await page.evaluate(step.toWorldEval)); await page.mouse.click(p.x, p.y, { button: "right" }); }
      else { const p = await screenPoint(page, step.x, step.y); await page.mouse.click(p.x, p.y, { button: "right" }); }
      break;
    }
    case "mouseDrag": {
      const a = await screenPoint(page, step.from[0], step.from[1]);
      const b = await screenPoint(page, step.to[0], step.to[1]);
      await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 12 }); await page.mouse.up(); break;
    }
    case "dragSampled": {
      const a = step.fromSelector ? await centerOf(page, step.fromSelector) : step.fromWorld ? await worldToClient(page, step.fromWorld) : await screenPoint(page, step.from[0], step.from[1]);
      const b = step.toWorldEval ? await worldToClient(page, await page.evaluate(step.toWorldEval)) : step.toSelector ? await centerOf(page, step.toSelector) : step.toWorld ? await worldToClient(page, step.toWorld) : { x: a.x + (step.dx || 0), y: a.y + (step.dy || 0) };
      await page.mouse.move(a.x, a.y); await page.mouse.down();
      for (let k = 1; k <= 12; k++) {
        await page.mouse.move(a.x + (b.x - a.x) * k / 12, a.y + (b.y - a.y) * k / 12);
        await page.waitForTimeout(20);
        if (step.assertDuring) { const ok = await page.evaluate(step.assertDuring); if (!ok) throw new Error(`${step.duringMessage || "拖拽逐帧断言失败"} @ step ${k}/12`); }
      }
      if (step.assertAtEnd) { const ok = await page.evaluate(step.assertAtEnd); if (!ok) throw new Error(step.endMessage || "拖拽结束前断言失败"); }
      if (!step.hold) await page.mouse.up(); break;
    }
    case "chordDrag": {
      const a = step.fromWorld ? await worldToClient(page, step.fromWorld) : await screenPoint(page, step.from[0], step.from[1]);
      const b = step.toWorld ? await worldToClient(page, step.toWorld) : { x: a.x + (step.dx || 0), y: a.y + (step.dy || 0) };
      await page.mouse.move(a.x, a.y); await page.mouse.down({ button: "right" }); await page.mouse.down({ button: "left" });
      await page.mouse.move(b.x, b.y, { steps: 10 }); await page.mouse.up({ button: "left" }); await page.mouse.up({ button: "right" }); break;
    }
    case "dragPath": {
      const box = await page.locator(step.fromSelector).first().boundingBox();
      const b = step.toWorldEval ? await worldToClient(page, await page.evaluate(step.toWorldEval)) : await worldToClient(page, step.toWorld);
      const custom = step.points ? await Promise.all(step.points.map((pt) => worldToClient(page, pt))) : null;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await page.mouse.down();
      const samples = [];
      for (let i = 1; i <= Math.max(8, custom ? custom.length : 8); i++) {
        if (custom) await page.mouse.move(custom[Math.min(custom.length - 1, i - 1)].x, custom[Math.min(custom.length - 1, i - 1)].y, { steps: 2 });
        else await page.mouse.move(box.x + box.width / 2 + (b.x - box.x - box.width / 2) * i / 8, box.y + box.height / 2 + (b.y - box.y - box.height / 2) * i / 8, { steps: 2 });
        await page.waitForTimeout(20);
        samples.push(await page.evaluate(() => {
          const c = BR.data.board.nodes.find((n) => n.type === "connector" && BR.state.selection.has(n.id)) || BR.data.board.nodes.filter((n) => n.type === "connector").pop();
          if (!c) return null;
          const g = BR.render.connectorGeometry(c, BR.data.board);
          const ortho = g.points.every((p, i) => i === 0 || Math.abs(p.x - g.points[i - 1].x) < 1 || Math.abs(p.y - g.points[i - 1].y) < 1);
          const obstacles = BR.data.board.nodes.filter((n) => !["connector", "section"].includes(n.type)).map((n) => BR.data.worldOf(n));
          const hit = g.points.slice(1).some((p, i) => { const a = g.points[i]; return obstacles.some((o) => (Math.abs(a.y - p.y) < 1 && a.y > o.y && a.y < o.y + o.height && Math.min(Math.max(a.x, p.x), o.x + o.width) > Math.max(Math.min(a.x, p.x), o.x)) || (Math.abs(a.x - p.x) < 1 && a.x > o.x && a.x < o.x + o.width && Math.min(Math.max(a.y, p.y), o.y + o.height) > Math.max(Math.min(a.y, p.y), o.y))); });
          const end = c.connector.end;
          return { d: g.d, ortho, hit, target: end && end.attached_object ? end.attached_object.id : null, pos: end && end.position ? { x: end.position.x, y: end.position.y } : null, nodes: BR.data.board.nodes.length, domPaths: document.querySelectorAll('#layer-connectors path.connector-line').length, tempPaths: document.querySelectorAll('#cvn-temp path').length };
        }));
        if (step.sampleEval) { const sh = await page.evaluate(step.sampleEval); if (samples[samples.length - 1]) samples[samples.length - 1].extra = sh; }
      }
      await page.evaluate((s) => { window.__frames = s; }, samples);
      await page.mouse.up(); break;
    }
    case "dragSelector": {
      const a = step.fromWorld ? await worldToClient(page, step.fromWorld) : await centerOf(page, step.selector);
      const b = step.toSelector ? await centerOf(page, step.toSelector) : await worldToClient(page, step.toWorld || { x: 0, y: 0 });
      const target = step.toSelector || step.toWorld ? b : { x: a.x + (step.dx || 0), y: a.y + (step.dy || 0) };
      await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(target.x, target.y, { steps: 14 }); await page.waitForTimeout(60);
      if (step.assertDuring) { const ok = await page.evaluate(step.assertDuring); if (!ok) throw new Error(step.duringMessage || "拖拽中实时断言失败"); }
      await page.mouse.up(); break;
    }
    case "connectorDrag": {
      const a = await worldToClient(page, step.fromWorld);
      const b = await worldToClient(page, step.toWorld);
      await page.mouse.move(a.x, a.y); await page.mouse.down();
      await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 8 });
      await page.waitForTimeout(120);
      const ok = await page.evaluate(step.assertDuring);
      if (!ok) throw new Error(step.duringMessage || "拖拽中实时路由断言失败");
      if (shot) await shot(step.shotName || "live-route");
      await page.mouse.move(b.x, b.y, { steps: 12 }); await page.waitForTimeout(100);
      if (step.assertBeforeUp) { const done = await page.evaluate(step.assertBeforeUp); if (!done) throw new Error(step.beforeUpMessage || "释放前吸附断言失败"); if (shot) await shot(step.beforeUpShot || "snap-target"); }
      await page.mouse.up();
      break;
    }
    case "wheel": {
      const p = await screenPoint(page, step.x, step.y);
      await page.mouse.move(p.x, p.y); await page.mouse.wheel(0, step.deltaY); break;
    }
    case "marqueeWorld": {
      const a = await worldToClient(page, step.from); const b = await worldToClient(page, step.to);
      await page.mouse.move(a.x, a.y); await page.mouse.down(); await page.mouse.move(b.x, b.y, { steps: 14 }); await page.mouse.up(); break;
    }
    case "eval": await page.evaluate(step.script); break;
    case "assertEval": {
      const actual = await page.evaluate(step.script);
      if (Object.prototype.hasOwnProperty.call(step, "equals")) assertEqual(actual, step.equals, step.name || step.script);
      else if (!actual) throw new Error(`断言失败: ${step.name || step.script} => ${JSON.stringify(actual)}`);
      break;
    }
    case "assertCount": {
      const n = await page.locator(step.selector).count();
      if (step.equals != null) assertEqual(n, step.equals, `count ${step.selector}`);
      else if (step.min != null && n < step.min) throw new Error(`count ${step.selector}=${n} < ${step.min}`);
      break;
    }
    case "assertVisible": await page.locator(step.selector).first().waitFor({ state: "visible", timeout: 4000 }); break;
    case "assertText": {
      const text = await page.locator(step.selector).first().innerText();
      if (!text.includes(step.contains)) throw new Error(`text ${step.selector}=${JSON.stringify(text)} 不含 ${step.contains}`);
      break;
    }
    case "wait": await page.waitForTimeout(step.ms || 100); break;
    case "screenshot": break;
    default: throw new Error(`未知 action: ${step.action}`);
  }
  if (step.action !== "screenshot" || step.name) await shot(step.name || step.action);
}

const browser = await chromium.launch({ executablePath, headless: true });
try {
  for (const sc of scenarios) {
    const dir = join(outRoot, sc.id);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    const context = await browser.newContext({ viewport: { width: 1280, height: 720 }, locale: "zh-CN" });
    const page = await context.newPage();
    const pageErrors = [];
    page.on("pageerror", (e) => pageErrors.push(String(e && e.stack || e)));
    page.on("console", (m) => { if (m.type() === "error") pageErrors.push(m.text()); });
    const steps = [];
    let no = 0;
    async function shot(tag) {
      const file = join(dir, `${String(++no).padStart(2, "0")}-${String(tag).replace(/[^\w\u4e00-\u9fa5-]+/g, "-")}.png`);
      await page.screenshot({ path: file, fullPage: false });
      return file;
    }
    let failed = null;
    try {
      for (const step of sc.steps) {
        const started = Date.now();
        await runAction(page, step, shot);
        steps.push({ desc: step.desc || step.action, action: step.action, ms: Date.now() - started, ok: true });
      }
      if (pageErrors.length) throw new Error(`页面错误: ${pageErrors.join(" | ")}`);
    } catch (e) {
      failed = String(e && e.message || e);
      steps.push({ desc: "失败", ok: false, error: failed });
      try { await shot("failure"); } catch { /* ignore */ }
    }
    const passed = !failed;
    report.scenarios.push({ id: sc.id, name: sc.name, actor: sc.actor, goal: sc.goal, flowType: sc.flowType, status: passed ? "passed" : "failed", error: failed, pageErrors, steps });
    report.summary.total++; if (passed) report.summary.passed++; else report.summary.failed++;
    console.log(`${passed ? "PASS" : "FAIL"} ${sc.id} ${sc.name}${failed ? " :: " + failed : ""} (${steps.length} steps)`);
    await context.close();
  }
} finally {
  await browser.close();
  report.finishedAt = new Date().toISOString();
  mkdirSync(outRoot, { recursive: true });
  writeFileSync(join(outRoot, "report.json"), JSON.stringify(report, null, 2), "utf8");
}
console.log(`scenarios ${report.summary.passed}/${report.summary.total} passed`);
process.exit(report.summary.failed ? 1 : 0);
