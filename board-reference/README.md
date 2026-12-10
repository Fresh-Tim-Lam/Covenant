# board-reference — 飞书画板隔离参照实现（第一批）

> 独立参照实现，**与 Covenant 的 packages / scripts / docs / dist 完全隔离**。目的：按飞书开放平台 board-v1 数据模型复刻画板核心交互，先给用户看“理解是否正确”，不接入 Covenant 现有前端。
> 依据：飞书开放平台 board-v1 `overview` / `data-structure`（16 类节点、基础图形 50+、连线 14 种箭头、4 种走线、通用属性 x/y/width/height/angle/locked/z_index/text/style）。

## 打开方式

直接双击 `board-reference/index.html`（Chrome/Edge，`file://` 可用，零外部请求）。

也可构建单文件：

```bash
node board-reference/build-single.mjs
# 产物：board-reference/dist/board.html（79 KB，CSS/JS 全内联，可直接发给别人打开）
```

无需安装任何 npm 依赖；应用是 12 个经典脚本 + 1 个 CSS，无框架、无网络请求。

> 技术选择：页面运行时是零依赖纯 JavaScript（ES2020 classic scripts，双击即用），未引入 TS 构建链；若后续并入 Covenant 再迁 TS。`run-scenarios.mjs` 复用仓库已有的 `playwright-core`，只用于本地验收，不进入页面运行时。

## 已实现（第一批核心）

| 能力 | 说明 |
|---|---|
| 全屏画布 | 右侧工作区就是画布：点阵背景、无白卡片边界；顶部 52px 工作条 + 左侧 248px 工具/元素栏 |
| 视口 | 滚轮以指针为中心缩放 0.2–4；空格+拖拽 / 中键 / **右键拖拽**平移；右键未拖动仍弹菜单；100%/适合按钮 |
| 归属策略 | 顶栏「先占有 / 后来者」分段开关，当前项高亮；切换立即全量重算并重绘；`BR.data.settings.ownershipMode` / `setOwnershipMode()`，localStorage 持久化 |
| 选择 | 左键空白拖拽蓝色框选；Shift 加选；Esc 取消选中/退出放置；点空白取消 |
| 基础图形 7 种 | `rect` / `round_rect` / `ellipse` / `diamond` / `triangle` / `hexagon` / `star`（`composite_shape.type`） |
| 文字 / 便签 / 分区 | `text_shape`、`sticky_note`、`section`（真容器：parent_id + 相对坐标，移动跟随、删除级联；**归属策略可切换**：默认「先占有」时分区创建/移动/缩放只给无归属对象首次分配、已有归属不被抢；切「后来者」时对所有对象按面积占比重新判定、新分区可抢；**嵌套子分区与元素/画笔走完全相同的 settleContainer/settleAll 管线**，两种模式下拖动/缩放都实时改归属，未松手生效、无相交立即解除，坐标无跳变；首次分配占比差≥5% 归最大、<5% 可 z_index tie-break；分区可嵌套（最多 5 层、循环防护，多级坐标递归、拖父全后代跟随、拖子只子级跟随、删父级联）；两点式绘制，首点后显示对应预览并跟随鼠标） |
| 连线 | 点击-点击：选中元素/分区后点左侧连线工具即从该对象直接 pending（无选中则点第一次对象）；工具栏连线按钮同样等价第一次点击；点目标完成、点空白/Esc 取消且**彻底退出连线状态**；分区也可作起点/终点，端点落在分区边界；同一对象可建自环。每条线独立 `position` 0–1 锚点，端点落在形状/分区真实边界；四边锚点先沿法线外走 20px stub，末段与法线平行；所有走线只输出横平竖直 M/L，**禁止连续 180° 折返**；普通元素（形状/文字/便签/画笔）bbox 自动正交绕行（曾经连过线的元素同样避障），section 作为背景可穿；**允许水平×垂直交叉**（仅同向平行/共线受最小距离约束）；交叉点实时渲染：与任一线端点/拐点重合 → 实心圆点，纯路由穿越 → 空心圆点（屏幕固定 8px、pointer-events:none）；全局段冲突检测 + 10px 轨道偏移，任意两条线同向段**最小距离 ≥8px**；同边多线锚点按 ≥12px 像素间距分散；端点手柄可沿边拖动；14 种 `arrow_style` |
| 画笔 | 高亮笔 / 马克笔，拖拽生成 `paint.lines`；颜色/宽度写入节点；移动/缩放时线条相对坐标与包围框一致；与节点同层按 z_index 排序，可置顶/置底；可归属分区并随分区移动 |
| 节点编辑 | 拖动、四角 + 四边中点缩放（右/下改宽高、左/上改 x/y 且对边不动，最小 24px）、Delete 删除、锁定/解锁、置顶/置底、复制、双击或工具栏编辑文字 |
| 元素列表 | 按基础图形 / 文字便签 / 连线分区 / 画笔分组；搜索；点击选中；从类型列表选工具后**两次点击定对角**绘制，或拖拽到画布 |
| 悬浮工具栏 | hover 显示、点击固定、点空白/Esc 消失；分区点击空白/标题也选中并显示工具栏（编辑标题/连线/锁定/层级/复制/删除）；分区内元素优先；编辑/连线/复制/锁定/层级/删除（全部内联 SVG 图标） |
| 图标 | `icons.js` 集中定义 24×24 内联 SVG（stroke=currentColor、1.8、圆头）；覆盖悬浮工具栏、右键菜单、左侧列表、顶部工作条、HUD；按钮均带 aria-label，装饰图标 aria-hidden |
| 右键菜单 | 空白：粘贴/全选/适合视图/网格；元素：编辑/复制/锁定/置顶/置底/删除；连线：箭头样式/走线/删除；支持子菜单、Esc/点外关闭、方向键/Enter |
| 数据 | localStorage 自动保存（`covenant.board-reference.v1`）；JSON 导入/导出；`window.BoardReference` 给 agent/人写入，见 [API.md](API.md) |
| 撤销/重做 | 粗粒度快照（拖动完成后 260ms 入栈）；Ctrl+Z / Ctrl+Shift+Z；最多 40 步 |

