# 前端视觉系统设计 v1（Frontend Visual Design）

> **状态**：设计稿（2026-12-09），**不改代码/schema**。依据 [frontend-architecture-v1.md](frontend-architecture-v1.md)（`packages/web` 模块与样式归属）、[frontend-rewrite-assessment.md](frontend-rewrite-assessment.md)（用户"UI 太丑"诉求），以及 **Modern Web Guidance** 的 `color` / `natural-interactions` / `content-first-noise-reduction` / `visual-effects` / `card` 指南（2026-12-03 版本检索）。
> **范围**：`packages/web` 的壳/侧栏/画布 HUD/悬浮窗/编辑器/批注/图例/对话框视觉；静态 SVG 的 build 期主题（`packages/render` 的 THEME）**本轮冻结**，只做 token 映射，不改渲染输出。
> **目标**：让 UI 从"逐处拍脑袋"变成"令牌 → 组件 → 布局 → 动效"的体系；不破坏单文件/CSP/无外部请求/27 图/golden/761 项测试（任务口径）。

## 1. 问题诊断（证据优先）

| # | 现状问题 | 证据（当前源码） | 后果 |
|---|---|---|---|
| D1 | **样式没有单一来源**：至少 7 处样式块分散 | `app/app.css`；`shell/renderShell.ts` 的 `DEFAULT_CSS` 与 app.css 重复且已漂移（`.views-doc` padding 6px vs 5px）；`app/canvas-ui.ts`、`app/windows/view.ts`、`app/editor/form.ts`、`app/annotations.ts`、`app/legend.ts` 各自往 `<head>` 注入 `<style>` | 改一处漏一处；主题/暗色无法统一 |
| D2 | **颜色散乱**：无 token | `packages/web/src` 非测试源码 **91 处 hex、21 个不同值**；正文 `#0f172a`（17.85:1）尚可，但 `#94a3b8` on white **2.56:1**、`#cbd5e1` **1.48:1**、`#e2e8f0` **1.23:1** 被用于图标/边框/分隔 | 控件边界与次要文字不达 WCAG 3:1/4.5:1；观感"灰蒙蒙" |
| D3 | **字体无层级** | 非测试源码出现 5 个字号（11/12/13/14/18），3 种字体栈（`system-ui`、`-apple-system…`、`ui-monospace`）；行高未声明 | 中英文混排跳跃；小字过小 |
| D4 | **间距无体系** | padding/margin/gap 共 10 种取值（0/2/3/4/5/6/7/8/10/12），无 4/8/16/24 节奏 | 拥挤且不一致，视觉噪声大 |
| D5 | **圆角/阴影/层级随意** | 圆角 4/5/6/8/10；4 种阴影配方；z-index 10 档（8/20/30/60/70/75/100/200/210/220） | 层级关系不可预期，浮层互相压盖 |
| D6 | **状态只靠颜色** | `.views-doc.on` 仅背景+边框色；`.pin-btn.on` 仅底色；`.cvn-node-selected` 仅 outline 色；无图标/形状/文字（WCAG 1.4.1） | 色盲/低对比下无法分辨选中、钉住、错误 |
| D7 | **无交互反馈**：全仓非测试样式 **0 个 `:hover`/`:active`/`:focus-visible`**，也无 `prefers-*` 查询 | 按钮/行/滑块无悬停/按下反馈；键盘焦点不可见（WCAG 2.4.7） | 操作"像假的"；键盘用户不可用 |
| D8 | **固定浮层四角堆叠** | 编辑器条右上、批注按钮左下、画布条底部居中、图例右下，z-index 60–100 同时存在 | 无主次、遮挡画布；违反 content-first noise reduction |
| D9 | **画布没有"工作台"感** | `#app-main` 只有 `padding:12px`，SVG 直接铺白底；侧栏固定 250px、组标题 11px、激活行仅浅色 | 内容与工具没有层次，像"白纸贴图" |
| D10 | **同类组件两套实现** | 编辑对话框 420px vs 批注面板 440px、不同 padding/阴影/背景遮罩；无焦点陷阱/初始焦点；静态 SVG 主题（render THEME）与 CSS 主题各自为政 | 一致性差；"面板改了图没改" |

## 2. 设计原则

