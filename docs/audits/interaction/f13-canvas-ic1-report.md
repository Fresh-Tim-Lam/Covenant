# F13：IC-1 无限画布真实浏览器验收 + 快照（canvas-ic1）

> **日期**：2026-12-09　**执行者**：interaction-owner　**只读验收**（未改 `packages/*`；未跑 `pnpm build:html`，根 `dist/covenant.html` mtime 保持 12-08 23:51:51）。
> **被测页面**：`dist/covenant-web.html`（IC-1 重建于 13:28:02，27 图，app bundle 内联，dist sha256 `b74738b9…`，commit `6330465`；浏览器 Edge 158.0.4370.61 headless 1280×720，真实 CDP 输入）。
> **产物**：剧本 `scripts/interaction/feature13-canvas.json`、运行报告 `docs/audits/interaction/feature13-canvas/report.json`、快照 `docs/audits/snapshots/canvas-ic1/`、新增输入原语 `scripts/interaction/run-actions.mjs`。

## 1. 结果

| 项 | 结果 |
|---|---|
| L5.5 剧本 F13（真实 Edge，逐步截图） | **82/82 通过**（`failed 0`，页面 consoleErrors 0） |
| 快照回放 | `--snapshot canvas-ic1` 沉淀 82 步 → `--replay canvas-ic1` = **identical**（退出码 **0**，差异 0；截图哈希变化 9 仅记录） |
| 快照规模 | `docs/audits/snapshots/canvas-ic1/` 86 文件 ≈ 8.4 MB（82 张逐步截图） |

复跑：
```bash
node scripts/interaction/run.mjs scripts/interaction/feature13-canvas.json                  # L5.5
node scripts/interaction/run.mjs scripts/interaction/feature13-canvas.json --snapshot canvas-ic1
node scripts/interaction/run.mjs scripts/interaction/feature13-canvas.json --replay canvas-ic1
```

## 2. 覆盖矩阵（任务 ①–⑪，每步带断言）

| # | 覆盖点 | 实测断言 |
|---|---|---|
| ① | 打开页面 / 自由画布 / 比例控件 | 27 图且 `view.canvasMode==="free"` 全部成立；`#cvn-canvas-bar` 的 100%/适合/滑杆/比例控件齐全；侧栏 27 按钮；无外部 script/link |
| ② | 滚轮指针中心缩放 | 真实 `mouse.wheel`：比例 100%→110%；缩放前后节点屏幕中心漂移 **<1.5px**（指针锚点稳定） |
| ③ | Ctrl+0 复位 | 真实键盘：比例回到 100%、`svg.style.transform` 为 `scale(1)` |
| ④ | Ctrl+1 适合内容 | 比例 = fit 期望值（按 contentBounds/视口复算 ±1%）；大图 coverage 见缺陷 D3 |
| ⑤ | 空格+拖拽平移 | `keyDown Space` + 真实鼠标拖拽：`tx/ty` 精确 +120/+60、scale 不变 |
| ⑥ | 单击元素独立选中框 | `#cvn-selection` 可见、宽高 >10px、节点加 `.cvn-node-selected`（与悬浮窗解耦；点击仍开信息窗） |
| ⑦ | 拖拽元素 → pins 更新 | 真实拖拽 `+100px`：pending=1；元素位移且选中框跟随（大图跟手比例见缺陷 D2） |
| ⑧ | DELETE → pending 增加 | 选中无引用元素 e.pg → `Delete`：pending 1、节点 `visibility:hidden`、选中框清空；导出含 `remove /elements/e.pg` |
| ⑨ | 导出 replace pins op | 导出 JSON：`doc=payments/deployment`、`op=replace`、`path=/views/v.main/layout/pins/e.web`、`value=[486.4,376]`（与 CLI patch 格式一致） |
| ⑩ | 浮层（窗口/角标/引导线）缩放平移不错位 | quickstart/mini 批注角标 `e.gateway×1` 可见；悬浮窗打开后滚轮 100%→110%、空格拖拽 +80/+40：引导线锚点与元素中心屏幕坐标误差 **<3px**、窗口保留 |
| ⑪ | 切图后视口/比例复位、无残留 | 从 quickstart（已缩放+平移）切到**未访问** payments/components：比例 100%、transform `translate(0,0) scale(1)`、选中框隐藏、窗口/引导线/pending/选中态全 0；回访已访问图会恢复上次视口（见 3.4） |
| 附加 | 新输入原语 | `wheelAt`/`keyDown`/`keyUp`/`mouseDrag`（`run-actions.mjs`，Playwright/CDP 真实输入）；`run.mjs` 仅新增 4 个 case（288 行 ≤300），`contract.md` 已登记 |

