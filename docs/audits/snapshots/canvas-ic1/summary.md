# 交互快照：canvas-ic1

> 由 scripts/interaction/snapshot.mjs 生成；除人工 `--accept` 外不可变。

- 场景：`feature13-canvas`（scripts/interaction/feature13-canvas.json）
- 创建时间：2026-12-09T08:04:11.050Z
- commit：7c2b8fd
- dist sha256：7f886b3a0e37d1474c7d8a753dda7ba641a1a5de0106156b0177dd820c4b69e2
- 通过率：**99/99**（failed 0）
- 浏览器：158.0.4370.61

## 步骤结果

| # | action | desc | 结果 | 断言值/错误 |
|---|---|---|---|---|
| 1 | goto | ① 打开新前端页面（IC-1 自由画布） | pass |  |
| 2 | waitFor | ① 画布工具条可见 | pass |  |
| 3 | assertEval | ① 初始比例合法（大图自动适合内容 <=100%） | pass | true |
| 4 | assertEval | ① 27 图全部自由画布模式 + 比例/复位/适合控件齐全 | pass | true |
| 5 | assertCount | ① 侧栏 27 图 | pass | 27 |
| 6 | assertEval | ① 仍无外部请求（单文件） | pass | true |
| 7 | screenshot | ① 首屏截图 | pass |  |
| 7 | evalStore | ① 大图基线：svg viewBox 宽 vs CSS 宽（cssScale<1 即受 max-width 缩放） | pass | {"active":"covenant/self-architecture#v.main","viewBoxW":1914,"svgCssW":984,"cssScale":0.5141} |
| 9 | click | 诊断：在大图（首图）上单击第一个元素 | pass |  |
| 9 | evalStore | 诊断：大图选中框对齐（cssScale<1 时错位证据） | pass | {"nodeRect":[286,334,98,38],"selRect":[283,331,104,44],"cssScale":0.5141} |
| 11 | mouseDrag | 诊断：大图上拖拽元素 +100px | pass |  |
| 11 | evalStore | 诊断：大图拖拽后元素 transform/pending（跟手比例证据） | pass | {"pending":"pending 1","nodeTransform":"translate(194.512px, 0px)","cssScale":0.5141,"dragPx":100} |
| 13 | press | 清理诊断产生的悬浮窗 | pass |  |
| 14 | press | 诊断：大图上 Ctrl+1 适合 | pass |  |
| 14 | evalStore | 诊断：大图适合后内容占视口宽度比例（应接近 1） | pass | {"pct":"51%","rootW":1032,"renderedContentW":984,"coverage":0.953} |
| 16 | click | 切到 payments/deployment（已知节点 id，便于画布专项） | pass |  |
| 17 | assertEval | 切图后视口初始化（自动适合内容，比例合法） | pass | true |
| 17 | evalStore | ② 缩放前基线（css 缩放/锚点） | pass | {"pct":"100%","cssScale":1,"anchorCenter":[644,382]} |
| 19 | wheelAt | ② 真实滚轮缩放（指针停在 e.api 中心） | pass |  |
| 20 | assertText | ② 比例 100%→110% | pass | "110%" |
| 21 | assertEval | ② 指针锚点稳定（节点中心漂移 <1.5px） | pass | true |
| 22 | press | ③ Ctrl+0 复位到 100% | pass |  |
| 23 | assertText | ③ 复位后比例 = 100% | pass | "100%" |
| 24 | assertEval | ③ 复位后 scale=1 | pass | true |
| 25 | press | ④ Ctrl+1 适合内容 | pass |  |
| 26 | assertEval | ④ 适合后比例合法且内容基本填满视口 | pass | true |
| 26 | evalStore | ④ 缺陷诊断：适合后内容占视口宽度比例（应接近 1） | pass | {"pct":"100%","rootW":1032,"renderedContentW":966,"coverage":0.936,"transform":"translate(9px, 75px) scale(1)"} |
| 27 | evalStore | ⑤ 平移前 transform 基线 | pass | {"before":"translate(9px, 75px) scale(1)","pct":"100%"} |
| 29 | keyDown | ⑤ 按住空格 | pass |  |
| 30 | mouseDrag | ⑤ 空格+左键拖拽平移画布 | pass |  |
| 31 | keyUp | ⑤ 松开空格 | pass |  |
| 32 | assertEval | ⑤ 平移位移 tx/ty = +120/+60 且 scale 不变 | pass | true |
| 33 | press | ⑤ 平移后重新适合，保证节点在视口内 | pass |  |
| 34 | assertEval | 等待指针封印冷却（260ms） | pass | true |
| 35 | click | ⑥ 单击元素（自由画布独立选中） | pass |  |
| 36 | assertEval | ⑥ 独立选中框可见 + 节点选中态 | pass | true |
| 36 | evalStore | ⑥ 选中框对齐诊断（css 缩放缺陷证据） | pass | {"nodeRect":[669,519,190,74],"selRect":[666,516,196,80],"cssScale":"1"} |
| 38 | mouseDrag | ⑦ 真实拖拽元素 +100px（屏幕像素） | pass |  |
| 39 | assertText | ⑦ 拖拽生成 pending（pins 变更） | pass | "pending 1" |
| 40 | assertEval | ⑦ 元素位移 + 选中框跟随 | pass | true |
| 40 | evalStore | ⑦ 缺陷诊断：拖拽跟手比例（应为 1.0） | pass | {"cursorDx":100,"actualShift":100,"followRatio":1,"expectedRatio":1,"cssScale":1} |
| 42 | click | ⑨ 打开导出补丁 JSON | pass |  |
| 43 | waitFor | ⑨ 导出 textarea 出现 | pass |  |
| 44 | assertEval | ⑨ 导出含 replace /views/v.main/layout/pins/e.web（CLI patch 格式） | pass | true |
| 44 | evalStore | ⑨ 导出 pins op 值诊断 | pass | {"op":"replace","path":"/views/v.main/layout/pins/e.web","value":[488,376],"pending":"pending 1"} |
| 46 | screenshot | ⑨ 导出补丁截图 | pass |  |
| 47 | click | 关闭导出弹窗 | pass |  |
| 48 | press | 清理拖拽产生的悬浮窗 | pass |  |
| 49 | goto | ⑩ 重载页面（重置工具栏/窗口 DOM，避免上个文档残留干扰浮层用例） | pass |  |
| 50 | waitFor | ⑩ 工作条可见 | pass |  |
| 51 | click | ⑩ 切到含批注角标的图（quickstart/mini） | pass |  |
| 52 | assertEval | ⑩ 批注角标可见（e.gateway ×1） | pass | true |
| 53 | mouseClickAtPathMid | ⑩ 先验证悬浮窗（关系/段窗）：点边路径中点 | pass |  |
| 54 | waitFor | ⑩ 段窗（悬浮窗）可见 | pass |  |
| 55 | assertText | ⑩ 段窗标题“关系段 · kind · 段 k/n” | pass | "关系段 · calls · 段 2/4" |
| 56 | wheelAt | ⑩ 窗口打开时滚轮缩放 | pass |  |
| 57 | assertText | ⑩ 比例 100%→110% | pass | "110%" |
| 58 | assertEval | ⑩ 缩放后段窗保留 + 引导线有限坐标（悬浮窗不错位链路） | pass | true |
| 59 | screenshot | ⑩ 悬浮窗缩放截图 | pass |  |
| 60 | click | ⑩ 关闭段窗 | pass |  |
| 61 | press | ⑩ Ctrl+0 复位到 100% | pass |  |
| 62 | assertText | ⑩ 复位后 100% | pass | "100%" |
| 63 | click | ⑩ 点元素 → 悬浮工具栏钉住（新浮层） | pass |  |
| 64 | assertEval | ⑩ 工具栏可见（6 按钮）+ 元素悬浮窗停用 + 角标仍在 | pass | true |
| 64 | evalStore | ⑩ 工具栏几何 + 隐藏元素窗遗留引导线诊断（缺陷 D4 证据） | pass | {"toolbarRect":[709,305,110,32],"hiddenWins":[],"guides":0,"pinnedMore":"true"} |
| 66 | assertEval | ⑩ 工具栏位于元素上方（bottom≈元素上边-8px，水平居中 ±容差） | pass | true |
| 67 | wheelAt | ⑩ 工具栏钉住时滚轮缩放 | pass |  |
| 68 | assertText | ⑩ 比例 100%→110% | pass | "110%" |
| 69 | assertEval | ⑩ 缩放后工具栏仍锚在元素上方（跟随 IC-1 视口） | pass | true |
| 70 | keyDown | ⑩ 按住空格 | pass |  |
| 71 | mouseDrag | ⑩ 空格+拖拽平移画布 | pass |  |
| 72 | keyUp | ⑩ 松开空格 | pass |  |
| 73 | assertEval | ⑩ 等 rAF 让工具栏跟随平移后的视口 | pass | true |
| 73 | evalStore | ⑩ 平移后工具栏位置诊断 | pass | {"toolbarRect":[0,0,0,0],"nodeTopCenter":[844,381],"gap":-373.3,"cx":-844,"hidden":true,"transform":"translate(106.7px, 216.5px) scale(1.1)","pct":"110%"} |
| 75 | assertEval | ⑩ 平移手势末的空白点击关闭钉住工具栏（点别处消失） | pass | true |
| 76 | click | ⑩ 平移后重新点元素钉住工具栏 | pass |  |
| 77 | assertEval | ⑩ 平移后工具栏重新出现并仍锚在元素上方（浮层不错位） | pass | true |
| 78 | screenshot | ⑩ 工具栏缩放+平移截图 | pass |  |
| 79 | press | ⑩ Esc 关闭工具栏 | pass |  |
| 80 | assertEval | ⑩ Esc 后工具栏状态机消失 | pass | true |
| 80 | evalStore | ⑩ 缺陷诊断：hidden 后 CSS display 仍为 flex（真实缺陷 D1） | pass | {"hiddenAttr":true,"computedDisplay":"none","stillHitTestable":false,"rect":[0,0,0,0]} |
| 82 | click | ⑪ 切到从未访问的图验证视口/比例复位（quickstart 已缩放+平移） | pass |  |
| 83 | assertEval | ⑪ 切图后比例重置为该图适合值（<=100%） | pass | true |
| 84 | assertEval | ⑪ 切图后：视口已初始化/选中清空/窗口引导线 pending 无残留 | pass | true |
| 85 | click | 回到此前访问过的 deployment（验证视口记忆，非缺陷） | pass |  |
| 85 | evalStore | ⑪ 行为记录：回访文档恢复上次视口（视口记忆） | pass | {"pct":"100%","transform":"translate(9px, 75px) scale(1)"} |
| 87 | press | ⑪ 回访后按 Ctrl+0 复位，继续删除用例 | pass |  |
| 88 | assertText | ⑪ Ctrl+0 后 100%（删除用例前置） | pass | "100%" |
| 89 | click | ⑧ 选中无引用元素 e.pg | pass |  |
| 90 | assertEval | ⑥ 切图后选中框仍可用 | pass | true |
| 91 | press | ⑧ DELETE 删除选中元素 | pass |  |
| 92 | assertText | ⑧ DELETE 后 pending 增加 | pass | "pending 1" |
| 93 | assertEval | ⑧ 被删元素隐藏 + 选中框清空 | pass | true |
| 94 | click | ⑧ 导出删除 pending 验证 | pass |  |
| 95 | waitFor | 导出弹窗出现 | pass |  |
| 96 | assertEval | ⑧ 导出含 remove /elements/e.pg（patch 格式） | pass | true |
| 97 | click | 关闭导出弹窗 | pass |  |
| 97 | evalStore | 终态诊断 | pass | {"activeDoc":"payments/deployment#v.main","pct":"100%","pending":"pending 1","windows":0,"guides":0,"selectionHidden":true} |
| 99 | screenshot | 最终截图 | pass |  |