1. **内容优先**：画布是主角；固定 chrome（侧栏 + 顶部工作条 + HUD）合计 **≤12% 视口**；图例/批注/属性/导出等次级 UI 进 **popover/drawer**，不常驻。
2. **一套令牌**：样式只有一个来源（`styles/tokens.css` + 模块样式）；组件只消费 `var(--token)`，**禁止组件内 raw hex/px 魔法值**。
3. **状态不只颜色**：选中/钉住/错误/严重度用「颜色 + 图标/形状/文字/`aria-*`」组合；焦点环始终可见。
4. **反馈可感**：每个可交互控件有 hover / press / focus-visible 三态；动效只动 `transform/opacity`，150ms 量级，尊重 `prefers-reduced-motion`。
5. **轻量秩序**：用留白、字重、elevation 建立层级；边框只用于控件边界与必要分隔，不靠"处处 1px 边框"。
6. **渐进增强**：优先原生 `<dialog>`/popover/原生控件；不引 UI 库/CDN/网络字体，保持单文件 + CSP。

## 3. Design Tokens

**颜色（light 为主，全部通过对比度校验；`contrast` = 对白底/画布底）**

| Token | 值 | 用途 | 对比度 |
|---|---|---|---|
| `--color-bg-canvas` | `#f5f6f8` | 画布工作区 | — |
| `--color-bg-surface` | `#ffffff` | 面板/窗口/卡片 | — |
| `--color-bg-subtle` | `#eef1f5` | hover/表头/分组底 | — |
| `--color-bg-selected` | `#e8efff` | 选中底 | — |
| `--color-text` | `#0f172a` | 正文/标题 | 16.5:1（画布底） |
| `--color-text-secondary` | `#475569` | 次级文字 | 6.69:1（subtle） |
| `--color-text-tertiary` | `#5f6b7a` | 元信息（≥12px） | 5.02:1（画布底） |
| `--color-text-disabled` | `#94a3b8` | 仅禁用态 | 2.56:1（禁用豁免） |
| `--color-border-subtle` | `#d7dde6` | 装饰分隔（非控件边界） | — |
| `--color-border-control` | `#7b8798` | 输入框/按钮边界 | 3.37:1（画布底）≥3:1 |
| `--color-accent` | `#2563eb` | 主行动/焦点 | 5.17:1 |
| `--color-accent-hover` | `#1d4ed8` | 主行动 hover | 6.70:1 |
| `--color-accent-soft` | `#e8efff` | 选中/highlight 底 | — |
| `--color-danger` | `#b91c1c` | 错误/删除 | 6.47:1 |
| `--color-danger-soft` | `#fdecec` | 错误底 | — |
| `--color-success` | `#15803d` | 成功/已核验 | 5.02:1 |
| `--color-warning` | `#a16207` | 警告 | 4.92:1 |
| `--color-contact` | `#7c3aed` | contact/特殊关系 | 5.70:1 |
| `--color-focus-ring` | `0 0 0 3px rgba(37,99,235,.35)` | 焦点环（叠加在 outline 上） | 非文本 ≥3:1 |

- **状态非颜色**：选中行 = 左侧 2px accent 条 + 加粗 + `aria-current`；钉住 = 实心图钉图标 + `aria-pressed`；错误 = 图标 + 文案；严重度 = 图标 + 文本（角标数字本身也是非颜色信号）。
- **dark 策略（v0 只交付 light）**：定义 `--color-*-dark` 令牌占位 + `color-scheme: light dark`；dark 通过 `@media (prefers-color-scheme: dark)` 映射，**禁止用 filter invert**；静态 SVG 需 render 主题变体（另案，不在本轮）。同时准备 `@media (forced-colors: active)` 回退：控件边界改用 `outline`/系统色关键字（`CanvasText`/`ButtonText`），不依赖 box-shadow 表达边界。
- **对比度规则**：正文 ≥4.5:1；大字（≥24px 或 ≥18.66px bold）≥3:1；非文本控件边界/状态 ≥3:1（WCAG 1.4.3/1.4.11）。

**间距（4-8-16-24 体系）**：`--space-1:4 / -2:8 / -3:16 / -4:24 / -5:32 / -6:48`；面板内 16，区块间 24，控件内 4/8，行高 32/36。

**圆角**：`--radius-sm:6px`（按钮/输入/行）、`--radius-md:8px`（卡片/图例）、`--radius-lg:12px`（对话框/抽屉）、`--radius-pill:999px`（角标/徽章）。

**阴影（elevation）**：`--elev-1: 0 1px 2px rgba(15,23,42,.06), 0 1px 3px rgba(15,23,42,.10)`（卡片/图例）；`--elev-2: 0 4px 16px rgba(15,23,42,.10), 0 1px 3px rgba(15,23,42,.08)`（悬浮窗/popover）；`--elev-3: 0 16px 48px rgba(15,23,42,.18)`（dialog/drawer）；焦点环单独 token。

**字号（一个字体栈）**：`--font-sans: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif`；scale `12 / 13 / 14 / 16 / 20`，行高 `1.4 / 1.5`，字重 `400 / 500 / 600`；`ui-monospace` 仅用于路径/代码；**不引入第二套展示字体**。

