# 交互快照：canvas-ic1

> 由 scripts/interaction/snapshot.mjs 生成；除人工 `--accept` 外不可变。

- 场景：`feature13-canvas`（scripts/interaction/feature13-canvas.json）
- 创建时间：2026-12-09T05:35:26.273Z
- commit：6330465
- dist sha256：b74738b9be3c1bb3fd7fabc7f7eb3de2ec2dc17ce2c55800f94bf87c2eed9adf
- 通过率：**82/82**（failed 0）
- 浏览器：158.0.4370.61

## 步骤结果

| # | action | desc | 结果 | 断言值/错误 |
|---|---|---|---|---|
| 1 | goto | ① 打开新前端页面（IC-1 自由画布） | pass |  |
| 2 | waitFor | ① 画布工具条可见 | pass |  |
| 3 | assertText | ① 初始比例 100% | pass | "100%" |
| 4 | assertEval | ① 27 图全部自由画布模式 + 比例/复位/适合控件齐全 | pass | true |
| 5 | assertCount | ① 侧栏 27 图 | pass | 27 |
| 6 | assertEval | ① 仍无外部请求（单文件） | pass | true |
| 7 | screenshot | ① 首屏截图 | pass |  |
| 7 | evalStore | ① 大图基线：svg viewBox 宽 vs CSS 宽（cssScale<1 即受 max-width 缩放） | pass | {"active":"covenant/self-architecture#v.main","viewBoxW":1914,"svgCssW":1006,"cssScale":0.5256} |
| 9 | click | 诊断：在大图（首图）上单击第一个元素 | pass |  |
| 9 | evalStore | 诊断：大图选中框对齐（cssScale<1 时错位证据） | pass | {"nodeRect":[277,232,100,39],"selRect":[287,401,196,80],"cssScale":0.5256} |
| 11 | mouseDrag | 诊断：大图上拖拽元素 +100px | pass |  |
| 11 | evalStore | 诊断：大图拖拽后元素 transform/pending（跟手比例证据） | pass | {"pending":"pending 1","nodeTransform":"translate(100px, 0px)","cssScale":0.5256,"dragPx":100} |
| 13 | press | 清理诊断产生的悬浮窗 | pass |  |
| 14 | press | 诊断：大图上 Ctrl+1 适合 | pass |  |
| 14 | evalStore | 诊断：大图适合后内容占视口宽度比例（应接近 1） | pass | {"pct":"51%","rootW":1030,"renderedContentW":516.1,"coverage":0.501} |
| 16 | click | 切到 payments/deployment（已知节点 id，便于画布专项） | pass |  |
| 17 | assertEval | 切图后初始视口 0,0 / scale=1 / 100% | pass | true |
| 17 | evalStore | ② 缩放前基线（css 缩放/锚点） | pass | {"pct":"100%","cssScale":1,"anchorCenter":[625,281]} |
| 19 | wheelAt | ② 真实滚轮缩放（指针停在 e.api 中心） | pass |  |
| 20 | assertText | ② 比例 100%→110% | pass | "110%" |
| 21 | assertEval | ② 指针锚点稳定（节点中心漂移 <1.5px） | pass | true |
| 22 | press | ③ Ctrl+0 复位到 100% | pass |  |
| 23 | assertText | ③ 复位后比例 = 100% | pass | "100%" |
| 24 | assertEval | ③ 复位后 scale=1 | pass | true |
| 25 | press | ④ Ctrl+1 适合内容 | pass |  |
| 26 | assertEval | ④ 适合后比例 = fit 期望值 | pass | true |
| 26 | evalStore | ④ 缺陷诊断：适合后内容占视口宽度比例（应接近 1） | pass | {"pct":"102%","rootW":1030,"renderedContentW":982,"coverage":0.953,"transform":"translate(12px, 75.0414px) scale(1.01656)"} |
| 27 | evalStore | ⑤ 平移前 transform 基线 | pass | {"before":"translate(12px, 75.0414px) scale(1.01656)","pct":"102%"} |
| 29 | keyDown | ⑤ 按住空格 | pass |  |
| 30 | mouseDrag | ⑤ 空格+左键拖拽平移画布 | pass |  |
| 31 | keyUp | ⑤ 松开空格 | pass |  |
| 32 | assertEval | ⑤ 平移位移 tx/ty = +120/+60 且 scale 不变 | pass | true |
| 33 | press | ⑤ 平移后重新适合，保证节点在视口内 | pass |  |
| 34 | assertEval | 等待指针封印冷却（260ms） | pass | true |
| 35 | click | ⑥ 单击元素（自由画布独立选中） | pass |  |
| 36 | assertEval | ⑥ 独立选中框可见 + 节点选中态 | pass | true |
| 36 | evalStore | ⑥ 选中框对齐诊断（css 缩放缺陷证据） | pass | {"nodeRect":[668,499,193,75],"selRect":[665,496,199,81],"cssScale":"1"} |
| 38 | mouseDrag | ⑦ 真实拖拽元素 +100px（屏幕像素） | pass |  |
| 39 | assertText | ⑦ 拖拽生成 pending（pins 变更） | pass | "pending 1" |
| 40 | assertEval | ⑦ 元素位移 + 选中框跟随 | pass | true |
| 40 | evalStore | ⑦ 缺陷诊断：拖拽跟手比例（应为 1.0） | pass | {"cursorDx":100,"actualShift":100,"followRatio":1,"expectedRatio":1,"cssScale":1} |
| 42 | click | ⑨ 打开导出补丁 JSON | pass |  |
| 43 | waitFor | ⑨ 导出 textarea 出现 | pass |  |
| 44 | assertEval | ⑨ 导出含 replace /views/v.main/layout/pins/e.web（CLI patch 格式） | pass | true |
| 44 | evalStore | ⑨ 导出 pins op 值诊断 | pass | {"op":"replace","path":"/views/v.main/layout/pins/e.web","value":[486.4,376],"pending":"pending 1"} |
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
| 66 | assertText | ⑪ 切图后比例复位 100% | pass | "100%" |
| 67 | assertEval | ⑪ 切图后：视口归零/选中清空/窗口引导线 pending 无残留 | pass | true |
| 68 | click | 回到此前访问过的 deployment（验证视口记忆，非缺陷） | pass |  |
| 68 | evalStore | ⑪ 行为记录：回访文档恢复上次视口（视口记忆） | pass | {"pct":"102%","transform":"translate(12px, 75.0414px) scale(1.01656)"} |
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

