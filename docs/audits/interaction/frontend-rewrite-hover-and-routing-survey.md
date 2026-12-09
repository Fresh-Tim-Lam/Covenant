# 前端重做保留项调研：悬浮窗机制 + 正交自动布线（P1 前置）

> **状态**：只读调研（2026-12-09），不改任何源码。**依据**：[frontend-rewrite-assessment.md](../../design/frontend-rewrite-assessment.md)（用户裁决：旧前端只保留这两项）。
> **用途**：给新前端 M1/M2 提供「代码在哪 / 现在怎么工作 / 数据结构 / 哪些必须原样保留 / 哪些可重写」。
> **证据**：代码符号 + 现有测试（不写行号，按 L12 引用文件夹/文件）。相关需求：R-002、R-009、R-011、R-015、R-016、R-019、R-038、R-039；决策：D-027、D-030、D-034、D-035、D-038、D-053、D-054。

## 1. 悬浮窗机制（多小窗 + 悬停预览 + 钉住 + 引导线）

### 1.1 代码位置

| 位置 | 内容 |
|---|---|
| `packages/render/src/html.ts` | 窗口系统主体（构建期拼接进单文件 `<script>` 的 IIFE）：`openWindow` / `findWin` / `closeWin` / `closeUnpinned` / `closeAll` / `activateWin` / `positionWin` / `renderWin` / `bindWin` / `ensureWinElListeners` / `scheduleHoverClose` / `closeOtherHoverWins` / `syncHighlights` / `anchorOf` / `guidePoints` / `updateGuides` / `colorFor` / `renderInspector`；常驻骨架 `<div id="inspector" class="cvn-win" hidden>` 与 `<svg id="insp-guides">` |
| `packages/render/src/viewer/script-state.ts` | 指针封印：`draggingWin` / `panning` / `pointerSuppressedUntil` / `pointerSuppressed` / `SUPPRESS_AFTER_DRAG_MS=260` / `hoverColorMemo` |
| `packages/render/src/viewer.css.ts` | `.cvn-win` / `.insp-head`(38px) / `.insp-body`(独立滚动) / `.pin-btn` 两态 / `.win-dot` / `#insp-guides` / `.node.hl,.edge.hl` 同色高亮 |
| `packages/render/src/viewer/script-atoms.ts` | frame 窗等原子特化入口（复用同一 `openWindow`） |
| 构建期几何投影（`html.ts` 的 `anchors` / `relationSegments` / `centers` / `polylineMidpoint`） | 内嵌 JSON：角标锚点、段几何、引导线锚点 |
| 测试基线 | `html.dom.test.ts`（52 条，其中 26 条与窗口相关）、`viewer.verify.test.ts`（6 条指针封印/核验）、`html.test.ts`（14 条结构断言）；**2026-12-09 实测** `html.dom.test.ts`+`viewer.verify.test.ts`+`layout.test.ts`+`golden.test.ts` 共 **105/105 通过** |

### 1.2 行为清单（现状实测，可验收）

