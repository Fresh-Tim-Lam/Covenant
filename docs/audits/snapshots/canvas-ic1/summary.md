# 交互快照：canvas-ic1

> 由 scripts/interaction/snapshot.mjs 生成；除人工 `--accept` 外不可变。

- 场景：`feature13-canvas`（scripts/interaction/feature13-canvas.json）
- 创建时间：2026-12-09T05:46:10.934Z
- commit：a7b2ea2
- dist sha256：2c306d2326cd9a2b77bfae9216025301928b3f806b58060f14290ab511df1725
- 通过率：**82/82**（failed 0）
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
| 7 | evalStore | ① 大图基线：svg viewBox 宽 vs CSS 宽（cssScale<1 即受 max-width 缩放） | pass | {"active":"covenant/self-architecture#v.main","viewBoxW":1914,"svgCssW":982,"cssScale":0.5131} |
| 9 | click | 诊断：在大图（首图）上单击第一个元素 | pass |  |
| 9 | evalStore | 诊断：大图选中框对齐（cssScale<1 时错位证据） | pass | {"nodeRect":[288,436,97,38],"selRect":[285,433,103,44],"cssScale":0.5131} |
| 11 | mouseDrag | 诊断：大图上拖拽元素 +100px | pass |  |
| 11 | evalStore | 诊断：大图拖拽后元素 transform/pending（跟手比例证据） | pass | {"pending":"pending 1","nodeTransform":"translate(194.908px, 0px)","cssScale":0.5131,"dragPx":100} |
| 13 | press | 清理诊断产生的悬浮窗 | pass |  |
| 14 | press | 诊断：大图上 Ctrl+1 适合 | pass |  |
| 14 | evalStore | 诊断：大图适合后内容占视口宽度比例（应接近 1） | pass | {"pct":"51%","rootW":1030,"renderedContentW":982,"coverage":0.953} |
| 16 | click | 切到 payments/deployment（已知节点 id，便于画布专项） | pass |  |
| 17 | assertEval | 切图后视口初始化（自动适合内容，比例合法） | pass | true |
| 17 | evalStore | ② 缩放前基线（css 缩放/锚点） | pass | {"pct":"100%","cssScale":1,"anchorCenter":[645,360]} |
| 19 | wheelAt | ② 真实滚轮缩放（指针停在 e.api 中心） | pass |  |
| 20 | assertText | ② 比例 100%→110% | pass | "110%" |
| 21 | assertEval | ② 指针锚点稳定（节点中心漂移 <1.5px） | pass | true |
| 22 | press | ③ Ctrl+0 复位到 100% | pass |  |
| 23 | assertText | ③ 复位后比例 = 100% | pass | "100%" |
| 24 | assertEval | ③ 复位后 scale=1 | pass | true |
| 25 | press | ④ Ctrl+1 适合内容 | pass |  |
| 26 | assertEval | ④ 适合后比例合法且内容基本填满视口 | pass | true |
| 26 | evalStore | ④ 缺陷诊断：适合后内容占视口宽度比例（应接近 1） | pass | {"pct":"100%","rootW":1030,"renderedContentW":966,"coverage":0.938,"transform":"translate(20px, 79px) scale(1)"} |
| 27 | evalStore | ⑤ 平移前 transform 基线 | pass | {"before":"translate(20px, 79px) scale(1)","pct":"100%"} |
| 29 | keyDown | ⑤ 按住空格 | pass |  |
| 30 | mouseDrag | ⑤ 空格+左键拖拽平移画布 | pass |  |
| 31 | keyUp | ⑤ 松开空格 | pass |  |
| 32 | assertEval | ⑤ 平移位移 tx/ty = +120/+60 且 scale 不变 | pass | true |
| 33 | press | ⑤ 平移后重新适合，保证节点在视口内 | pass |  |
| 34 | assertEval | 等待指针封印冷却（260ms） | pass | true |
| 35 | click | ⑥ 单击元素（自由画布独立选中） | pass |  |
| 36 | assertEval | ⑥ 独立选中框可见 + 节点选中态 | pass | true |
| 36 | evalStore | ⑥ 选中框对齐诊断（css 缩放缺陷证据） | pass | {"nodeRect":[670,497,190,74],"selRect":[667,494,196,80],"cssScale":"1"} |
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
| 49 | assertEval | ⑩ 前窗口已清空 | pass | true |
| 50 | click | ⑩ 切到含批注角标的图（quickstart/mini） | pass |  |
| 51 | assertEval | ⑩ 批注角标可见（e.gateway ×1） | pass | true |
| 52 | click | ⑩ 打开元素悬浮窗 | pass |  |
| 53 | waitFor | ⑩ 悬浮窗出现 | pass |  |
| 54 | assertEval | ⑩ 悬浮窗引导线存在 | pass | true |
| 55 | assertEval | ⑩ 引导线锚点与元素中心对齐（不错位） | pass | true |
| 56 | wheelAt | ⑩ 窗口打开时滚轮缩放 | pass |  |
| 57 | assertText | ⑩ 比例 100%→110% | pass | "110%" |
| 58 | assertEval | ⑩ 缩放后引导线仍对齐且窗口保留 | pass | true |
| 59 | keyDown | ⑩ 按住空格 | pass |  |
| 60 | mouseDrag | ⑩ 空格+拖拽平移画布 | pass |  |
| 61 | keyUp | ⑩ 松开空格 | pass |  |
| 62 | assertEval | ⑩ 平移后引导线仍对齐（浮层不错位） | pass | true |
| 63 | screenshot | ⑩ 缩放+平移后浮层截图 | pass |  |
| 64 | click | 关闭悬浮窗 | pass |  |
| 65 | click | ⑪ 切到从未访问的图验证视口/比例复位（quickstart 已缩放+平移） | pass |  |
| 66 | assertEval | ⑪ 切图后比例重置为该图适合值（<=100%） | pass | true |
| 67 | assertEval | ⑪ 切图后：视口已初始化/选中清空/窗口引导线 pending 无残留 | pass | true |
| 68 | click | 回到此前访问过的 deployment（验证视口记忆，非缺陷） | pass |  |
| 68 | evalStore | ⑪ 行为记录：回访文档恢复上次视口（视口记忆） | pass | {"pct":"100%","transform":"translate(20px, 79px) scale(1)"} |
| 70 | press | ⑪ 回访后按 Ctrl+0 复位，继续删除用例 | pass |  |
| 71 | assertText | ⑪ Ctrl+0 后 100%（删除用例前置） | pass | "100%" |
| 72 | click | ⑧ 选中无引用元素 e.pg | pass |  |
| 73 | assertEval | ⑥ 切图后选中框仍可用 | pass | true |
| 74 | press | ⑧ DELETE 删除选中元素 | pass |  |
| 75 | assertText | ⑧ DELETE 后 pending 增加 | pass | "pending 1" |
| 76 | assertEval | ⑧ 被删元素隐藏 + 选中框清空 | pass | true |
| 77 | click | ⑧ 导出删除 pending 验证 | pass |  |
| 78 | waitFor | 导出弹窗出现 | pass |  |
| 79 | assertEval | ⑧ 导出含 remove /elements/e.pg（patch 格式） | pass | true |
| 80 | click | 关闭导出弹窗 | pass |  |
| 80 | evalStore | 终态诊断 | pass | {"activeDoc":"payments/deployment#v.main","pct":"100%","pending":"pending 1","windows":0,"guides":0,"selectionHidden":true} |
| 82 | screenshot | 最终截图 | pass |  |