## 数据模型

顶层：

```json
{
  "version": "covenant/board-reference/v1",
  "whiteboard": { "id": "wb_reference_001", "title": "飞书画板参照", "theme": 1 },
  "nodes": []
}
```

节点基础属性与 board-v1 对齐：`id/type/parent_id/x/y/width/height/angle/locked/z_index/text/style`；专属属性 `composite_shape/connector/section/paint/sticky_note`。完整字段、各类型示例与写入 API 见 [API.md](API.md)。

## 场景剧本（真实 Edge）

`scenarios/*.json` 是 53 条演员/目标/步骤/肉眼期望/证据齐全的场景；`run-scenarios.mjs` 用 Edge headless 逐步执行并截图：

```bash
node board-reference/run-scenarios.mjs            # 53/53 pass
node board-reference/run-scenarios.mjs --only S4  # 单场景
node board-reference/run-scenarios.mjs --out board-reference/.tmp-evidence # 临时证据，不覆盖 evidence/
```

结果：**53/53 passed**，截图与机器报告在 `board-reference/evidence/`（`report.json` 含每步耗时、pageErrors、断言结果）。

| ID | 场景 | 流类型 |
|---|---|---|
| S1 | 铺满视口的画板外壳 | 正常 |
| S2 | 从类型列表两点式放置 7 图形+文字+便签+分区 | 正常 |
| S3 | 拖动与四角缩放节点 | 正常 |
| S4 | 连接点拖拽不再直接建线（旧路径禁用） | 异常 |
| S5 | 编辑文字与便签内容 | 正常 |
| S6 | 马克笔手绘批注 | 正常 |
| S7 | 锁定节点阻止删除/拖动 | 异常 |
| S8 | 缩放、框选、刷新持久化 | 边界 |
| S9 | 分区真容器：拖动跟随 + 删除级联 | 正常 |
| S10 | 选中元素后 hover 容器不抢工具栏 + 画笔 lines 跟随 | 正常 |
| S11 | 右键菜单：空白/元素/连线 + 子菜单 + Esc | 正常 |
| S12 | 元素/连线右键菜单键盘导航（箭头键/Enter/Esc/←） | 正常 |
| S13 | 点击-点击连线：实时正交路由 + 目标吸附高亮 | 正常 |
| S14 | 元素工具栏连线按钮与动作顺序 | 正常 |
| S15 | 两点式分区绘制状态机（armed→firstCorner→done） | 正常 |
| S16 | 独立锚点、12px 错开、端点拖动、随元素移动/缩放 | 正常 |
| S17 | 点击-点击连线状态机（空白无视/取消/完成） | 正常 |
| S18 | 取消彻底退出 + 工具栏连线入口 + 内联 SVG 图标 | 正常 |
| S19 | 非矩形形状锚点落在图形边界（bbox→形状边界射线求交） | 正常 |
| S20 | 四方向垂直插入 stub + 四种走线 | 正常 |
| S21 | 同对元素三线路径不重合、10px 平行偏移 | 正常 |
| S22 | 左侧连线工具一点即开始（选中元素直接 pending） | 正常 |
| S23 | 所有连线横平竖直（仅 M/L，无 C/Q） | 正常 |
| S24 | 全局段冲突偏移，任意两线任意段不共线重叠 | 正常 |
| S25 | 自环连线：同元素绕出环绕，不穿过自身 | 正常 |
| S26 | 路由绕过障碍元素 bbox，保持横平竖直 | 正常 |
| S27 | 置顶/置底图标：层叠方块+上/下箭头 | 正常 |
| S28 | 元素拖出分区解除归属 / 拖回或拖入改归属 | 正常 |
| S29 | 分区创建首点无矩形预览，仅角点标记 | 正常 |
| S30 | 重叠分区按面积占比归属 + <5% 差取 z_index 最上 | 正常 |
| S31 | 所有类型两点式绘制 + 首点后预览 | 正常 |
| S32 | 两点式预览跟随、反向拖与 Esc/右键取消 | 正常 |
| S33 | 实时归属：拖拽中即解除/改归属，松手保持 | 正常 |
| S34 | 分区绘制只给无归属元素首次分配（先占有保持） | 正常 |
| S35 | 右键拖拽平移画布 + 右键点击三上下文菜单 | 正常 |
| S36 | 先占有不抢：B/C 完全包住仍归 A，删 A 后 D 首次分配 | 正常 |
| S37 | 主动拖动元素改归属：A→B→无→A | 正常 |
| S38 | 置顶/置底真实改变节点/画笔覆盖顺序，分区保持底层 | 正常 |
| S39 | 画笔参与分区归属：跟随/拖出/首次分配/不抢 | 正常 |
| S40 | 分区嵌套：多级跟随、拖子独立、拖出归父、5 层限制 | 正常 |
| S41 | 归属策略开关：先占有 / 后来者，切换即时重算并持久化 | 正常 |
| S42 | 连线避障：普通元素不可穿、section 可穿；拖拽/自环/预览都不穿 | 正常 |
| S43 | 分区支持连线：分区→元素、元素→分区、分区→分区、移动跟随 | 正常 |
| S44 | 不同连线任意段最小距离 ≥8px | 正常 |
| S45 | 同元素 4 线密集锚点按像素间距分散 | 正常 |
| S46 | 连线禁止 180° 折返（含预览） | 正常 |
| S47 | 点分区选中显示工具栏、编辑标题、元素优先 | 正常 |
| S48 | 嵌套子分区复用归属开关：first 不抢 / later 抢 / 刷新保持 | 正常 |
| S49 | 拖子分区实时解除/改归、坐标不跳、拖父跟随、无环 | 正常 |
| S50 | 选中框四边中点缩放手柄：8 手柄、单维缩放、最小 24、分区/画笔 | 正常 |
| S51 | 允许 X 型交叉，纯穿过的交点画空心圆点 | 正常 |
| S52 | T 型/端点相接交点画实心圆点 | 正常 |
| S53 | 交叉仍不穿元素/不共线/无折返，缩放后标记跟随 | 正常 |