- **W1 悬停预览**：`pointerenter` 元素/整边/段热区 → **立即**开窗（无开启延迟）；`pointerleave` 后 **120ms**（`HOVER_CLOSE_MS`）关闭；指针进入窗口本体、回到锚定对象或另一窗则取消关闭（`relatedTarget` 区域感知）。
- **W2 瞬态收敛**：进入新对象时立即关闭其它 **hover 态**窗（`closeOtherHoverWins`）；`clicked`/钉住窗不受影响。
- **W3 点击保留**：左键点击对象 → `clicked` 态（移开不消失）；点另一个对象 → **再开一窗而不关旧点击窗**；点同一对象复用原窗（`findWin` 按 kind+id+segment 去重）。
- **W4 空白关闭**：点画布空白 / 画布外空白 → 只关**未钉住**窗；点窗口内、`header`、`#views`、`#toast`、`a[download]`、节点/连线不关闭。
- **W5 📌 钉住两态**：`#insp-pin` 切换 `pinned` + `aria-pressed` + `.on` 样式（旋转/蓝底/圆点）；钉住后点空白、Esc（`clearSelection`）、切换选中对象都**不关闭且不跳位**；再点取消；`×` 关窗即复位；**切图 `switchDoc` 关闭所有窗并复位钉住**；钉住是**会话内状态**（刷新复位，未做持久化）。
- **W6 多窗并存**：无硬上限；首窗复用 `#inspector`，其余动态建 `.cvn-win`（`acquireWinEl`）；8 色确定性调色板（≤8 存活窗优先不重色）；元素/关系/段窗各有独立同色虚线引导线 + 锚点同色高亮；新窗按 **18px 级联**（每 8 个循环）错开；`pointerdown` 置顶（`z-index` 递增）。
- **W7 跟随关系**：窗口打开位置=点击位置附近（+16/+12），**不做锚点跟随重定位**；"跟随"体现在 `#insp-guides` 引导线：锚点=元素中心 / 整边弧长中点 / 段中点（`centers`/`segments`），窗口端=窗口最近边中点；**frame 窗例外：`anchorOf`/`shapeOf` 未覆盖 frame，frame 窗无引导线也无同色高亮**（`script-atoms.ts` 的 frame 窗仍可开）；**拖窗、画布缩放/平移时引导线实时更新，窗口本体留在屏幕坐标**。
- **W8 拖拽**：`.insp-head` 整条可拖（`button` 除外）；坐标系一律 offsetParent（`style.left/top` ↔ `clientX/Y` 换算，禁止混用 `getBoundingClientRect`）；**允许拖出容器（不钳制）**；拖拽/画布平移期间及释放后 **260ms** 内 `pointerSuppressed` → 不弹 hover、不响应点选（防误开/误关）。
- **W9 定位与"不遮挡"**：开窗 `clamp` 在父容器内（≥8px 边距）；宽 360px、`max-height:calc(100% - 24px)`、顶栏 38px 固定、主体独立滚动；窗口为浮层不占画布布局、可拖/可关/可钉住 → 实现的是**"面板不长期占位"**；**没有**几何避让（无自动翻边、不避让锚定对象、多窗按级联部分重叠）。
- **W10 生命周期**：窗口内容随文档/批注刷新重绘且保留钉住/表单展开态；关窗后 `.hl` 与引导线彻底清理；`ensureWinElListeners` 一次性绑根元素防"幽灵窗"；编辑态抑制 hover 预览（点击窗仍可打开以编辑）。
- **W11 多段边（R-038）**：运行时对 `.edge` 注入 `<path class="seg-hit" stroke-width=10 stroke=transparent>` 段热区；段窗 `data-segment`、标题"段 k/n"、不同段可同时开窗、可打开整条边窗，段批注 `target.segment` 随导出。
- **W12 颜色稳定（D-054）**：hover 窗关闭后 **400ms** 内同目标（kind/id/segment）重开复用上次颜色；边界振荡不关闭/不换色；色忆 10s TTL 清理。

### 1.3 数据结构

```js
wins: [{
  id: "w1", kind: "element"|"relation"|"frame", targetId: string,
  segment: number|null,                 // 段窗锚定段；null=整对象/整边
  color: string,                        // 8 色板；≤8 窗优先唯一
  state: "hover"|"clicked",             // 预览 / 点击保留
  pinned: boolean,                      // 会话内，不持久化
  formOpen: boolean, formScope: "edge"|"segment",
  el: HTMLElement,                      // 首窗=#inspector；其余 .cvn-win
  line: SVGLineElement|null,            // #insp-guides 内同色虚线
  closeTimer: number                    // hover 关闭计时
}]
hoverColorMemo: { "kind|id|seg": { color, ts } }   // 400ms 复用 / 10s TTL
// DOM 契约：data-win / data-kind / data-target / data-segment / data-color；
// 锚点投影：doc.anchors（角标）/ doc.centers（引导线）/ doc.segments（段热区与段中点）
```

### 1.4 移植约束

- **用户可感知（必须保留）**：W1–W9、W11、W12 的外在表现；窗口 HTML/CSS 契约（顶栏/钉子/关闭/主体滚动/引导线颜色/高亮）可直接沿用。
- **内部实现可换**：窗口渲染与事件绑定（当前是字符串 `innerHTML` + 一次性根监听 + `#inspector` 复用 hack）、与批注/编辑表单的耦合、z-index/级联策略都可重写为组件 + 事件委托。
- **必须防回归的历史坑**：①拖拽起手坐标跳变（D-030：offsetParent 统一）；②`pointerdown` 立即 `setPointerCapture` 吞掉 `click`（D-026）；③动态重渲染后 detached 元素误关窗（`isConnected` + `stopPropagation`）；④重复绑定导致"幽灵窗"复活；⑤hover 闪烁（D-054 状态机）。
- **需求语义待确认**：评估稿写"窗口跟随锚定对象"。若指"打开位置跟随点击/锚点"→现状满足；若指"画布平移/缩放时窗口跟着锚点走"→**现状不满足**（仅引导线跟随），需 M2 明确是否新增。