## 3. 缺陷清单（真实缺陷，未改 `packages/web`，报 Lead）

**根因（D1–D3 同一来源）**：`app.css` 对 `section.doc svg{max-width:100%}` 使**大图被 CSS 缩小**（`cssScale = svgRect.width / viewBox.width < 1`），而 `canvas.ts` 的世界↔屏幕变换只做 `translate+scale`、未乘 `cssScale`。窄图（viewBox 宽 ≤ 容器，`cssScale=1`）行为正确，因此此前小图用例全绿掩盖了大图问题。

| ID | 级别 | 现象与证据（F13 快照内诊断值） |
|---|---|---|
| D1 | **P1** | **大图选中框错位/尺寸错误**：`covenant/self-architecture`（viewBox 宽 1914 / CSS 宽 1006，cssScale **0.5256**）点击节点后 nodeRect `(277,232,100,39)` 而选中框 `(287,401,196,80)` —— 位置偏移 >169px、尺寸约为 2 倍；小图 deployment（cssScale=1）选中框 `(665,496,199,81)` vs 节点 `(668,499,193,75)` 正常 |
| D2 | **P1** | **大图拖拽跟手比例错误**：拖拽 100 屏幕 px 后节点 `style.transform=translate(100px,0)`（SVG 用户单位），实际视觉位移仅 ~52.6px（=cssScale）；同时导出的 pins 按 +100 世界坐标记录 → **看到的位置与写回数据不一致**，重建后会跳位。小图实测 followRatio=1.0 正常 |
| D3 | **P2** | **大图"适合/100%"名不副实**：大图 Ctrl+1 后比例显示 51%，但内容仅占视口宽度 **50.1%**（应为接近 100%）；同理"100%"实际视觉≈53%（比例控件语义与实际渲染不一致） |

**修复建议（仅建议，不在本任务改代码）**：①让 svg 的 CSS 布局尺寸=viewBox 世界尺寸（取消 `max-width:100%` 对画布的影响，静态阅读态可另保留 fit）；或②把 `cssScale` 纳入统一视口矩阵（`screen = base + world*scale*cssScale + translate`），选中框、拖拽增量、fit/复位、引导线全部走同一 `worldToScreen/screenToWorld`；③补"大图"L5.5 断言：选中框≈节点屏幕矩形 ±2px、拖拽 100px→视觉位移≈100px、fit 后 content 覆盖率≈1。修好后用本 F13 剧本重跑并 `--accept` 更新 `canvas-ic1`。

### 3.4 行为说明（非缺陷，需产品确认）

- **回访视口记忆**：切走再回到已访问文档会恢复上次视口（实测回到 deployment 显示 102% 而非 100%）；切到**新文档**才复位 100%。若"切图复位"要求每次 100%，需产品裁决（当前实现为逐文档记忆，与设计稿"视口记忆"一致）。

## 4. 未发现缺陷的项（本次已验证通过）

指针中心缩放锚点稳定、Ctrl+0/适合比例公式、空格平移位移、窗口/引导线在缩放+平移后对齐、切图无残留、DELETE→pending→导出 remove、拖拽→导出 replace pins、单文件无外部请求。**小图（cssScale=1）的画布交互整体可用**；缺陷集中在大图（27 图中 viewBox 宽超出容器的图）。

## 5. 边界

- 只写 `scripts/interaction` + `docs/audits/interaction` + `docs/audits/snapshots`；**未改 `packages/*`**、未跑 `build:html`、未 commit/push。
- L6 用户人验未做（Agent 不替代）；建议用户点检大图（如「Covenant 运行架构」）的选中框/拖拽手感以确认 D1/D2。