- `screenshots/01-goto.png`（f1b897cf9a31）
- `screenshots/02-waitFor.png`（f1b897cf9a31）
- `screenshots/03-assertText.png`（f1b897cf9a31）
- `screenshots/04-assertEval.png`（f1b897cf9a31）
- `screenshots/05-assertCount.png`（f1b897cf9a31）
- `screenshots/06-assertEval.png`（f1b897cf9a31）
- `screenshots/07-initial.png`（f1b897cf9a31）
- `screenshots/07-08-eval.png`（f1b897cf9a31）
- `screenshots/09-click.png`（84204a3ff609）
- `screenshots/09-10-eval.png`（84204a3ff609）
- `screenshots/11-mouseDrag.png`（38d94c5ad44c）
- `screenshots/11-12-eval.png`（38d94c5ad44c）
- `screenshots/13-press.png`（afeea1565368）
- `screenshots/14-press.png`（b964c89a3bd3）
- `screenshots/14-15-eval.png`（b964c89a3bd3）
- `screenshots/16-click.png`（95ba4501f2c8）
- `screenshots/17-assertEval.png`（95ba4501f2c8）
- `screenshots/17-18-eval.png`（95ba4501f2c8）
- `screenshots/19-wheelAt.png`（0551a9ea1420）
- `screenshots/20-assertText.png`（0551a9ea1420）
- `screenshots/21-assertEval.png`（0551a9ea1420）
- `screenshots/22-press.png`（fb63e154a69e）
- `screenshots/23-assertText.png`（fb63e154a69e）
- `screenshots/24-assertEval.png`（fb63e154a69e）
- `screenshots/25-press.png`（f156b74fb04e）
- `screenshots/26-assertEval.png`（f156b74fb04e）
- `screenshots/26-27-eval.png`（61c90ff7e81f）
- `screenshots/27-28-eval.png`（61c90ff7e81f）
- `screenshots/29-keyDown.png`（cae8051a2257）
- `screenshots/30-mouseDrag.png`（67c5121f9a6b）
- `screenshots/31-keyUp.png`（67c5121f9a6b）
- `screenshots/32-assertEval.png`（67c5121f9a6b）
- `screenshots/33-press.png`（a72a48915a3c）
- `screenshots/34-assertEval.png`（a72a48915a3c）
- `screenshots/35-click.png`（982e29a27028）
- `screenshots/36-assertEval.png`（982e29a27028）
- `screenshots/36-37-eval.png`（982e29a27028）
- `screenshots/38-mouseDrag.png`（5bf4ab890da6）
- `screenshots/39-assertText.png`（5bf4ab890da6）
- `screenshots/40-assertEval.png`（5bf4ab890da6）
- `screenshots/40-41-eval.png`（5bf4ab890da6）
- `screenshots/42-click.png`（ffd5db1171f8）
- `screenshots/43-waitFor.png`（ffd5db1171f8）
- `screenshots/44-assertEval.png`（ffd5db1171f8）
- `screenshots/44-45-eval.png`（ffd5db1171f8）
- `screenshots/46-export-pins.png`（ffd5db1171f8）
- `screenshots/47-click.png`（5af8c0c2778b）
- `screenshots/48-press.png`（5af8c0c2778b）
- `screenshots/49-assertEval.png`（5af8c0c2778b）
- `screenshots/50-click.png`（e30d3e4bd3ac）
- `screenshots/51-assertEval.png`（e30d3e4bd3ac）
- `screenshots/52-click.png`（b6b835461721）
- `screenshots/53-waitFor.png`（b6b835461721）
- `screenshots/54-assertEval.png`（b6b835461721）
- `screenshots/55-assertEval.png`（b6b835461721）
- `screenshots/56-wheelAt.png`（d3faf838913a）
- `screenshots/57-assertText.png`（d3faf838913a）
- `screenshots/58-assertEval.png`（d3faf838913a）
- `screenshots/59-keyDown.png`（d3faf838913a）
- `screenshots/60-mouseDrag.png`（8e54a69b730b）
- `screenshots/61-keyUp.png`（8e54a69b730b）
- `screenshots/62-assertEval.png`（8e54a69b730b）
- `screenshots/63-overlay-zoom-pan.png`（8e54a69b730b）
- `screenshots/64-click.png`（7f5e9c01bcdc）
- `screenshots/65-click.png`（dd98ce6783ce）
- `screenshots/66-assertText.png`（dd98ce6783ce）
- `screenshots/67-assertEval.png`（dd98ce6783ce）
- `screenshots/68-click.png`（eab06f77926f）
- `screenshots/68-69-eval.png`（eab06f77926f）
- `screenshots/70-press.png`（e31f5c22f78f）
- `screenshots/71-assertText.png`（e31f5c22f78f）
- `screenshots/72-click.png`（f3dec3c42915）
- `screenshots/73-assertEval.png`（f3dec3c42915）
- `screenshots/74-press.png`（8947a2aa269f）
- `screenshots/75-assertText.png`（8947a2aa269f）
- `screenshots/76-assertEval.png`（8947a2aa269f）
- `screenshots/77-click.png`（d801650b0768）
- `screenshots/78-waitFor.png`（d801650b0768）
- `screenshots/79-assertEval.png`（d801650b0768）
- `screenshots/80-click.png`（2166af2cf470）
- `screenshots/80-81-eval.png`（2166af2cf470）
- `screenshots/82-final-deployment.png`（2166af2cf470）