**层级（z-index token）**：`--z-canvas:0 / --z-selection:15 / --z-window:30 / --z-popover:40 / --z-modal:50 / --z-toast:60`（替换现有 10 档散值）。

**尺寸**：侧栏 248px、顶部工作条 44px、画布 HUD 40px、控件高 32/36px、命中区 ≥40px、面板 padding 16/24、画布内容边距 24。

## 4. 关键组件视觉稿（结构 + 可实施 CSS 要点）

| 组件 | 结构与视觉 |
|---|---|
| **左侧文档列表** | `<nav aria-label="架构图">` 内按组 `<section>`：组标题 12/600 `text-tertiary`，上下留 16；行是 `<button>` 高 32、圆角 sm、左右 padding 8/12；hover `bg-subtle`；选中 `bg-selected` + 左 2px accent 条 + `aria-current="page"`；行内可选计数 chip；`:focus-visible` 焦点环；文字溢出省略用 title 提示。 |
| **顶部工作条** | 44px、`bg-surface`、下方 1px `border-subtle`：左文档标题（14/600）+ 分组/rev（12 tertiary）；中间分段控件「浏览 / 编辑」（图标+文字+`aria-pressed`，选中 `bg-selected` + accent 文字，不只靠颜色）；右侧「导出补丁」主按钮（accent，白字 5.17:1）+「更多」→ popover（保存/重置/快捷键）；pending 计数 chip = 圆点 + 数字。固定 chrome 合计 ≤12%。 |
| **画布 HUD（浮动）** | 非全宽、底部居中 40px 浮层：`[−]` 滑杆 `[%]` `[+]` `分开` `[适合内容]` `[100%]` `[自动整理]`；按钮 28px ghost，hover/subtle、press scale .98、focus 环；滑杆用原生 `input[type=range]` 并按 `brand-consistent-forms` 思路只改色；窄屏把次级按钮收进「⋯」popover。 |
| **图例** | 右下卡片 240 宽、`elev-1`、radius md；标题 12/600 + 折叠 chevron（图标，非颜色）；条目 24 高、icon 22、文字 12；默认宽屏展开、窄屏折叠；滚动区独立。 |
| **批注角标** | 18px 圆、数字 10/700、白描边 2px；填充取最高 severity 色，但**数字是主要非颜色信号**；hover scale 1.08/120ms；可聚焦（tabindex）并显示焦点环；命中区扩到 28px。 |
| **对话框 / popover** | 优先原生 `<dialog>`/popover：dialog `min(440px, calc(100vw - 32px))`、radius lg、`elev-3`、遮罩 `rgba(15,23,42,.32)`；header 48（14/600）、body padding 16、footer 16 gap；初始焦点在首个输入，Esc 关闭，关闭后焦点还给触发元素；打开动画 scale .98→1 + opacity 150ms（从触发元素方向）；非破坏性操作（新建批注/图例）优先 popover 而非 modal。 |
| **按钮 / 输入** | 高 32（紧凑 28/表单 36），radius sm，`border-control` ≥3:1；hover `bg-subtle`、active scale .98、focus 环；主按钮 accent + 白字；危险按钮 danger 文字/hover soft；`disabled` 用 opacity .45 + `cursor:not-allowed`；输入错误 = danger 边框 + 图标 + 文案（不只颜色）。 |
| **悬浮窗** | radius md、`elev-2`、header 40（12/600）、正文 13/1.5；色点 8px + 标题（颜色只做辅助）；操作按钮 24 图标按钮，hover 底、focus 环；钉住按钮用图标填充/空心 + `aria-pressed` 双信号；窗口 hover 加 1px accent-soft 边（不改变尺寸）。 |
| **批注/证据列表** | 卡片 radius sm、`border-subtle`、padding 12；severity chip 用 icon+文字+底色；证据行 monospace 11、可复制按钮；空状态文案居中、12 tertiary。 |

## 5. 视觉层次与留白

- **三层空间**：`canvas`（`bg-canvas`，可叠极淡点阵网格，用 CSS `radial-gradient` 且对比度 < 1.2，避免干扰）→ `surface`（侧栏/顶栏/HUD/窗口，白底 + border-subtle + elev-1/2）→ `overlay`（popover/dialog，elev-2/3 + 遮罩）。层级靠 elevation 与 z-token，不靠边框颜色深浅。
- **留白节奏**：画布内容四周 24；面板内 16；区块间 24；控件间 8；文字行高 1.5。侧栏条目之间 2–4，组之间 16。
- **字重/字号建秩序**：标题 14/600、正文 13–14/400、元信息 12/400 tertiary、组标题 12/600；避免全大写/全加粗；中文不用 letter-spacing 拉字。
- **分隔**：优先 8/16 留白或 1px `border-subtle`；同一屏最多两类分隔线；控件边界用 `border-control`（3:1），不用装饰线伪装。
- **命中与可读**：可点击目标视觉 32、命中 40；正文 measure 60–72ch；滚动条用 `browser-ui-theming` 的原生 `scrollbar-color`，不重造。
- **焦点**：所有可交互元素 `:focus-visible { outline:2px solid var(--color-accent); outline-offset:2px; box-shadow: var(--color-focus-ring) }`；不因鼠标点击显示焦点环。

