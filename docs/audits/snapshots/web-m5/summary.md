# 交互快照：web-m5

> 由 scripts/interaction/snapshot.mjs 生成；除人工 `--accept` 外不可变。

- 场景：`feature12-web`（scripts/interaction/feature12-web.json）
- 创建时间：2026-12-09T08:04:03.889Z
- commit：7c2b8fd
- dist sha256：7f886b3a0e37d1474c7d8a753dda7ba641a1a5de0106156b0177dd820c4b69e2
- 通过率：**134/134**（failed 0）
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
| 8 | assertEval | ① 无外链脚本/样式/图片 + CSP default-src 'none' | pass | true |
| 9 | assertEval | ① 无任何 http(s) 资源请求 | pass | true |
| 10 | assertCount | ① 顶部工作条（44px）存在 | pass | 1 |
| 11 | assertCount | ① 旧入口 #cvn-ann-add 已移除 | pass | 0 |
| 12 | assertCount | ① 旧入口 .cvn-new-btn 已移除 | pass | 0 |
| 13 | assertCount | ① 旧入口 .cvn-edit-toggle 已移除 | pass | 0 |
| 14 | assertEval | ① 侧栏 视图\|元素 2 tabs；编辑条并入工作条 | pass | true |
| 14 | evalStore | ① 壳层结构诊断（工作条/tabs/高度） | pass | {"title":"Covenant 运行架构","sub":"27 个视图","tabs":["views:true","elements:false"],"elRows":5,"elHidden":true,"workbarH":44,"mainTop":44} |
| 16 | screenshot | ① 首屏截图 | pass |  |
| 17 | click | ② 切换到 orders/dfd | pass |  |
| 18 | assertEval | ② 切换后：唯一可见 section + 高亮/aria-current | pass | true |
| 19 | assertText | ② 工作条标题随图更新 | pass | "数据流图" |
| 20 | assertExists | ⑤ 图例容器存在（右下角浮层） | pass | 1 |
| 21 | assertEval | ⑤ 图例位于右下角（fixed, right/bottom≈14px） | pass | true |
| 22 | assertEval | ⑤ 图例条目=当前文档 legend，且含形状/线型图标 | pass | true |
| 23 | click | ⑤ 折叠图例 | pass |  |
| 24 | assertClass | ⑤ 折叠状态生效 | pass | "cvn-legend-collapsed" |
| 25 | click | ⑤ 展开图例 | pass |  |
| 26 | assertClass | ⑤ 展开状态生效 | pass | "" |
| 27 | mouseClickAtSelectorEdge | ④ 点区域边界打开 frame 窗（区域窗保留；在工具栏出现前执行） | pass |  |
| 28 | waitFor | ④ frame 窗出现 | pass |  |
| 29 | assertText | ④ frame 窗标题为“区域 · …” | pass | "区域 · 可信区" |
| 30 | assertText | ④ frame 窗含 crossings 行（被穿越：N 条关系） | pass | "被穿越：2 条关系" |
| 31 | screenshot | ④ 区域窗截图 | pass |  |
| 32 | click | 关闭 frame 窗 | pass |  |
| 33 | assertEval | 等待 frame-hit 点击的指针封印冷却（260ms）+缓冲 | pass | true |
| 34 | mouseClickAtPathMid | ④ 点关系边路径中点打开关系窗 | pass |  |
| 35 | waitFor | ④ 段窗出现（关系/段窗保留） | pass |  |
| 36 | assertText | ④ 段窗标题为“关系段 · kind · 段 k/n” | pass | "关系段 · bidir-flow · 段 2/5" |
| 36 | evalStore | ④ 段窗诊断 | pass | {"hint":"关系段 · bidir-flow · 段 2/5","crossingRows":0,"visible":true} |
| 38 | click | 关闭段窗 | pass |  |
| 39 | click | ① 侧栏切「元素」tab | pass |  |
| 40 | assertEval | ① 元素列表可见：按 catalog kind 分类型（视图组隐藏） | pass | true |
| 40 | evalStore | ① 元素列表项诊断（shape icon/说明） | pass | {"rows":["external-entity","process","data-store"],"firstShape":"▭","firstMeta":"box"} |
| 42 | fill | ① 元素列表搜索 | pass |  |
| 43 | assertEval | ① 搜索过滤到 process | pass | true |
| 44 | fill | ① 清空搜索 | pass |  |
| 45 | click | ① 切回「视图」tab | pass |  |
| 46 | assertEval | ① 视图列表恢复（27 图） | pass | true |
| 47 | mouseMoveToSelector | ③ 真实鼠标悬停节点 e.gateway | pass |  |
| 48 | assertEval | ③ 等 140ms（80ms 显示阈值 + 余量） | pass | true |
| 49 | assertEval | ③ 悬停显示悬浮工具栏（6 个按钮；元素悬浮窗已停用） | pass | true |
| 49 | evalStore | ③ 工具栏位置/按钮/元素窗停用诊断（含遗留引导线与 hover 夺焦记录） | pass | {"toolbarRect":[506,316,110,32],"buttons":["info","note","edit","define","delete","more"],"wins":[],"guides":0,"activeEl":"BUTTON","styleDisplay":"flex"} |
| 51 | screenshot | ③ 悬停工具栏截图 | pass |  |
| 52 | mouseMoveToSelector | ③ 鼠标移开元素（悬停图例） | pass |  |
| 53 | assertEval | ③ 等 260ms（200ms 隐藏阈值 + 余量） | pass | true |
| 54 | assertEval | ③ 移开 200ms 后工具栏状态机=hidden | pass | true |
| 54 | evalStore | ③ 缺陷诊断：hidden 后 CSS display 是否仍为 flex（真实缺陷 D1） | pass | {"hiddenAttr":true,"computedDisplay":"none","stillHitTestable":false,"rect":[0,0,0,0]} |
| 56 | click | ④ 点击元素 → 工具栏钉住 | pass |  |
| 57 | assertEval | ④ 钉住态：aria-pressed；浏览模式下 编辑/删除 按钮隐藏 | pass | true |
| 58 | clickAt | ④ 点击画布空白 | pass |  |
| 59 | assertEval | ④ 点画布别处 → 工具栏状态机消失 | pass | true |
| 60 | click | ④ 再点元素钉住 | pass |  |
| 61 | mouseMoveToSelector | ④ 鼠标移开到工作条（不点击） | pass |  |
| 62 | assertEval | ④ 等 300ms | pass | true |
| 63 | assertEval | ④ 钉住后移开鼠标不消失 | pass | true |
| 64 | press | ④ Esc 关闭工具栏 | pass |  |
| 65 | assertEval | ④ Esc 后工具栏状态机消失 | pass | true |
| 66 | click | ⑦ 切换到有批注的 covenant/self | pass |  |
| 67 | assertEval | ⑦ 批注角标可见（e.html ×3 聚合为 1 个角标） | pass | true |
| 68 | dispatchClick | ⑦ 点角标打开批注查看窗 | pass |  |
| 69 | waitFor | ⑦ 批注弹窗出现 | pass |  |
| 70 | assertCount | ⑦ 批注弹窗列出 3 条批注卡片 | pass | 3 |
| 71 | assertText | ⑦ 弹窗标题含“批注” | pass | "批注 · element e.html×真实浏览器尚未验收交互只在 jsdom 验证；CSS 布局与手感需要人工双击确认。状态 open · 作者 human:team · 2026-11-03T00:00:00+08:00没看到打勾按钮；新增批注与编辑态交互冲突；钉到图上未改为右上角保存没看到打勾的按钮给我交互，小窗的新增批注交互逻辑有问题，\"新增批注\"按钮在进入批注编辑页面后还是没有消失，而且\"钉到图上\"按钮没有改成编辑区域右上角的\"保存\"按钮状态 open · 作者 human:you · 2026-11-04T16:28:25+08:00Ã§Âªâ€”Ã¥ÂÂ£Ã§â€ºâ€˜Ã¥ÂÂ¬Ã¥â€°ÂÃ§Â«Â¯Ã¥â€ â„¢Ã¥â€ºÅ¾Ã¦â€°Â¹Ã¦Â³Â¨Ã¥Â¤Â±Ã¨Â´Â¥状态 open · 作者 human:you · 2026-11-04T16:28:52+08:00" |
| 72 | screenshot | ⑦ 批注查看窗截图 | pass |  |
| 73 | click | 关闭批注查看窗 | pass |  |
| 74 | click | ⑦ 点击元素钉住工具栏 | pass |  |
| 75 | click | ⑦ 工具栏「批注」→ 新增批注表单（新路径） | pass |  |
| 76 | waitFor | ⑦ 新增批注表单出现 | pass |  |
| 77 | assertEval | ⑦ 工具栏批注自动带入目标元素 e.html | pass | true |
| 78 | fill | ⑦ 填写批注标题 | pass |  |
| 79 | screenshot | ⑦ 工具栏批注截图 | pass |  |
| 80 | click | ⑦ 保存批注（进 pending 补丁） | pass |  |
| 81 | assertEval | ⑦ 批注保存后弹窗关闭且 pending=1 | pass | true |
| 82 | click | ⑧ 切换到 impl-status-demo（有 implStatus/evidence/双区） | pass |  |
| 83 | click | ⑧ 点击元素钉住工具栏 | pass |  |
| 83 | evalStore | ⑧ 双区诊断（元素窗已隐藏；信息 popover 是否承载双区=真实缺陷 D3 证据） | pass | {"elementWindowExists":false,"winDisplay":null,"cdvExists":false,"cdvText":null,"infoPopoverHasDualZone":false,"popTextLen":0} |
| 85 | assertEval | ⑧ 元素窗与引导线不再生成（D4 修复生效） | pass | true |
| 86 | click | ⑧ 工具栏「信息」→ 只读信息 popover | pass |  |
| 87 | waitFor | ⑧ 信息 popover 出现 | pass |  |
| 88 | assertEval | ⑧ 信息 popover 承载设计意图/实现投影双区（D3 修复生效） | pass | true |
| 89 | assertText | ⑧ 信息 popover 含 kind/tech/impl_status/evidence 字段 | pass | "×支付网关kindcontainersummary鉴权、限流、路由techKtorimpl_statusimplementedevidencesrc/gateway/main.ts、docs/design/gateway.md设计意图 Design Intentname 支付网关summary 鉴权、限流、路由tech Ktor实现投影 Implementation Projectionimpl_status implementedevidence {\"kind\":\"code\",\"path\":\"src/gateway/main.ts\",\"lines\":\"1-200\"}；{\"kind\":\"doc\",\"path\":\"docs/design/gateway.md\",\"lines\":\"1-30\"}" |
| 89 | evalStore | ⑧ 缺陷诊断：信息 popover 是否承载双区（元素窗隐藏后双区入口） | pass | {"popoverVisible":true,"hasDualZone":true,"text":"×支付网关kindcontainersummary鉴权、限流、路由techKtorimpl_statusimplementedevidencesrc/gateway/main.ts、docs/design/gateway.md设计意图 Design Intentname 支付网关summary 鉴权、限流、路由tech"} |
| 91 | screenshot | ⑧ 元素信息 popover 截图 | pass |  |
| 92 | click | 关闭信息 popover | pass |  |
| 93 | click | ⑥ 切回 dfd（清空 pending）进入编辑/新建验证 | pass |  |
| 94 | assertText | ⑥ 切图后 pending 归零 | pass | "pending 0" |
| 95 | click | ⑥ 点击元素钉住工具栏 | pass |  |
| 96 | click | ⑥ 工具栏「更多」popover | pass |  |
| 97 | waitFor | ⑥ 更多 popover 出现 | pass |  |
| 98 | assertEval | ⑥ 更多含「属性面板/复制 id」（次级动作进 popover） | pass | true |
| 99 | click | ⑥ 更多 →「属性面板」（新编辑入口） | pass |  |
| 100 | waitFor | ⑥ 属性面板（声明驱动表单）出现 | pass |  |
| 101 | assertEval | ⑥ 属性面板回填现有元素 id/kind/name（dfd e.gateway=process/1 接入鉴权） | pass | true |
| 102 | fill | ⑥ 改 name | pass |  |
| 103 | screenshot | ⑥ 属性面板截图 | pass |  |
| 104 | click | ⑥ 保存（进 pending） | pass |  |
| 105 | assertEval | ⑥ 保存后弹窗关闭 pending=1 | pass | true |
| 106 | click | ⑥ 撤销 | pass |  |
| 107 | assertText | ⑥ 撤销后 pending=0 | pass | "pending 0" |
| 108 | click | ⑥ 重做 | pass |  |
| 109 | assertText | ⑥ 重做后 pending=1 | pass | "pending 1" |
| 110 | click | ⑥ 再撤销，回到干净态准备放置 | pass |  |
| 111 | assertText | ⑥ pending 归零 | pass | "pending 0" |
| 112 | click | ⑨ 打开元素列表（新界面的新建入口） | pass |  |
| 113 | click | ⑨ 选类型 process → 放置模式 | pass |  |
| 114 | assertEval | ⑨ 放置模式：十字光标 + ghost 预览 + 状态提示 | pass | true |
| 115 | clickAt | ⑨ 在画布点击落下新元素 | pass |  |
| 116 | assertEval | ⑨ 落点生成 pending（add+pins 单命令）+ 连续放置 + 草稿节点 | pass | true |
| 117 | screenshot | ⑨ 放置模式截图 | pass |  |
| 118 | press | ⑨ Esc 退出放置模式 | pass |  |
| 119 | assertEval | ⑨ Esc 后退出放置（ghost 消失） | pass | true |
| 120 | click | ⑨ 打开导出补丁 JSON | pass |  |
| 121 | waitFor | ⑨ 导出 textarea 出现 | pass |  |
| 122 | assertEval | ⑨ 导出 JSON：add /elements/-（kind=process）+ replace /views/.../layout/pins/<id>（与 CLI patch 格式一致） | pass | true |
| 122 | evalStore | ⑨ 导出 ops 诊断 | pass | {"ops":["add /elements/-","replace /views/v.main/layout/pins/e.process-1"],"pending":"pending 1"} |
| 124 | screenshot | ⑨ 放置导出截图 | pass |  |
| 125 | click | 关闭导出弹窗 | pass |  |
| 126 | click | 切回「视图」tab 准备切图 | pass |  |
| 127 | click | ⑩ 切到无批注/无区域文档，验证面板刷新 | pass |  |
| 128 | assertEval | ⑩ 切图后：窗口/引导线/旧角标/区域热区/contact 标记/pending/工具栏/放置 无残留 | pass | true |
| 129 | assertEval | ⑩ 切图后图例按新文档刷新 | pass | true |
| 130 | assertEval | ⑩ 隐藏文档上不残留角标 | pass | true |
| 131 | assertEval | ⑩ 切图后侧栏回到「视图」tab | pass | true |
| 132 | assertEval | ⑩ 全流程结束仍无任何 http(s) 资源请求 | pass | true |
| 132 | evalStore | ⑩ 终态诊断 | pass | {"windows":0,"guides":0,"legend":6,"activeDoc":"payments/components#v.main","toolbarHidden":true,"toolbarDisplay":"none"} |
| 134 | screenshot | 最终截图 | pass |  |