> 真实浏览器剧本已绿，但**手感/视觉审美仍需用户 L6 人验**；jsdom 不参与本参照实现。

## 与飞书的差异 / 待确认

- 只实现第一批核心节点；16 类中的 table/group/mind_map/life_line 等尚未实现。
- 14 种箭头按 board-v1 名称渲染为 SVG marker，部分稀有箭头（exact/zero or multi 等）是近似绘制。
- 方向键/空格/框选、连接点吸附等具体手感按 Feishu 画板常识实现；官方 API 文档未定义的交互见 [OPEN-QUESTIONS.md](OPEN-QUESTIONS.md)。
- 无实时协作/多人光标；数据仅本地 localStorage + JSON。
- 无网格吸附、组合、表格、图片、SVG、思维导图（留待第二批）。

## 文件

- `index.html` / `style.css`：壳 + 全屏画布视觉
- `data.js`：board-v1 节点模型、示例、localStorage、导入导出
- `icons.js`：集中定义 24×24 内联 SVG 图标（currentColor、aria-hidden）
- `anchor.js`：连线独立锚点（边 0–1、最近边、12px 错开）
- `route.js` / `preview.js`：法线 stub、纯正交路由、自环、绕障、全局段冲突偏移与拖拽预览
- `connector-tool.js`：点击-点击连线状态机、实时吸附、端点拖动
- `section-tool.js`：所有放置元素共用的两点式状态机、首点后预览跟随、Esc/右键取消
- `render.js`：SVG 渲染（分区底层 + 节点/画笔统一 z 层 + 连线 + 选中框/连接点）
- `canvas.js`：视口、缩放平移、框选、拖拽、缩放、画笔、快捷键
- `ui.js`：类型/元素列表、悬浮工具栏（编辑/连线/复制/锁定/层级/删除）、文字编辑、导入导出
- `app.js`：启动、全局 API、撤销/重做
- `API.md`：节点 JSON + `window.BoardReference` 写入接口
- `scenarios/` + `run-scenarios.mjs`：53 条真实浏览器场景
- `evidence/`：截图与 `report.json`
- `build-single.mjs`：一键内联单文件