## 2. 正交自动布线（布局 + 折线路径）

### 2.1 代码位置

| 位置 | 内容 |
|---|---|
| `packages/layout/src/index.ts` | 布局主流程 `layout()`（破环→拓扑→最长路径分层→barycenter 层内排序→列/行坐标→端口分配→边路由）；路由函数 `route` / `routePorts` / `routeAbove` / `routeAbovePorts` / `clearPath` / `dedupe` / `sideNormal` / `segmentMidpoint`；常量 `ROUTE_STUB=20`、`ROUTE_MARGIN=12`；`EdgeGeom`/`LayoutResult` 类型 |
| `packages/layout/src/sequence.ts` | 序列图专用布局 `layoutSequence`（参与者列 + 消息行） |
| `packages/layout/src/swimlane.ts` | 泳道覆盖层 `layoutSwimlanes`（frame.axis/order 驱动列/行，覆盖 rank 布局坐标） |
| `packages/render/src/index.ts` | SVG 输出：`pointsToPath`（M/L 折线）、箭头 `marker-end`（`cvn-arrow`，`orient=auto-start-reverse`）、边两层 path（10px 透明命中 + 可见线）、`edgeCrossings`/`solidJoinPoints`（空心/实心交点圆）、`placeLabels`（标签贴线避让）、`renderSequenceSvg`、junction 特化（节点中心直连直线） |
| 测试基线 | `layout.test.ts`（32 条：分层/正交/stub/端口扩框/长边通道/避障/车道/段几何）、`golden.test.ts` + `__golden__`（15 张黄金 SVG）、`render.test.ts`（穿框/重叠断言） |

### 2.2 行为清单（现状实测，可验收）

- **R1 横平竖直**：每条边是水平/垂直折线（`M/L` 连接），所有拐点 90°；无曲线、无斜线（junction/序列/contact 特例除外，见 R12）。
- **R2 自动分层排布**：DFS 标记回边破环 → Kahn 拓扑 → 最长路径定层；层内顺序由 barycenter 优化（减少交叉，`optimizeColumns`/`crossingCount`）；默认节点 190×74、层距 110、层内距 46、padding 28；方向 `RIGHT/LEFT/DOWN/UP`；`parent` 约束 child 至少深一层；pins 覆盖坐标；输出确定性（同输入逐字节一致）。
- **R3 端口分配**：边从节点框边引出，按目标方位选 `left/right/top/bottom`；同侧端口按"对端中心"排序（减少交叉）、`PORT_GAP=16` 等距排布；端口数超过侧边长度时**自动扩框**（保持中心），扩框后同列/行顺向压紧避免重叠（pins 不参与压紧）。
- **R4 短引线**：端口先沿法线走 `ROUTE_STUB=20px` 再拐弯，避免沿框边平行接入；首末段必须垂直于所接框边（测试断言 ≥18px）。
- **R5 短边**（相邻层，span=1）：端口 stub → 正交中线（`mid` = 两 stub 中点 + lane×14）→ 目标 stub，通常 4–6 点；平行边以 lane 错开（短边 lane 间距换算 14px，实测车道间隔 8–10px）。
- **R6 长边**（跨层 >1）：端口 → 间隙 lane 竖段 → **顶部通道**（横向布局）/左侧通道（纵向布局）→ 目标侧 lane → 目标端口，**6 点折线**；通道在节点带之外、lane 落在列/行间隙，**不穿中间层节点**；通道间距 10px（`CHANNEL_STEP`），`labelSegment` 指定通道段挂标签。
- **R7 避障**：短边中间线段用扩展矩形（`clearPath`，margin 12px，2 pass）把压到无关框的段整体移到框外；长边靠"列/行间隙 + 通道带"天然不穿框。**不是通用正交寻路**（不处理两框夹击等极端，仍以启发式为主）。
- **R8 箭头与命中**：`marker-end` 箭头指向目标；每条边两条 `<path>`（10px 透明描边负责点选/hover，可见描边带颜色/线型/箭头）；段热区由浏览器端按 `segments.points` 注入。
- **R9 交叉表达**：几何穿越 → 空心圆点（`crossing-hollow`）；某边端点落在另一边上（T 型真实汇入）→ 实心圆点（`crossing-solid`）；不画跳线弧；节点内/端口附近的交点不计。
- **R10 标签**：标签只画文字（无胶囊）+ 白描边 halo，候选点沿边路径滑动，避让节点、已放标签、别的边线，候选耗尽按环扩张；段级批注 badge 画在段中点上方。
- **R11 确定性**：布局/渲染输出可逐字节复现；15 张黄金 SVG + "两次调用逐字节一致"测试守护。
- **R12 特例边界**：`node_style: junction` → 边为节点中心直连**直线**（非正交）；`representation: contact` → 贴条标记（非折线）；`sequence@1` → `layoutSequence` + 横向直线消息；泳道 → `layoutSwimlanes` 覆盖节点坐标（布线仍走 rank 侧/间隙逻辑）。这些不承诺 R1/R5/R6 的严格正交。

