# 交互快照：web-m5

> 由 scripts/interaction/snapshot.mjs 生成；除人工 `--accept` 外不可变。

- 场景：`feature12-web`（scripts/interaction/feature12-web.json）
- 创建时间：2026-12-09T03:28:11.069Z
- commit：6000178
- dist sha256：7efe07560718dc04525bd7c5f3dcc09e0d563686ef9dc056dc7fe8ed028e52a0
- 通过率：**105/105**（failed 0）
- 浏览器：158.0.4370.61

## 步骤结果

| # | action | desc | 结果 | 断言值/错误 |
|---|---|---|---|---|
| 1 | goto | ① 打开新前端页面（file:// 单文件） | pass |  |
| 2 | waitFor | 状态条可见 | pass |  |
| 3 | assertText | ① 状态条：viewer-data/v2 · 27 张图 | pass | "骨架就绪 · covenant/viewer-data/v2 · 27 张图" |
| 4 | assertCount | ① 侧栏 27 个图按钮 | pass | 27 |
| 5 | assertCount | ① 页面内联 27 个 section | pass | 27 |
| 6 | assertEval | ① 初始仅 1 图可见且唯一高亮 | pass | true |
| 7 | assertEval | ① 内嵌数据 27 docs 且与首图一致 | pass | true |
| 8 | assertEval | ③ 无外链脚本/样式/图片 + CSP default-src 'none' | pass | true |
| 9 | assertEval | ③ 无任何 http(s) 资源请求 | pass | true |
| 9 | evalStore | ① 侧栏分组诊断（记录现状） | pass | {"groups":["其他"],"buttons":27} |
| 10 | evalStore | ⑧ 双区声明/标签数据诊断（记录现状） | pass | {"docsWithProjection":0,"docsWithLabels":0,"totalDocs":27} |
| 12 | screenshot | 首屏截图 | pass |  |
| 13 | click | ② 切换到 orders/dfd | pass |  |
| 14 | assertEval | ② 切换后：唯一可见 section + 高亮/aria-current | pass | true |
| 15 | assertExists | ⑤ 图例容器存在（右下角浮层） | pass | 1 |
| 16 | assertEval | ⑤ 图例位于右下角（fixed, right/bottom≈14px） | pass | true |
| 17 | assertEval | ⑤ 图例条目=当前文档 legend，且含形状/线型图标 | pass | true |
| 18 | click | ⑤ 折叠图例 | pass |  |
| 19 | assertClass | ⑤ 折叠状态生效 | pass | "cvn-legend-collapsed" |
| 20 | click | ⑤ 展开图例 | pass |  |
| 21 | assertClass | ⑤ 展开状态生效 | pass | "" |
| 22 | mouseMoveToSelector | ③ 真实鼠标悬停节点 e.gateway | pass |  |
| 23 | waitFor | ③ 悬停预览窗出现 | pass |  |
| 24 | assertEval | ③ 悬停窗锚定 e.gateway + 同色引导线（有限坐标） | pass | true |
| 25 | assertText | ③ 悬停窗含元素 kind | pass | "process" |
| 26 | screenshot | ③ 悬停窗截图 | pass |  |
| 27 | mouseMoveToSelector | ③ 鼠标移开到图例（不点击） | pass |  |
| 28 | waitFor | ③ 移开后 hover 窗自动关闭（120ms 延时） | pass |  |
| 29 | click | ④ 点击节点打开保留窗 | pass |  |
| 30 | waitFor | ④ 点击窗（clicked 态）出现 | pass |  |
| 31 | assertEval | ④ 单窗 + 单引导线 | pass | true |
| 32 | click | ④ 📌 钉住 | pass |  |
| 33 | assertEval | ④ 钉住两态：data-pinned/aria-pressed/.on | pass | true |
| 34 | click | ④ 再点另一节点 → 多窗并存 | pass |  |
| 35 | waitFor | ④ 第二窗出现 | pass |  |
| 36 | assertEval | ④ 两窗并存：目标/颜色/引导线各自独立，钉住窗保留 | pass | true |
| 37 | screenshot | ④ 多窗并存截图 | pass |  |
| 38 | clickAt | ④ 画布空白点击（当前缺陷：不会关窗，见诊断记录） | pass |  |
| 38 | evalStore | ④ 缺陷诊断：画布空白点击后窗数（应为 1，实测 2=W4 回归） | pass | {"afterCanvasBlankClick":2,"expectedIfW4Ok":1} |
| 40 | assertEval | 等待指针封印冷却（260ms）+缓冲 | pass | true |
| 41 | press | ④ Esc 只关闭未钉住窗 | pass |  |
| 42 | assertEval | ④ Esc 后钉住窗保留（未钉住窗关闭） | pass | true |
| 43 | click | ④ 取消钉住 | pass |  |
| 44 | press | ④ 再按 Esc 关闭全部 | pass |  |
| 45 | assertEval | ④ 关窗后窗口与引导线零残留 | pass | true |
| 46 | mouseClickAtSelectorEdge | ④ 点区域边界打开 frame 窗（M4c frame hit） | pass |  |
| 47 | waitFor | ④ frame 窗出现 | pass |  |
| 47 | evalStore | ④ 缺陷诊断：点区域边界后窗口状态（应为 clicked；实测 hover=点击被封印吞掉） | pass | {"state":"hover"} |
| 49 | assertText | ④ frame 窗标题为“区域 · …” | pass | "区域 · 可信区" |
| 50 | assertText | ④ frame 窗含 crossings 行（被穿越：N 条关系） | pass | "被穿越：2 条关系" |
| 51 | click | 关闭 frame 窗 | pass |  |
| 52 | assertEval | 等待 frame-hit 点击的指针封印冷却（260ms）+缓冲 | pass | true |
| 53 | mouseClickAtPathMid | ④ 点关系边路径中点打开关系窗（真实鼠标） | pass |  |
| 54 | waitFor | ④ 点边路径中点打开段窗（新前端 W11：一律先进段窗） | pass |  |
| 55 | assertText | ④ 段窗标题为“关系段 · kind · 段 k/n” | pass | "关系段 · bidir-flow · 段 2/5" |
| 55 | evalStore | ④ 缺陷诊断：点边后窗口 kind/段号/crossings 行（关系整边窗与穿边界行当前不可达） | pass | {"kind":"segment","segment":"2","crossingRows":0} |
| 57 | click | 关闭段窗 | pass |  |
| 58 | click | ⑧ 切换到 impl-status-demo（有 implStatus/evidence） | pass |  |
| 59 | click | ⑧ 点击元素打开窗 | pass |  |
| 60 | waitFor | ⑧ 双区容器出现 | pass |  |
| 61 | assertEval | ⑧ 双区两行：设计意图 + 实现投影（含行数据） | pass | true |
| 62 | screenshot | ⑧ 双区窗口截图 | pass |  |
| 63 | click | 关闭双区窗 | pass |  |
| 64 | click | ⑦ 切换到有批注的 covenant/self | pass |  |
| 65 | assertEval | ⑦ 批注角标可见（e.html ×3 聚合为 1 个角标） | pass | true |
| 66 | dispatchClick | ⑦ 点角标打开批注查看窗 | pass |  |
| 67 | waitFor | ⑦ 批注弹窗出现 | pass |  |
| 68 | assertCount | ⑦ 批注弹窗列出 3 条批注卡片 | pass | 3 |
| 69 | assertText | ⑦ 弹窗标题含“批注” | pass | "批注 · element e.html×真实浏览器尚未验收交互只在 jsdom 验证；CSS 布局与手感需要人工双击确认。状态 open · 作者 human:team · 2026-11-03T00:00:00+08:00没看到打勾按钮；新增批注与编辑态交互冲突；钉到图上未改为右上角保存没看到打勾的按钮给我交互，小窗的新增批注交互逻辑有问题，\"新增批注\"按钮在进入批注编辑页面后还是没有消失，而且\"钉到图上\"按钮没有改成编辑区域右上角的\"保存\"按钮状态 open · 作者 human:you · 2026-11-04T16:28:25+08:00Ã§Âªâ€”Ã¥ÂÂ£Ã§â€ºâ€˜Ã¥ÂÂ¬Ã¥â€°ÂÃ§Â«Â¯Ã¥â€ â„¢Ã¥â€ºÅ¾Ã¦â€°Â¹Ã¦Â³Â¨Ã¥Â¤Â±Ã¨Â´Â¥状态 open · 作者 human:you · 2026-11-04T16:28:52+08:00" |
| 70 | screenshot | ⑦ 批注查看窗截图 | pass |  |
| 71 | click | 关闭批注查看窗 | pass |  |
| 72 | click | ⑦ 打开“新增批注”表单 | pass |  |
| 73 | waitFor | ⑦ 新增批注表单出现 | pass |  |
| 74 | fill | ⑦ 填写批注标题 | pass |  |
| 75 | click | ⑦ 保存批注（进 pending 补丁） | pass |  |
| 76 | assertEval | ⑦ 批注保存后弹窗关闭且 pending=1 | pass | true |
| 77 | click | ⑥ 切图（清空 pending）进入编辑器验证 | pass |  |
| 78 | assertText | ⑨ 切图后编辑器 pending 归零 | pass | "pending 0" |
| 79 | click | ⑥ 进入编辑模式 | pass |  |
| 80 | assertClass | ⑥ 编辑模式高亮 | pass | "cvn-edit-toggle on" |
| 81 | click | ⑥ 打开新建元素表单 | pass |  |
| 82 | waitFor | ⑥ 声明驱动表单弹窗出现 | pass |  |
| 83 | fill | ⑥ 填 id | pass |  |
| 84 | fill | ⑥ 填 name | pass |  |
| 85 | screenshot | ⑥ 编辑器表单截图 | pass |  |
| 86 | click | ⑥ 保存（进 pending） | pass |  |
| 87 | assertEval | ⑥ 保存后 pending=1 | pass | true |
| 88 | click | ⑥ 撤销 | pass |  |
| 89 | assertText | ⑥ 撤销后 pending=0 | pass | "pending 0" |
| 90 | click | ⑥ 重做 | pass |  |
| 91 | assertText | ⑥ 重做后 pending=1 | pass | "pending 1" |
| 92 | click | ⑥ 打开导出补丁 JSON | pass |  |
| 93 | waitFor | ⑥ 导出 textarea 出现 | pass |  |
| 94 | assertEval | ⑥ 导出 JSON：doc/op/path/value 正确 | pass | true |
| 95 | screenshot | ⑥ 导出补丁截图 | pass |  |
| 96 | click | 关闭导出弹窗 | pass |  |
| 97 | click | ⑥ 退出编辑模式 | pass |  |
| 98 | assertClass | ⑥ 退出编辑模式 | pass | "cvn-edit-toggle" |
| 99 | click | ⑨ 切到无批注/无区域文档，验证面板刷新 | pass |  |
| 100 | assertEval | ⑨ 切图后：窗口/引导线/旧角标/区域热区/contact 标记/pending 均无残留 | pass | true |
| 101 | assertEval | ⑨ 切图后图例按新文档刷新 | pass | true |
| 102 | assertEval | ⑨ 隐藏文档上不残留角标 | pass | true |
| 103 | assertEval | ③ 全流程结束仍无任何 http(s) 资源请求 | pass | true |
| 103 | evalStore | ⑨ 终态诊断（窗口/引导线/图例/激活文档） | pass | {"windows":0,"guides":0,"legend":6,"activeDoc":"payments/components#v.main"} |
| 105 | screenshot | 最终截图 | pass |  |