## 6. 动效

- **令牌**：`--motion-fast:120ms`、`--motion-base:150ms`、`--motion-slow:200ms`、`--ease-standard:cubic-bezier(.2,0,0,1)`。
- **只动 `transform`/`opacity`**：hover 背景/阴影过渡 120ms；press `scale(.98)` 80–120ms；focus 立即出现（无动画）。
- **从触发元素展开**：popover/dialog `transform-origin` 指向触发点，`scale(.98→1) + opacity` 150ms；抽屉从右侧 `translateX(8px→0)` 200ms；悬浮窗打开 fade + 轻微 scale（150ms），关闭 120ms。
- **不制造布局动画**：宽度/高度/top/left 不参与过渡；图例折叠用 opacity/transform，不改文档流高度动画。
- **reduced-motion**：`@media (prefers-reduced-motion: reduce)` 把 duration 降到 0.01ms、禁用 transform 位移/缩放；保留即时状态变化与焦点。
- **直接操作不插动画**：画布平移/缩放/拖拽跟手，不加缓动。

## 7. 实施顺序与验收

| 阶段 | 内容 | 验收 |
|---|---|---|
| V0 令牌层 | 新增 `app/styles/tokens.css`；把 7 处样式块合并为一个样式入口 + 组件样式文件；**先只做变量替换，保持像素级现状**（截图基线） | `grep` 非 token 文件 0 个 raw hex；`pnpm test` 761 项不回归；27 图/golden 零 diff；截图对比基线 |
| V1 组件状态 | 按钮/输入/行/滑块补 hover/active/focus-visible；统一 radius/shadow/字阶；取消同类组件的两套实现 | 每个交互元素有 focus 样式（自动检查 + 人工 Tab）；对比度脚本：正文 ≥4.5、非文本 ≥3；DOM 测试覆盖 `aria-pressed`/`aria-current` |
| V2 壳与布局 | 顶部工作条 + 画布 HUD + 抽屉/popover；移除四角固定条；固定 chrome ≤12% 视口；侧栏组/选中态重做 | 真实浏览器量 `getBoundingClientRect` 验证 12%；L5.5 F1–F13 全绿；截图 diff 人工审 |
| V3 动效与适配 | 动效令牌、popover 展开、reduced-motion；dark/forced-colors token 脚手架 | `prefers-reduced-motion` 下无位移动画；forced-colors 下控件边界仍可见；`Test Files/Tests` 全绿 |
| V4 收尾 | 27 图 + 关键状态截图对比；组件清单核对；L6 用户点检 | 27 图无回归；截图与设计稿复核；用户确认 |

**硬约束**：不改静态 SVG 输出（golden 15 张零 diff）；如必须调整 render THEME，需单独 golden 更新 + Lead 批准 + 用户确认。样式只写 `packages/web`；render/layout/CLI 不动。

## 8. 反模式清单（DO NOT）

1. **不引第三方 UI 库 / 图标字体 / CDN / 网络字体**——破坏单文件与 CSP（`default-src 'none'`）。
2. **不只用颜色表状态**（选中/错误/严重度/钉住）——必须配图标/文字/`aria-*`（WCAG 1.4.1）。
3. **不移除焦点环**、不写 `outline:none` 无替代；焦点环不参与布局。
4. **不堆叠固定条/四角浮层**——固定 chrome >12% 或同时出现多个常驻条即不合格；次级 UI 进 popover/drawer。
5. **组件内不写 raw hex / px 魔法值**——只消费 token；新值先进 tokens 再使用。
6. **不用 1px 边框堆层级**——用留白、字重、elevation；装饰分隔不超过两类。
7. **不做布局位移型 hover**（border 宽度/padding 变化导致抖动）；选中用 outline/box-shadow，不挤布局。
8. **不提供 hover-only 操作**——键盘/触控可达；不隐藏滚动条、不覆盖原生滚动语义。
9. **不用 filter invert 做 dark**，不用装饰性玻璃拟态/渐变噪声掩盖层级问题（visual-effects 只用于有目的的网格/层次）。
10. **不为了"统一"重画静态 SVG 图**——图内主题与 UI 主题分开；图风格变更走独立设计/黄金审批。