## 已知差异

- 无（快照创建时剧本全绿）

## 截图

- `screenshots/01-goto.png`（7d8841f05450）
- `screenshots/02-waitFor.png`（7d8841f05450）
- `screenshots/03-assertEval.png`（7d8841f05450）
- `screenshots/04-assertEval.png`（7d8841f05450）
- `screenshots/05-assertCount.png`（7d8841f05450）
- `screenshots/06-assertEval.png`（7d8841f05450）
- `screenshots/07-initial.png`（7d8841f05450）
- `screenshots/07-08-eval.png`（7d8841f05450）
- `screenshots/09-click.png`（0736a24404b4）
- `screenshots/09-10-eval.png`（43beb7c288a0）
- `screenshots/11-mouseDrag.png`（cf6498f99885）
- `screenshots/11-12-eval.png`（cf6498f99885）
- `screenshots/13-press.png`（78251bc3ec24）
- `screenshots/14-press.png`（78251bc3ec24）
- `screenshots/14-15-eval.png`（78251bc3ec24）
- `screenshots/16-click.png`（b523f49cb821）
- `screenshots/17-assertEval.png`（b523f49cb821）
- `screenshots/17-18-eval.png`（b523f49cb821）
- `screenshots/19-wheelAt.png`（af38c1b34e9f）
- `screenshots/20-assertText.png`（af38c1b34e9f）
- `screenshots/21-assertEval.png`（bf11936d6b89）
- `screenshots/22-press.png`（08120f980fd4）
- `screenshots/23-assertText.png`（5e4283d49dba）
- `screenshots/24-assertEval.png`（ee61a26590d9）
- `screenshots/25-press.png`（ee61a26590d9）
- `screenshots/26-assertEval.png`（ee61a26590d9）
- `screenshots/26-27-eval.png`（ee61a26590d9）
- `screenshots/27-28-eval.png`（ee61a26590d9）
- `screenshots/29-keyDown.png`（09d3271bb84e）
- `screenshots/30-mouseDrag.png`（67c3587e188a）
- `screenshots/31-keyUp.png`（67c3587e188a）
- `screenshots/32-assertEval.png`（67c3587e188a）
- `screenshots/33-press.png`（b523f49cb821）
- `screenshots/34-assertEval.png`（b523f49cb821）
- `screenshots/35-click.png`（f30624c9f051）
- `screenshots/36-assertEval.png`（1c365c393078）
- `screenshots/36-37-eval.png`（f5910120d64d）
- `screenshots/38-mouseDrag.png`（1444a28fbd81）
- `screenshots/39-assertText.png`（1444a28fbd81）
- `screenshots/40-assertEval.png`（1444a28fbd81）
- `screenshots/40-41-eval.png`（1444a28fbd81）
- `screenshots/42-click.png`（d5c39a1a8846）
- `screenshots/43-waitFor.png`（d5c39a1a8846）
- `screenshots/44-assertEval.png`（d5c39a1a8846）
- `screenshots/44-45-eval.png`（d5c39a1a8846）
- `screenshots/46-export-pins.png`（d5c39a1a8846）
- `screenshots/47-click.png`（1444a28fbd81）
- `screenshots/48-press.png`（228a2931c15d）
- `screenshots/49-goto.png`（7d8841f05450）
- `screenshots/50-waitFor.png`（7d8841f05450）
- `screenshots/51-click.png`（56d0272e56d9）
- `screenshots/52-assertEval.png`（56d0272e56d9）
- `screenshots/53-mouseClickAtPathMid.png`（62e169878633）
- `screenshots/54-waitFor.png`（62e169878633）
- `screenshots/55-assertText.png`（62e169878633）
- `screenshots/56-wheelAt.png`（f5048041ac8e）
- `screenshots/57-assertText.png`（f5048041ac8e）
- `screenshots/58-assertEval.png`（300d1b3f7a33）
- `screenshots/59-overlay-window-zoom.png`（8ca93b800539）
- `screenshots/60-click.png`（82c3e4e96648）
- `screenshots/61-press.png`（cece33b0f5bf）
- `screenshots/62-assertText.png`（cece33b0f5bf）
- `screenshots/63-click.png`（a7fcbbc91c27）
- `screenshots/64-assertEval.png`（a7fcbbc91c27）
- `screenshots/64-65-eval.png`（a7fcbbc91c27）
- `screenshots/66-assertEval.png`（a7fcbbc91c27）
- `screenshots/67-wheelAt.png`（e955c69d18d0）
- `screenshots/68-assertText.png`（e955c69d18d0）
- `screenshots/69-assertEval.png`（e955c69d18d0）
- `screenshots/70-keyDown.png`（66b4165beab7）
- `screenshots/71-mouseDrag.png`（39cfa398296c）
- `screenshots/72-keyUp.png`（39cfa398296c）
- `screenshots/73-assertEval.png`（39cfa398296c）
- `screenshots/73-74-eval.png`（39cfa398296c）
- `screenshots/75-assertEval.png`（39cfa398296c）
- `screenshots/76-click.png`（94609ff2cb43）
- `screenshots/77-assertEval.png`（84988829add8）
- `screenshots/78-overlay-toolbar-zoom-pan.png`（59f273b14dc7）
- `screenshots/79-press.png`（42ba9f7de81d）
- `screenshots/80-assertEval.png`（42ba9f7de81d）
- `screenshots/80-81-eval.png`（42ba9f7de81d）
- `screenshots/82-click.png`（9cbb471d3128）
- `screenshots/83-assertEval.png`（9cbb471d3128）
- `screenshots/84-assertEval.png`（9cbb471d3128）
- `screenshots/85-click.png`（b523f49cb821）
- `screenshots/85-86-eval.png`（b523f49cb821）
- `screenshots/87-press.png`（b523f49cb821）
- `screenshots/88-assertText.png`（b523f49cb821）
- `screenshots/89-click.png`（d6e11ee633b7）
- `screenshots/90-assertEval.png`（648efea01342）
- `screenshots/91-press.png`（f2ced9f876ac）
- `screenshots/92-assertText.png`（6a8f74b2a485）
- `screenshots/93-assertEval.png`（6a8f74b2a485）
- `screenshots/94-click.png`（92b9af980f18）
- `screenshots/95-waitFor.png`（92b9af980f18）
- `screenshots/96-assertEval.png`（92b9af980f18）
- `screenshots/97-click.png`（6dc2421736c9）
- `screenshots/97-98-eval.png`（6dc2421736c9）
- `screenshots/99-final-deployment.png`（6dc2421736c9）