## 已知差异

- 无（快照创建时剧本全绿）

## 截图

- `screenshots/01-goto.png`（ceccccd57a44）
- `screenshots/02-waitFor.png`（ceccccd57a44）
- `screenshots/03-assertEval.png`（ceccccd57a44）
- `screenshots/04-assertEval.png`（ceccccd57a44）
- `screenshots/05-assertCount.png`（ceccccd57a44）
- `screenshots/06-assertEval.png`（ceccccd57a44）
- `screenshots/07-initial.png`（ceccccd57a44）
- `screenshots/07-08-eval.png`（ceccccd57a44）
- `screenshots/09-click.png`（eaec86a857ee）
- `screenshots/09-10-eval.png`（eaec86a857ee）
- `screenshots/11-mouseDrag.png`（71a43d37a748）
- `screenshots/11-12-eval.png`（71a43d37a748）
- `screenshots/13-press.png`（3e7f0ed2661e）
- `screenshots/14-press.png`（3e7f0ed2661e）
- `screenshots/14-15-eval.png`（3e7f0ed2661e）
- `screenshots/16-click.png`（36046976c9b1）
- `screenshots/17-assertEval.png`（36046976c9b1）
- `screenshots/17-18-eval.png`（36046976c9b1）
- `screenshots/19-wheelAt.png`（4eec021efa56）
- `screenshots/20-assertText.png`（4eec021efa56）
- `screenshots/21-assertEval.png`（4eec021efa56）
- `screenshots/22-press.png`（d0292b535e4c）
- `screenshots/23-assertText.png`（d0292b535e4c）
- `screenshots/24-assertEval.png`（d0292b535e4c）
- `screenshots/25-press.png`（67186b22c02f）
- `screenshots/26-assertEval.png`（67186b22c02f）
- `screenshots/26-27-eval.png`（67186b22c02f）
- `screenshots/27-28-eval.png`（67186b22c02f）
- `screenshots/29-keyDown.png`（1ef8b7eb5858）
- `screenshots/30-mouseDrag.png`（d9f2e6b5a149）
- `screenshots/31-keyUp.png`（d9f2e6b5a149）
- `screenshots/32-assertEval.png`（32e3867253d9）
- `screenshots/33-press.png`（af62ca43a6b6）
- `screenshots/34-assertEval.png`（af62ca43a6b6）
- `screenshots/35-click.png`（995c8186753a）
- `screenshots/36-assertEval.png`（995c8186753a）
- `screenshots/36-37-eval.png`（995c8186753a）
- `screenshots/38-mouseDrag.png`（48696bf7740c）
- `screenshots/39-assertText.png`（48696bf7740c）
- `screenshots/40-assertEval.png`（48696bf7740c）
- `screenshots/40-41-eval.png`（48696bf7740c）
- `screenshots/42-click.png`（087c2a5ded06）
- `screenshots/43-waitFor.png`（087c2a5ded06）
- `screenshots/44-assertEval.png`（087c2a5ded06）
- `screenshots/44-45-eval.png`（087c2a5ded06）
- `screenshots/46-export-pins.png`（087c2a5ded06）
- `screenshots/47-click.png`（17d40c62de30）
- `screenshots/48-press.png`（17d40c62de30）
- `screenshots/49-assertEval.png`（17d40c62de30）
- `screenshots/50-click.png`（2046b24d910c）
- `screenshots/51-assertEval.png`（2046b24d910c）
- `screenshots/52-click.png`（5256873ab43c）
- `screenshots/53-waitFor.png`（5256873ab43c）
- `screenshots/54-assertEval.png`（5256873ab43c）
- `screenshots/55-assertEval.png`（5256873ab43c）
- `screenshots/56-wheelAt.png`（29c987b9ea61）
- `screenshots/57-assertText.png`（29c987b9ea61）
- `screenshots/58-assertEval.png`（29c987b9ea61）
- `screenshots/59-keyDown.png`（29c987b9ea61）
- `screenshots/60-mouseDrag.png`（281dc62e00e7）
- `screenshots/61-keyUp.png`（281dc62e00e7）
- `screenshots/62-assertEval.png`（281dc62e00e7）
- `screenshots/63-overlay-zoom-pan.png`（281dc62e00e7）
- `screenshots/64-click.png`（9770e71beffb）
- `screenshots/65-click.png`（48475ae1f5de）
- `screenshots/66-assertEval.png`（48475ae1f5de）
- `screenshots/67-assertEval.png`（48475ae1f5de）
- `screenshots/68-click.png`（e06b556b46ff）
- `screenshots/68-69-eval.png`（e06b556b46ff）
- `screenshots/70-press.png`（e06b556b46ff）
- `screenshots/71-assertText.png`（e06b556b46ff）
- `screenshots/72-click.png`（b48ff2501abc）
- `screenshots/73-assertEval.png`（b48ff2501abc）
- `screenshots/74-press.png`（eae9c5d430ae）
- `screenshots/75-assertText.png`（eae9c5d430ae）
- `screenshots/76-assertEval.png`（eae9c5d430ae）
- `screenshots/77-click.png`（797ab2656de6）
- `screenshots/78-waitFor.png`（797ab2656de6）
- `screenshots/79-assertEval.png`（797ab2656de6）
- `screenshots/80-click.png`（c0b0154726c0）
- `screenshots/80-81-eval.png`（c0b0154726c0）
- `screenshots/82-final-deployment.png`（c0b0154726c0）