### 2.3 数据结构

```ts
Rect {x,y,w,h}; Point {x,y}
EdgeGeom { id, from, to, points: Point[],
  segmentCount := points.length-1,          // 段级批注合法下标 [0, segmentCount)
  lane: number,                             // 平行边车道号（标签/间距）
  labelSegment?: [i,j] }                    // 长边标签附着段
LayoutResult { nodes: Record<id, Rect>, edges: EdgeGeom[], width, height, ranks }
// 内嵌到查看器 JSON：anchors（角标锚点）/ centers（引导线锚点）/
// segments{id:{points, segmentCount}}（段热区+段锚点）/ positions（pins）/ crossings / legend
// 渲染契约：<g class="edge" data-id> 内含透明 10px path + 可见 path(marker-end)；<g class="node" data-id>
```

### 2.4 移植约束

- **必须保留（用户可感知）**：R1–R11（R7 避障同样必须保留，但允许换实现） 的**视觉与语义结果**；坐标像素值不是契约，**视觉不变量**才是（横平竖直/不穿框/端口分散/箭头指向/标签可读/确定性）。
- **可直接搬**：`packages/layout/src` 整体是纯函数（无 DOM、确定性、32 条测试），新前端可直接依赖或原样复制；`pointsToPath`/箭头/交点圆/`placeLabels`/`segmentMidpoint` 逻辑可复用。
- **必须重写/升级**：`clearPath` 启发式 → 可换真正正交避障（网格/可见性图 A*，但**必须保持横平竖直 + 不穿框 + 确定性**）；HTML/SVG 字符串拼装 → 组件化 DOM；junction/sequence/contact 特例收敛为 renderer 策略；通道/车道/标签分配拆独立模块。
- **已知风险**：换布线算法会改变 15 张黄金 SVG（需重建黄金 + 人工看 diff）；段级批注 `segment` 下标依赖 `points` 形状，布局一变段号漂移（D-053 已登记 P1）；需新增"全量正交/不穿框/交叉数"不变量测试替代逐字节黄金。

## 3. 结论：必须原样保留（可验收）清单与重写建议

### 3.1 必须原样保留的行为（24 条，均可按测试/截图验收）

- **悬浮窗 12 条**：W1 悬停即时开+120ms 关、W2 hover 瞬态收敛、W3 点击保留+多窗并存、W4 空白只关未钉住、W5 钉住两态/切图复位、W6 多窗颜色+引导线+级联、W7 引导线锚点与实时更新、W8 标题栏拖拽（无跳变/不钳制）+指针封印、W9 定位夹取+主体滚动、W10 生命周期清理、W11 段热区/段窗、W12 颜色稳定。
- **正交布线 12 条**：R1 横平竖直、R2 分层+交叉最小化+确定性、R3 端口分配+扩框、R4 法线短引线、R5 短边折线+lane、R6 长边通道不穿层、R7 12px 避障、R8 箭头+10px 命中、R9 空心/实心交点、R10 贴线标签避让、R11 逐字节确定性、R12 特例边界说明。
- **验收方式**：①现有 `html.dom.test.ts` 窗口相关 26 条 + `viewer.verify.test.ts` 6 条 + `layout.test.ts` 32 条 + 15 张黄金可逐条移植为行为基线；②`scripts/interaction/run.mjs` L5.5 剧本（feature*.json）继续作为真实浏览器点击流程回归；③26 张示例图逐图检查连线正交/不穿框/标签可读；④`dist` 产物与新旧截图对比为人工看 diff。