## 已知差异

- 无（快照创建时剧本全绿）

## 截图

- `screenshots/01-goto.png`（7d8841f05450）
- `screenshots/02-waitFor.png`（7d8841f05450）
- `screenshots/03-assertText.png`（7d8841f05450）
- `screenshots/04-assertCount.png`（7d8841f05450）
- `screenshots/05-assertCount.png`（7d8841f05450）
- `screenshots/06-assertEval.png`（7d8841f05450）
- `screenshots/07-assertEval.png`（7d8841f05450）
- `screenshots/08-assertEval.png`（7d8841f05450）
- `screenshots/09-assertEval.png`（7d8841f05450）
- `screenshots/10-assertCount.png`（7d8841f05450）
- `screenshots/11-assertCount.png`（7d8841f05450）
- `screenshots/12-assertCount.png`（7d8841f05450）
- `screenshots/13-assertCount.png`（7d8841f05450）
- `screenshots/14-assertEval.png`（7d8841f05450）
- `screenshots/14-15-eval.png`（7d8841f05450）
- `screenshots/16-initial.png`（7d8841f05450）
- `screenshots/17-click.png`（5eef3a9a7343）
- `screenshots/18-assertEval.png`（5eef3a9a7343）
- `screenshots/19-assertText.png`（5eef3a9a7343）
- `screenshots/20-assertExists.png`（5eef3a9a7343）
- `screenshots/21-assertEval.png`（5eef3a9a7343）
- `screenshots/22-assertEval.png`（5eef3a9a7343）
- `screenshots/23-click.png`（a60708ec17d5）
- `screenshots/24-assertClass.png`（a60708ec17d5）
- `screenshots/25-click.png`（5eef3a9a7343）
- `screenshots/26-assertClass.png`（5eef3a9a7343）
- `screenshots/27-mouseClickAtSelectorEdge.png`（c06f70a2dceb）
- `screenshots/28-waitFor.png`（c06f70a2dceb）
- `screenshots/29-assertText.png`（c06f70a2dceb）
- `screenshots/30-assertText.png`（c06f70a2dceb）
- `screenshots/31-frame-window.png`（c06f70a2dceb）
- `screenshots/32-click.png`（5eef3a9a7343）
- `screenshots/33-assertEval.png`（5eef3a9a7343）
- `screenshots/34-mouseClickAtPathMid.png`（15ef3f01294a）
- `screenshots/35-waitFor.png`（15ef3f01294a）
- `screenshots/36-assertText.png`（15ef3f01294a）
- `screenshots/36-37-eval.png`（15ef3f01294a）
- `screenshots/38-click.png`（5eef3a9a7343）
- `screenshots/39-click.png`（daf298cb26b2）
- `screenshots/40-assertEval.png`（daf298cb26b2）
- `screenshots/40-41-eval.png`（daf298cb26b2）
- `screenshots/42-fill.png`（732523f9e254）
- `screenshots/43-assertEval.png`（732523f9e254）
- `screenshots/44-fill.png`（2717c2ec347f）
- `screenshots/45-click.png`（962950ff31f9）
- `screenshots/46-assertEval.png`（962950ff31f9）
- `screenshots/47-mouseMoveToSelector.png`（962950ff31f9）
- `screenshots/48-assertEval.png`（95f525f93ad9）
- `screenshots/49-assertEval.png`（794d487497c9）
- `screenshots/49-50-eval.png`（794d487497c9）
- `screenshots/51-hover-toolbar.png`（794d487497c9）
- `screenshots/52-mouseMoveToSelector.png`（707b8bfbafc1）
- `screenshots/53-assertEval.png`（962950ff31f9）
- `screenshots/54-assertEval.png`（962950ff31f9）
- `screenshots/54-55-eval.png`（962950ff31f9）
- `screenshots/56-click.png`（a37218671f99）
- `screenshots/57-assertEval.png`（9aea197dae7b）
- `screenshots/58-clickAt.png`（962950ff31f9）
- `screenshots/59-assertEval.png`（962950ff31f9）
- `screenshots/60-click.png`（ae3eaae8d52e）
- `screenshots/61-mouseMoveToSelector.png`（53c6e870e264）
- `screenshots/62-assertEval.png`（bd3d093f9e88）
- `screenshots/63-assertEval.png`（bd3d093f9e88）
- `screenshots/64-press.png`（1d94f98c8a7f）
- `screenshots/65-assertEval.png`（1d94f98c8a7f）
- `screenshots/66-click.png`（4594e68a2766）
- `screenshots/67-assertEval.png`（4594e68a2766）
- `screenshots/68-dispatchClick.png`（c9ad2a0d3d5f）
- `screenshots/69-waitFor.png`（c9ad2a0d3d5f）
- `screenshots/70-assertCount.png`（c9ad2a0d3d5f）
- `screenshots/71-assertText.png`（c9ad2a0d3d5f）
- `screenshots/72-annotation-view.png`（c9ad2a0d3d5f）
- `screenshots/73-click.png`（4594e68a2766）
- `screenshots/74-click.png`（26990ace42dc）
- `screenshots/75-click.png`（b7a0947e9daa）
- `screenshots/76-waitFor.png`（b7a0947e9daa）
- `screenshots/77-assertEval.png`（b7a0947e9daa）
- `screenshots/78-fill.png`（2403830ba336）
- `screenshots/79-toolbar-annotation.png`（2403830ba336）
- `screenshots/80-click.png`（75858a3de083）
- `screenshots/81-assertEval.png`（75858a3de083）
- `screenshots/82-click.png`（e5fa76336b33）
- `screenshots/83-click.png`（b7d3e5ae9201）
- `screenshots/83-84-eval.png`（dd57f0e2804b）
- `screenshots/85-assertEval.png`（c09c2353cb3d）
- `screenshots/86-click.png`（d3ded67507bf）
- `screenshots/87-waitFor.png`（d3ded67507bf）
- `screenshots/88-assertEval.png`（d3ded67507bf）
- `screenshots/89-assertText.png`（d3ded67507bf）
- `screenshots/89-90-eval.png`（d3ded67507bf）
- `screenshots/91-info-popover.png`（d3ded67507bf）
- `screenshots/92-click.png`（444973d96ef9）
- `screenshots/93-click.png`（6b67364e1c27）
- `screenshots/94-assertText.png`（6b67364e1c27）
- `screenshots/95-click.png`（dc3c0c359fd1）
- `screenshots/96-click.png`（5bdd9ffc0385）
- `screenshots/97-waitFor.png`（5bdd9ffc0385）
- `screenshots/98-assertEval.png`（5bdd9ffc0385）
- `screenshots/99-click.png`（a0a8e5a01b30）
- `screenshots/100-waitFor.png`（a0a8e5a01b30）
- `screenshots/101-assertEval.png`（a0a8e5a01b30）
- `screenshots/102-fill.png`（52c5b0403c91）
- `screenshots/103-property-panel.png`（5c06d9b4babd）
- `screenshots/104-click.png`（8f0dd2c49616）
- `screenshots/105-assertEval.png`（8f0dd2c49616）
- `screenshots/106-click.png`（d98767d117f8）
- `screenshots/107-assertText.png`（d98767d117f8）
- `screenshots/108-click.png`（1cd469956b26）
- `screenshots/109-assertText.png`（1cd469956b26）
- `screenshots/110-click.png`（d98767d117f8）
- `screenshots/111-assertText.png`（d98767d117f8）
- `screenshots/112-click.png`（c0061961849b）
- `screenshots/113-click.png`（aca176a27e02）
- `screenshots/114-assertEval.png`（aca176a27e02）
- `screenshots/115-clickAt.png`（7962ebd888a1）
- `screenshots/116-assertEval.png`（7962ebd888a1）
- `screenshots/117-placing.png`（7962ebd888a1）
- `screenshots/118-press.png`（880eb23577e0）
- `screenshots/119-assertEval.png`（880eb23577e0）
- `screenshots/120-click.png`（b9d71f094e59）
- `screenshots/121-waitFor.png`（b9d71f094e59）
- `screenshots/122-assertEval.png`（b9d71f094e59）
- `screenshots/122-123-eval.png`（b9d71f094e59）
- `screenshots/124-placing-export.png`（b9d71f094e59）
- `screenshots/125-click.png`（28440d63f282）
- `screenshots/126-click.png`（39bbfd9a2a31）
- `screenshots/127-click.png`（29cdbe41c19e）
- `screenshots/128-assertEval.png`（29cdbe41c19e）
- `screenshots/129-assertEval.png`（29cdbe41c19e）
- `screenshots/130-assertEval.png`（29cdbe41c19e）
- `screenshots/131-assertEval.png`（29cdbe41c19e）
- `screenshots/132-assertEval.png`（29cdbe41c19e）
- `screenshots/132-133-eval.png`（29cdbe41c19e）
- `screenshots/134-final.png`（29cdbe41c19e）