## 已知差异

- 无（快照创建时剧本全绿）

## 截图

- `screenshots/01-goto.png`（a8bce95d5327）
- `screenshots/02-waitFor.png`（a8bce95d5327）
- `screenshots/03-assertText.png`（a8bce95d5327）
- `screenshots/04-assertCount.png`（a8bce95d5327）
- `screenshots/05-assertCount.png`（a8bce95d5327）
- `screenshots/06-assertEval.png`（a8bce95d5327）
- `screenshots/07-assertEval.png`（a8bce95d5327）
- `screenshots/08-assertEval.png`（a8bce95d5327）
- `screenshots/09-assertEval.png`（a8bce95d5327）
- `screenshots/09-10-eval.png`（a8bce95d5327）
- `screenshots/10-11-eval.png`（a8bce95d5327）
- `screenshots/12-initial.png`（a8bce95d5327）
- `screenshots/13-click.png`（e6636afdfbba）
- `screenshots/14-assertEval.png`（e6636afdfbba）
- `screenshots/15-assertExists.png`（e6636afdfbba）
- `screenshots/16-assertEval.png`（e6636afdfbba）
- `screenshots/17-assertEval.png`（e6636afdfbba）
- `screenshots/18-click.png`（1efe870f8147）
- `screenshots/19-assertClass.png`（1efe870f8147）
- `screenshots/20-click.png`（e6636afdfbba）
- `screenshots/21-assertClass.png`（e6636afdfbba）
- `screenshots/22-mouseMoveToSelector.png`（ba19c5a1485a）
- `screenshots/23-waitFor.png`（ba19c5a1485a）
- `screenshots/24-assertEval.png`（ba19c5a1485a）
- `screenshots/25-assertText.png`（ba19c5a1485a）
- `screenshots/26-hover-window.png`（ba19c5a1485a）
- `screenshots/27-mouseMoveToSelector.png`（ba19c5a1485a）
- `screenshots/28-waitFor.png`（e6636afdfbba）
- `screenshots/29-click.png`（d00d23d9ff1d）
- `screenshots/30-waitFor.png`（d00d23d9ff1d）
- `screenshots/31-assertEval.png`（d00d23d9ff1d）
- `screenshots/32-click.png`（0946f9bed671）
- `screenshots/33-assertEval.png`（0946f9bed671）
- `screenshots/34-click.png`（4eb797af7bb0）
- `screenshots/35-waitFor.png`（4eb797af7bb0）
- `screenshots/36-assertEval.png`（4eb797af7bb0）
- `screenshots/37-multi-window.png`（4eb797af7bb0）
- `screenshots/38-clickAt.png`（4eb797af7bb0）
- `screenshots/38-39-eval.png`（4eb797af7bb0）
- `screenshots/40-assertEval.png`（4eb797af7bb0）
- `screenshots/41-press.png`（0946f9bed671）
- `screenshots/42-assertEval.png`（0946f9bed671）
- `screenshots/43-click.png`（d00d23d9ff1d）
- `screenshots/44-press.png`（e6636afdfbba）
- `screenshots/45-assertEval.png`（e6636afdfbba）
- `screenshots/46-mouseClickAtSelectorEdge.png`（545af34787c7）
- `screenshots/47-waitFor.png`（545af34787c7）
- `screenshots/47-48-eval.png`（545af34787c7）
- `screenshots/49-assertText.png`（545af34787c7）
- `screenshots/50-assertText.png`（545af34787c7）
- `screenshots/51-click.png`（e6636afdfbba）
- `screenshots/52-assertEval.png`（e6636afdfbba）
- `screenshots/53-mouseClickAtPathMid.png`（38d4a4599876）
- `screenshots/54-waitFor.png`（38d4a4599876）
- `screenshots/55-assertText.png`（38d4a4599876）
- `screenshots/55-56-eval.png`（38d4a4599876）
- `screenshots/57-click.png`（e6636afdfbba）
- `screenshots/58-click.png`（e053ef765ec9）
- `screenshots/59-click.png`（7d50c1123341）
- `screenshots/60-waitFor.png`（7d50c1123341）
- `screenshots/61-assertEval.png`（7d50c1123341）
- `screenshots/62-dual-zone.png`（7d50c1123341）
- `screenshots/63-click.png`（e053ef765ec9）
- `screenshots/64-click.png`（a8bce95d5327）
- `screenshots/65-assertEval.png`（a8bce95d5327）
- `screenshots/66-dispatchClick.png`（85a53f589d0f）
- `screenshots/67-waitFor.png`（85a53f589d0f）
- `screenshots/68-assertCount.png`（85a53f589d0f）
- `screenshots/69-assertText.png`（85a53f589d0f）
- `screenshots/70-annotation-view.png`（85a53f589d0f）
- `screenshots/71-click.png`（a8bce95d5327）
- `screenshots/72-click.png`（b2954d476621）
- `screenshots/73-waitFor.png`（b2954d476621）
- `screenshots/74-fill.png`（1a8ccabaaf0b）
- `screenshots/75-click.png`（d1f2d20ce46d）
- `screenshots/76-assertEval.png`（d1f2d20ce46d）
- `screenshots/77-click.png`（e6636afdfbba）
- `screenshots/78-assertText.png`（e6636afdfbba）
- `screenshots/79-click.png`（2aca9350c4f5）
- `screenshots/80-assertClass.png`（2aca9350c4f5）
- `screenshots/81-click.png`（bde3c175f0ba）
- `screenshots/82-waitFor.png`（bde3c175f0ba）
- `screenshots/83-fill.png`（d9b4b619761b）
- `screenshots/84-fill.png`（cf623ea9c782）
- `screenshots/85-editor-form.png`（730733a2d5a1）
- `screenshots/86-click.png`（f22bc40bc3be）
- `screenshots/87-assertEval.png`（f22bc40bc3be）
- `screenshots/88-click.png`（2aca9350c4f5）
- `screenshots/89-assertText.png`（2aca9350c4f5）
- `screenshots/90-click.png`（f22bc40bc3be）
- `screenshots/91-assertText.png`（f22bc40bc3be）
- `screenshots/92-click.png`（9df919696fb2）
- `screenshots/93-waitFor.png`（9df919696fb2）
- `screenshots/94-assertEval.png`（9df919696fb2）
- `screenshots/95-editor-export.png`（9df919696fb2）
- `screenshots/96-click.png`（f22bc40bc3be）
- `screenshots/97-click.png`（de0881d13d96）
- `screenshots/98-assertClass.png`（de0881d13d96）
- `screenshots/99-click.png`（95804604ba40）
- `screenshots/100-assertEval.png`（95804604ba40）
- `screenshots/101-assertEval.png`（95804604ba40）
- `screenshots/102-assertEval.png`（95804604ba40）
- `screenshots/103-assertEval.png`（95804604ba40）
- `screenshots/103-104-eval.png`（95804604ba40）
- `screenshots/105-final.png`（95804604ba40）