### 3.2 可以重写的实现部分

- 窗口**渲染与事件层**（字符串 innerHTML、`#inspector` 主窗复用、IIFE 全局 `wins`、一次性根监听防幽灵）→ 组件/状态管理 + 事件委托。
- 窗口**布局策略**（级联/定位/不遮挡）→ 可重写为 anchor-aware 放置（翻边/避让锚点/多窗排布），但需保持 W9 的"可拖、可关、不越界、不永久占位"。
- 布线**算法与渲染拼装**（clearPath、通道分配、SVG 字符串、junction/sequence/contact 分支）→ 独立模块 + 正交避障算法，保持 §2.4 视觉不变量。
- 与批注/编辑表单的耦合（窗口内容混合批注表单/编辑表单）→ 新设计已决定其余功能重建，窗口只保留"壳 + 交互"。

### 3.3 复用/移植建议（可搬 vs 要重写）

| 资产 | 建议 | 说明 |
|---|---|---|
| `packages/layout/src/*`（layout/routePorts/clearPath/dedupe/segmentMidpoint/sequence/swimlane + 常量） | **直接搬/依赖** | 纯函数、确定性、32 条测试；`clearPath` 可后续替换实现但接口保持不变 |
| 窗口状态机规则/常量（HOVER_CLOSE_MS=120、SUPPRESS_AFTER_DRAG_MS=260、8 色板、18px 级联、+16/+12 偏移） | **搬语义** | 用户可感知节奏与外观，数值建议原样保留 |
| `viewer.css.ts` 的 `.cvn-win/.insp-head/.pin-btn/#insp-guides` | **直接搬** | 结构/尺寸/两态钉住样式可复用 |
| `html.ts` 的 `centers`/`relationSegments`/`polylineMidpoint` 投影 | **直接搬** | 引导线锚点、段热区依赖这些几何数据 |
| `html.dom.test.ts` 窗口 26 条 + `layout.test.ts` 32 条 | **搬为行为基线** | 新前端改写成对应框架测试；保留"断言用户行为"而非内部实现 |
| `render/src/index.ts` 的 pointsToPath/箭头/交点圆/placeLabels | **可搬但要模块化** | 逻辑可复用；SVG 字符串拼装改组件化 |
| clearPath/通道分配/标签算法 | **重写** | 升级真正正交避障；必须保持横平竖直/不穿框/确定性 |
| junction/sequence/contact 特例 | **收敛重写** | 现为条件分支，建议作为 renderer/layout 策略；不纳入正交承诺 |
| 黄金 15 张 SVG | **重建基线** | 换实现必然 diff；用"不变量测试 + 人工看 diff"替代逐字节对比 |

### 3.4 缺口与风险（新前端需要决策/补测）

1. **跟随**：窗口本体不随画布平移/缩放移动（仅引导线跟随）→ 与评估稿"窗口跟随锚定对象"语义需确认（见 1.4）。
2. **不遮挡**：无自动避让锚点/多窗排布，仅级联+可拖+夹取 → 新前端建议实现 anchor-aware 摆放（翻边/贴边/自动避让），并保留可拖/可关。
3. **悬停开延迟**：现状开启无延迟、关闭 120ms；若新设计要"悬停延迟开"需明确（不能悄悄改节奏）。
4. **布线极端场景**：`clearPath` 是启发式（短边中段平移 2 pass），密集/两框夹击图仍可能交叉或穿框；正交承诺需用"26 图全量不穿框断言"验证，junction/sequence/contact 不在此承诺内。
5. **段号漂移**：换布线算法会改变 `points` 形状 → `annotation.target.segment` 语义漂移（D-053 P1），迁移期需处理旧批注。
6. **验收替代**：黄金逐字节对比在重写后失效；必须新增不变量测试（正交/不穿框/端口间距/确定性/交叉数）与真实浏览器剧本，避免"改对就完"。

### 3.5 建议的下一步（只读结论，供 Lead 排期）

- M1 前先产出「新前端模块划分 + 数据契约」设计（另一路调研/设计）；M1 先用**现布局库**出图做 26 图视觉对比（不重写布线也能先跑通），后期再替换 `clearPath` 为真正避障并重建黄金。
- M2 移植前先补齐“锚点感知摆放/多窗排布/跟随语义”3 个决策，再按 W1–W12 写真实浏览器剧本；M1/M2 均以 3.1 的 24 条为验收清单。
