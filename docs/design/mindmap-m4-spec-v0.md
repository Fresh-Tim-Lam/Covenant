# 思维导图树 + 布局投影规范（M4）v0.1

> **状态**：v0.1 **已生效**（2026-12-13，用户裁决 Q1–Q7 全部按默认；Lead 2026-12-13 确认）。实现按 §6「R-01…R-24」逐条勾选交付。
> **用户裁决（2026-12-13，逐字结论）**：Q1 独立节点+parent_id 树边；Q2 默认根+2 分支；Q3 布局驱动禁手拖（改父/改序）；Q4 允许外部连线；Q5 collapsed 持久化；Q6 双击=编辑文本；Q7 平衡树按子树规模分配。
> **依据**：`docs/design/complex-node-gap-analysis-v0.md`（P1-4：mind_map 固定 4 分支硬编码）；飞书 board-v1 [数据结构](https://open.feishu.cn/document/docs/board-v1/data-structure.md)（`MindMapRoot.layout/type/line_style/up|down|left|right_children`、`MindMapNode.parent_id/type/z_index/layout_position/children`）；`atom-model-v0.md`（Node 树 + M4 布局投影）；现状读码 `board-reference/{data,render,canvas,context,ui}.js`。
> **范围**：M4 树数据模型、树编辑、7 种布局投影、分支渲染、快捷键/拖拽、与 M3 归属/外部连线的关系；**不含**：导图内富文本/图片节点、时序图 M4 复用（P1-5）、导图动画。
> **基线**：现有 mind_map 渲染为"根框+硬编码 4 分支"占位（`render.js::specialBody`），零数据字段；normalize 白名单不含 `mind_map_*`（导入即丢，同 table/image 教训）。M3 归属管线（`settleContainer`）会把任何 `parent_id` 节点吸进 Region/清父，**必须为导图树边加守卫**（R-04）。

## 0. 术语与常量

| 术语 | 定义 |
|---|---|
| 导图树 | 根 `mind_map` 节点 + 后代 `mind_map` 节点；边 = `node.parent_id`（树边） |
| M4 布局投影 | 由树结构 + 布局声明计算出每个节点坐标的纯函数（布局是唯一写坐标的路径） |
| 根 | `mind_map_root` 持有者（`type="mind_map"` 且 `parent_id` 为空或父非 mind_map） |
| 分支线 | 父→子连线，由布局投影生成，非 connector 节点 |
| 常量 | `X_GAP=64`（层间距）、`Y_GAP=18`（兄弟间距）、`NODE_PAD=10`、`ROOT_FS=15`、`NODE_FS=13`、`MAX_DEPTH=6`、`MAX_CHILDREN=50` |

## 1. 数据模型

### 1.1 结构（沿用官方字段名；树边用 `parent_id`）

```json
// 根节点 node.type="mind_map"
"mind_map_root": { "layout": "left_right", "type": "mind_map_round_rect", "line_style": "round_angle", "collapsed": false }
// 非根节点 node.type="mind_map"
"mind_map_node": { "parent_id": "父 mind_map 节点 id", "type": "mind_map_text",
                   "z_index": 0, "layout_position": "right", "collapsed": false }
```

| 项 | 规则 |
|---|---|
| 官方字段 | `MindMapRoot.layout`（7 枚举）、`type`（3 枚举：mind_map_text / mind_map_full_round_rect / mind_map_round_rect）、`line_style`（3 枚举：curve / right_angle / round_angle）；`MindMapNode.parent_id`（required）、`type`、`z_index`（兄弟顺序，小在前，缺省排队尾）、`layout_position`（up/down/left/right，仅一级子节点有效）、`children`（只读派生） |
| 本地扩展 | `collapsed`（bool，官方无折叠字段；Q5 持久化）；`children` 不落盘（由 `parent_id` 派生） |
| 与节点模型 | 根/子都是普通 `node`（x/y/width/height/z_index/text/style/locked）——选择/拖动/锁定/复制/删除/undo/导出全部复用现有链路；**不新增节点类型** |
| 树边语义 | `parent_id` 指向 `type="mind_map"` 的父节点 = **树边**；指向 `REGION_TYPES` = 归属边（M3）。两义由父类型判定（R-04） |
| 尺寸 | 节点由文本自适应：`width = textW(text, fs)+2*NODE_PAD`、`height = fs+2*NODE_PAD`（根 fs=ROOT_FS）；文本编辑后重算+重排 |
| 坐标 | 布局输出：子节点 `x/y` = **相对父节点**（与 `worldOf` 链一致，绝对坐标=链上求和）；根保持 world 坐标 |
| 创建 | 工具栏创建 `mind_map` → 建根（text="中心主题"、layout=left_right、type=mind_map_round_rect、line_style=round_angle）+ **默认 2 个一级子节点**（text="分支 1/2"、layout_position=right、z_index 0/1）并立即布局（Q2） |
| normalize | **白名单新增 `mind_map_root`/`mind_map_node`**（`normalizeMindMap`：枚举合法化、layout_position 仅一级生效、z_index 排序、collapsed 布尔、树边/环/深度校验；缺失字段补默认）；导入后**重算布局**（坐标以投影为准） |
| 导出/复制/undo | 导出原样保留（树边/枚举/collapsed）；复制根节点=整树深拷贝（id/parent 重映射，见 §2.5）；undo 一次操作一步（结构+布局坐标同快照） |

### 1.2 树不变量（`normalizeMindMap`）

| # | 不变量 | 动作 |
|---|---|---|
| T1 | 根唯一、`parent_id` 链无环、深度 ≤ `MAX_DEPTH` | 环断链为根；超深节点上移/拒绝新增 |
| T2 | 兄弟 `z_index` 唯一稳定，缺省追加队尾 | 去重+补序号 |
| T3 | `layout_position` 仅一级子节点有效（其它层级忽略） | 非一级置空 |
| T4 | 每节点子数 ≤ `MAX_CHILDREN` | 超出拒绝新增 + toast |
| T5 | 折叠节点的后代仍保留树边，但渲染/布局/命中全部跳过 | 由 `collapsed` 祖先判定 |
| T6 | 枚举值非法 → 回默认（layout=left_right、type=round_rect、line_style=round_angle） | clamp |
| T7 | `parent_id` 父必须是 `type="mind_map"` 且同树 | 非法→根化并 toast |

## 2. 树编辑（`BR.mindmap` 模块）

### 2.1 模块与调用链（沿用 table.js / payload.js 范式）

| 文件 | 落点 |
|---|---|
| `board-reference/mindmap.js`（新） | `BR.mindmap`：`isMindMap(n)`、`isRoot(n)`、`children(n)`、`initRoot(node)`、`normalize(node)`、`layout(rootId)`、`render(n,st)`、`addChild(id)`、`addSibling(id)`、`removeNode(id)`、`reparent(id,newParentId,index)`、`toggleCollapse(id)`、`setLayout(id,layout)`、`setType(id,type)`、`setLineStyle(id,style)`、`measure(n)` |
| `index.html` | `<script src="./mindmap.js">` 于 `data.js` 后、`render.js` 前 |
| `data.js` | `createNode` 对 `mind_map` 调 `initRoot`；`normalize` 白名单调 `normalize`；`remove` 级联（parent_id 链天然删子树，R-04 守卫） |
| `render.js` | `specialBody` 首部 `if (BR.mindmap && BR.mindmap.isMindMap(n)) return BR.mindmap.render(n, st)`；删除旧硬编码 4 分支；draw 增加 `#layer-branches`（节点层之下、connectors 之上）写分支线 |
| `canvas.js` | 双击/键盘/Tab/Enter/Delete/拖拽 reparent 路由到 `BR.mindmap` |
| `context.js` / `ui.js` | 右键菜单与属性窗导图分组 |

### 2.2 操作与数据变化（每次操作=一次 `data.update`/批量 + 一次 `layout` + 一次 `save`）

| 操作 | 入口 | 数据变化 |
|---|---|---|
| 添加子节点 | 选中节点 → `Tab` / 右键「添加子节点」/ 工具栏 | 新建 mind_map 节点（text="新分支"、parent_id=选中、z_index=末位、type 继承父或默认）→ 布局 → 选中新节点并进入文本编辑 |
| 添加兄弟 | `Enter` / 右键 | 新建节点挂在选中节点父下、z_index=选中+0.5（重排为整数）→ 布局 |
| 删除节点 | `Delete` / 右键 | 删除该节点及全部后代（M3 `remove` 级联已覆盖 parent_id 链）；若删根=删除整张导图（Q? 默认同删除节点，undo 恢复） |
| 修改文本 | 双击（Q6）/ `F2` | 复用 `#text-dialog` 编辑 `text.text` → `measure` 重算宽高 → 布局 |
| 拖拽改父/改序 | 拖节点到另一节点（目标高亮） | 松手：`reparent` 到目标末尾（或同级间隙→重排 z_index）；**防环/深度/子数上限**校验失败→回弹+toast；成功后重排+布局；坐标仍由布局决定 |
| 折叠/展开 | 节点折叠按钮（▸/▾，右侧）或右键 | `collapsed` 取反；后代不渲染/不命中/不参与布局；布局压缩 |
| 切换布局 | 属性窗/右键子菜单（7 种） | 根 `mind_map_root.layout` 变更 → 全树重排 |
| 切换节点类型/线型 | 属性窗 | 根 `type`/`line_style` 变更（3×3）；节点 `type` 变更（3 种）→ 重排 |

### 2.3 属性窗（根节点专属分组 `.mindmap-field`）

| 字段 | 内容 |
|---|---|
| 布局 | select：左右/上下/左树/右树/平衡树/水平时间线/垂直时间线（7 种，官方枚举） |
| 线条 | select：曲线/直角折线/圆角折线（3 种） |
| 节点样式 | select：文本/全圆角矩形/圆角矩形（3 种，作用于根；子节点在各自属性窗） |
| 只读 | 节点数/层级深度/折叠状态 |
| 保存 | 一次 `update` + 重排（取消零写入，沿用 S108 关闭规则） |

### 2.4 快捷键（`canvas.js::onKeyDown`，输入框聚焦时不触发）

| 键 | 行为 |
|---|---|
| `Tab` | 选中导图节点→添加子节点 |
| `Enter` | 添加兄弟节点 |
| `F2` / 双击 | 编辑文本（Q6） |
| `Delete` | 删除节点及子树（根=整张导图） |
| `←/→/↑/↓` | 在树中移动选中（按布局方向；P1 可选，Q7） |
| `Space` | 折叠/展开选中节点 |

### 2.5 复制/删除/undo 语义

- 复制根节点 = **整树复制**：递归 `children` 深拷贝、新 id、`parent_id`/`z_index`/`layout_position`/`collapsed` 重映射；整树偏移 (24,24)；复制子节点=该子树（含自身后代）。
- 删除=级联子树（M3 `remove` 已按 parent_id 递归 doomed；R-04 守卫避免误删 Region 成员）。
- 合成操作（批量新建+布局、reparent+重排）合并为一次 undo 步；布局坐标随快照一致。

## 3. 布局投影（M4）

### 3.1 7 种布局（官方枚举）+ 方向规则

| 布局 | 方向 | 一级子节点方向来源 | 子树生长 |
|---|---|---|---|
| `left_right` | 水平双向 | `layout_position`（left/right；缺省 right） | 子树沿各自方向逐层向外，兄弟垂直堆叠 |
| `up_down` | 垂直双向 | `layout_position`（up/down；缺省 down） | 子树沿上/下逐层生长，兄弟水平堆叠 |
| `tree_left` | 单向左 | 全部按 left | 逐层向左，兄弟垂直堆叠 |
| `tree_right` | 单向 right | 全部按 right | 逐层向右 |
| `tree_balance` | 左右交替 | 一级按子树规模平衡分配（左/右各半，Q7 备选：严格交替） | 左右各自逐层向外 |
| `horizontal_time_line` | 水平链 | 全部按 right | 每个节点接前一节点右侧（线性链，不堆叠） |
| `vertical_time_line` | 垂直链 | 全部按 down | 每个节点接前一节点下方（线性链） |

### 3.2 布局算法（纯函数 `layout(rootId)`，不读写数据以外的副作用）

1. 递归计算每个可见子树的**主轴尺寸**（方向深度）与**副轴尺寸**（兄弟堆叠厚度）：
   - 叶子：主轴 0、副轴 = 节点高（水平布局）/宽（垂直布局）。
   - 父：主轴 = max(子主轴)+1；副轴 = max(节点自身厚度, Σ子副轴 + (n−1)*`Y_GAP`)。
2. 第一次遍历算 extent；第二次遍历分配坐标：父居中对齐子区间（双向布局把子按 left/right 或 up/down 分两组，分别堆叠），层间偏移 `X_GAP`（水平）或 `Y_GAP`（垂直）。
3. 根节点保持当前 world 坐标（用户拖动根=整树平移，子树坐标相对父仍不变，无需重排）；子节点坐标 = 父相对坐标 + 层偏移（按方向取正负）。
4. 时间线布局：链式步长 = 节点主轴尺寸 + `X_GAP`（水平）/`Y_GAP`（垂直），无兄弟堆叠。
5. 节点尺寸由 `measure` 提供（文本自适应），布局不改变文本。
6. 复杂度 O(n)；节点数上限 500（超出 toast 拒绝新增）。

### 3.3 分支线与渲染

| 项 | 规则 |
|---|---|
| 分支层 | `render.mount` 模板新增 `<g id="layer-branches">`（位于 sections 后、connectors/nodes 之前）；`draw` 计算全部可见树的分支 path |
| 曲线 | `curve`：父右侧中点到子左侧中点的三次贝塞尔（水平布局；垂直布局换轴） |
| 直角 | `right_angle`：两段折线（先主轴后副轴） |
| 圆角折线 | `round_angle`：直角折线 + 转角半径 8 的圆弧 |
| 节点 | `mind_map_text`：无框仅文字；`mind_map_full_round_rect`：胶囊框；`mind_map_round_rect`：圆角矩形（rx=8）；根加粗 `ROOT_FS`；选中/锁定/端口沿用通用链路 |
| DOM | 分支 `path.mindmap-branch[data-parent][data-child]`，`pointer-events:none`；节点仍为 `.node[data-node-id]`（命中/拖动/选择不变） |
| 折叠按钮 | 有子节点时在节点右侧画 `.mindmap-collapse`（▸/▾，命中优先于节点拖动），`pointer-events:all` |
| 缩放/旋转 | 全部在 world 坐标，随画布缩放；旋转按节点 angle（根旋转只影响根自身，布局投影用轴对齐方向；Q? 默认忽略旋转对布局影响） |

### 3.4 自动布局触发

创建/添加/删除/改文本/改父/改序/切换布局或节点类型/折叠/导入/属性窗确定——**任何结构或尺寸变化后立即重排一次**（一次写入 x/y；不提供"手动重排"按钮）。渲染层只读坐标，不再二次计算（与 M1 表格一致）。

## 4. 与现有链路的关系

| 场景 | 规则 |
|---|---|
| M3 归属（group/section） | **树边不参与 Region 归属**：`settleContainer` 跳过"父为 mind_map"的节点（不吸/不清父）；导图根可被 group/section 正常归属；子节点不因拖动被吸走（R-04） |
| 外部连线 | 允许连到任意导图节点（锚节点边界，复用 v0.4 锚点/seg_ref）；连线不参与布局（随节点移动） |
| 选择/拖动 | 子节点可单独选中/锁定/删除；拖动=改父/改序（Q3 布局驱动，不产生自由坐标） |
| 层级 z | 节点自身 `z_index` 用于渲染顺序；兄弟顺序另用 `mind_map_node.z_index`（布局顺序），两者解耦 |
| 分区/分组裁剪 | 导图整体可落 section/group；成员渲染层级按现有规则 |
| 锁定 | 锁定节点禁止编辑文本/增删子节点/拖动改父；折叠允许 |

## 5. 原子/形式化视角

| 概念 | 映射 | 说明 |
|---|---|---|
| mind_map | **Node 树 + M4 布局投影** | 树边=contain（M3 语义的特例：树约束 contain），节点=Node，文字=Label；不新增原子 |
| 坐标 | 投影输出（唯一写入路径） | "图=布局投影"：同一棵树切换 layout 只改投影，不改语义；用户拖动=改树（父/序），不是改坐标 |
| 声明层 | `preset.mindmap = { layouts:[7], nodeTypes:[3], lineStyles:[3], xGap, yGap, maxDepth, maxChildren, collapsed:"persist" }` | 程序只读声明；新增布局/节点样式=改声明与投影器，不加节点类型 |
| M4 复用 | 未来"自动布局图"（时序图 P1-5、组织架构、树图）复用同一投影接口 `layout(root, spec, measure)` | 导图只是 `spec.layout=mindmap` 的第一个消费者 |

## 6. R-xx → 代码位置 → 验收对照表（实现者逐条勾选）

| 勾 | 编号 | 实现点（可执行） | 代码位置 | 验收 |
|---|---|---|---|---|
| ☐ | R-01 | 新增 `mindmap.js`（`BR.mindmap` 全 API），`index.html` 于 `data.js` 后 `render.js` 前加载 | `board-reference/mindmap.js` + `index.html` | 静态检查 |
| ☐ | R-02 | `createNode("mind_map")` 调 `initRoot`（根默认字段 + 自动 2 个子节点 + 首次布局）；`text.text`=「中心主题」 | `data.js::createNode` + `BR.mindmap.initRoot` | S167 |
| ☐ | R-03 | **normalize 白名单新增 `mind_map_root`/`mind_map_node`** + `normalizeMindMap`（枚举/环/深度/z_index/layout_position/collapsed）；导入后重排 | `data.js::normalize` | S175 |
| ☐ | R-04 | **M3 树边守卫**：`settleContainer`/`migrateContainers` 对"父为 mind_map"的节点跳过；删除级联仍按 parent_id 删子树；不误删 Region 成员 | `data.js::settleContainer/settleAll/migrateContainers` | S177 |
| ☐ | R-05 | `layout(rootId)` 纯函数：7 种布局、extent 两遍遍历、相对坐标、时间线链式、O(n) | `BR.mindmap.layout` | S173 |
| ☐ | R-06 | 渲染：`#layer-branches` + 3 种线型 + 3 种节点样式 + 根加粗；删除旧硬编码 4 分支 | `render.js::specialBody/draw` + `BR.mindmap.render` | S167/S174 |
| ☐ | R-07 | 分支 DOM 契约（`path.mindmap-branch[data-parent][data-child]`、`pointer-events:none`） | `BR.mindmap.render` | S173 |
| ☐ | R-08 | 树操作：addChild/addSibling/removeNode/reparent/toggleCollapse/setLayout/setType/setLineStyle（每次一次写盘+布局） | `BR.mindmap` | S168–S172 |
| ☐ | R-09 | 双击=文本编辑（`#text-dialog`，F2 同）；编辑后 measure 重算宽高+重排 | `canvas.js::onDbl` + `BR.mindmap.measure` | S168 |
| ☐ | R-10 | 快捷键 `Tab` 子节点 / `Enter` 兄弟 / `Delete` 子树 / `F2` / `Space` 折叠（输入框聚焦不触发） | `canvas.js::onKeyDown` | S169/S170/S172 |
| ☐ | R-11 | 拖拽改父/改序：目标高亮、防环/深度/子数校验、失败回弹、成功重排 | `canvas.js` 拖拽 + `BR.mindmap.reparent` | S171 |
| ☐ | R-12 | 折叠：`collapsed` 持久化；后代不渲染/不命中/不参与布局；折叠按钮 DOM 与命中 | `BR.mindmap.render/layout` | S172 |
| ☐ | R-13 | 属性窗 `.mindmap-field`：layout/line_style/节点样式 + 只读统计；保存一次写入+重排 | `ui.js::openProperty/applyProperty` + `index.html` | S174 |
| ☐ | R-14 | 右键菜单：添加子节点/兄弟、删除节点、折叠、布局子菜单 | `context.js` | S169–S173 |
| ☐ | R-15 | 复制根=整树复制（id/parent/z_index/collapsed 重映射+偏移）；复制子节点=子树 | `canvas.js::duplicateSelection` + `BR.mindmap` | S176 |
| ☐ | R-16 | 删除节点/根=子树/整图删除（M3 级联）+ undo 一步恢复 | `data.js::remove` + `BR.mindmap.removeNode` | S170 |
| ☐ | R-17 | 导出/导入 roundtrip（树边/枚举/collapsed/z_index/layout_position）；导入重排 | `data.js` 全链路 | S175 |
| ☐ | R-18 | 外部连线可锚任意导图节点（v0.4 锚点链路），连线不参与布局 | `anchor.js`/`route.js`（回归） | S177 |
| ☐ | R-19 | 与 group/section：根可归属；子节点不被吸走/清父；group 拖拽/解组不破坏树 | `data.js` 归属管线（回归） | S177 |
| ☐ | R-20 | 缩放/选择/锁定/层级走通用链路；锁定禁编辑树与拖动改父 | `canvas.js`/`render.js`（回归） | S178 |
| ☐ | R-21 | 上限保护：节点数 500、深度 6、子数 50、环检测；超限 toast 拒绝 | `BR.mindmap` | S171 |
| ☐ | R-22 | 场景入库 S167–S178 + 全量场景计数只增；旧 S109/S139–S166 不回归 | `board-reference/scenarios` | 全部 |
| ☐ | R-23 | **统一提交与重排入口**：新增/删除/改父/改序/改文本/切布局/折叠等一律经 `BR.mindmap.commit(rootId, mutate)`：一次批量写盘（合成操作合并）+ 一次 `layout` + 一次 `save/draw`，undo 一步；禁止渲染层写坐标、禁止操作入口各自重排 | `BR.mindmap.commit/layout` | S168–S173 |
| ☐ | R-24 | **根拖动=整树平移**：拖根只改根 x/y，子节点相对坐标不变、无需重排；子树不被单独拖动（布局驱动 Q3-A） | `canvas.js` 拖拽 + `BR.mindmap` | S177/S178 |

## 7. 验收场景（S167–S178，断言读 DOM + 数据，禁内部函数自证）

| # | 场景 | 操作 | 断言 |
|---|---|---|---|
| **S167** | 创建默认导图 | 左栏点 mind_map 放置 | 根 + 2 个一级子节点；`mind_map_root` 默认枚举正确；分支线 2 条（DOM `data-parent/child`）；根居中（子树相对坐标合理） |
| **S168** | 双击编辑文本 | 双击节点输入长文本 → 确定 | 节点 `text` 更新、宽高按文本自适应、父/子重排、分支线跟随；undo 恢复旧文本与旧坐标 |
| **S169** | Tab/Enter 增节点 | 选中子节点 Tab；再 Enter | 子节点新增且选中并进入编辑、兄弟新增在正确 z 顺序；布局重排（新节点不与兄弟重叠）；数据 parent_id/z_index 正确 |
| **S170** | Delete 删除子树 | 选中中间分支 Delete | 该节点及全部后代删除；布局压缩；undo 一步完整恢复 |
| **S171** | 拖拽改父/改序 | 把 A 分支拖到 B 节点上；再把 A 拖到兄弟间；尝试拖到自身后代 | parent_id/z_index 变更、子树跟随重排；拖到后代被拒绝+回弹；深度/子数超限拒绝+toast |
| **S172** | 折叠/展开 | 点折叠按钮 / Space | 后代节点与分支线消失（DOM 无）、布局压缩、再点恢复；`collapsed` 持久化（导出/导入后在） |
| **S173** | 布局切换 | 依次切 7 种布局 | 每种布局方向断言：一级子节点相对根的方向正确（left_right 左右、up_down 上下、tree_* 单向、time_line 链式）；无重叠；节点数不变 |
| **S174** | 节点样式/线型 | 根类型 3 种、线型 3 种依次切换 | 节点框形状变化（文本/胶囊/圆角矩形 DOM 属性）、分支 path 的线型特征（贝塞尔/折线/圆角折线）；属性窗回显一致 |
| **S175** | 导出/导入 roundtrip | 建 3 层树+折叠+改布局 → export→import | 树结构/枚举/collapsed/z_index/layout_position 全保留；导入后坐标=重排结果；渲染一致 |
| **S176** | 复制导图 | 复制根节点（Ctrl+D）；复制某分支 | 根复制=整树副本（新 id/parent 重映射、偏移 24px）；分支复制=子树；副本可独立编辑不影响原树 |
| **S177** | 与 group/section/连线 | 把导图根拖进 group；拖动子节点；外部连线锚到某子节点 | 根归属 group；子节点不被 group 吸走/清父（树边保持）；连线锚点正确、随节点移动；group 移动整图跟随 |
| **S178** | 缩放/锁定/undo | 画布缩放；锁定中间节点后双击/Tab；连续 undo/redo | 分支/节点随缩放；锁定拒绝编辑；undo/redo 结构与坐标逐步一致；无异常 |

## 8. 裁决记录（Q1–Q7，**已裁决**）

用户 2026-12-13 确认：**Q1–Q7 全部按默认选项生效**（无修改）。实现者按"生效值"执行。

| # | 问题 | 用户裁决（生效值） |
|---|---|---|
| Q1 | 树存储形态 | **A 独立节点 + `node.parent_id` 树边**（官方 mind_map_node.parent_id 语义），根持有 `mind_map_root` |
| Q2 | 创建默认 | **A 根 + 2 个一级子节点**（"分支 1/2"） |
| Q3 | 是否允许手拖节点位置 | **A 布局驱动**：拖动=改父/改序，位置永远由布局投影决定 |
| Q4 | 外部连线 | **A 允许**锚到任意导图节点（连线不参与布局） |
| Q5 | 折叠持久化 | **A `collapsed` 持久化**（导出/导入保留） |
| Q6 | 双击语义 | **A 双击=编辑文本**（F2 同） |
| Q7 | `tree_balance` 双向分配 | **A 按子树规模平衡分配左右** |

## 9. 非目标

N1 不做节点富文本/图片/图标（P2）；N2 不做导图内自动换行多行节点（v0.1 单行，超出截断）；N3 不做时序图自动布局（P1-5 复用 M4 接口）；N4 不做鱼骨/组织架构等官方 7 种之外的布局（加声明另议）；N5 不改 M1/M2/M3 既有链路，只加守卫与挂载点。
