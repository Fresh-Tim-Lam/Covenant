# 时序组合规范（M5）v0.1：life_line 8 类型 / activation 依附 / combined_fragment 操作数

> **状态**：v0.1 **已生效**（2026-12-13，用户裁决 Q1–Q7 全部按默认；Lead 2026-12-13 确认）。实现按 §6「R-01…R-24」逐条勾选交付。
> **用户裁决（2026-12-13，逐字结论）**：Q1 单入口+属性窗切 8 类型；Q2 右键添加激活块+拖竖线创建；Q3 拖离阈值解绑；Q4 10 预设操作符+自定义；Q5 复用 M1 行槽位；Q6 独立片段图层；Q7 activation 唯一父=生命线。
> **依据**：`docs/design/complex-node-gap-analysis-v0.md`（P1-5：life_line 8 类型、activation 依附、fragment 操作数）；飞书 board-v1 [数据结构](https://open.feishu.cn/document/docs/board-v1/data-structure.md)（`Lifeline.type` 8 枚举/`size` 默认 360；`combined_fragment` 使用同一 `Table` 属性；`activation` 无专属字段）；`group-m3-spec-v0.md` §3（`attachRule` 预留）；`table-m1-spec-v0.md`（M1 槽位）；`mindmap-m4-spec-v0.md`（M4 复用）。
> **范围**：8 类型渲染、activation 依附/跟随/级联、fragment 操作数区域（复用 M1）、数据模型/交互/安全导出；**不含**：时序图自动布局（P2，未来复用 M4）、消息线语义化（用现有 connector 手工连）、fragment 嵌套操作数（P2）。
> **基线**：`data.js::attachRule("life_line")` 已预留（未接线，R-02）；fragment 已被 M1 `FAMILY` 覆盖（当前渲染为 2 列表格 + 标题条 "alt"）；life_line 现为"头框+虚竖线"忽略类型；activation 现为独立矩形可自由漂移。

## 0. 术语与常量

| 术语 | 定义 |
|---|---|
| 生命线节点 | `type="life_line"` 的 Node；官方容器类型（可挂 activation） |
| 激活块 | `type="activation"` 的 Node；唯一合法父=生命线（M3 attach 边） |
| 组合片段 | `type="combined_fragment"` 的 Node；用 M1 `table` 表达操作数区域 |
| 操作数 | 片段的一个横向分区 = `table` 的一个数据行（r≥1）；首列 guard，其余列内容 |
| 操作符 | 片段左上角标签（`table.title`）：alt/opt/loop/par/break/critical/neg/assert/ignore/consider 或自由文本 |
| 常量 | `HEAD_H=46`；`LIFELINE_MIN=120`；`ACT_W=24`；`ACT_MIN_H=24`；`DETACH_X=80`；`OPERATORS=[alt,opt,loop,par,break,critical,neg,assert,ignore,consider]` |

## 1. 数据模型

### 1.1 结构

```json
// node.type = "life_line"
"lifeline": { "type": "object_lifeline", "size": 360 }
// node.type = "activation"（无专属属性；几何相对生命线）
//   node.parent_id = 生命线 id；node.x = 相对生命线 x；node.y = 相对头框底；node.width=24
// node.type = "combined_fragment"（复用 M1 table）
"table": { "title": "alt", "row_sizes": [...], "col_sizes": [...], "cells": [...] }
```

| 项 | 规则 |
|---|---|
| 官方字段 | `Lifeline.type`：8 枚举 `boundary/control/entity/data_base/queue/collection/actor_lifeline/object_lifeline`（默认 `object_lifeline`）、`size`（默认 360）；`combined_fragment` 共用 `Table`；`activation` 无官方专属字段 |
| 本地映射 | `node.height = lifeline.size`（默认 360，头框 46 含在高度内，竖线从 `y+46` 到 `y+size`）；activation 用 `parent_id`（M3 attach 边）+ 相对几何，不新增字段；fragment 操作数 = `table` 行（M1 不变量 T1–T8 继续生效） |
| 创建 | life_line：默认 `object_lifeline`、size=360；activation：`parent_id=生命线`、宽 24、高 120、x 居中、y=头框底+20；fragment：M1 初始化 `title="alt"`、2 列（guard 120 + 内容）、2 行操作数 |
| normalize | **白名单新增 `lifeline`/`activation`**（`normalizeLifeline`：type 枚举、size clamp ≥120、与 height 同步；activation：父必须 life_line，否则解绑为自由节点+toast；x 依 attachRule 重算）；fragment 走 M1 `table` 校验（无需新字段） |
| 导出/复制/undo | 导出原样保留；复制 life_line=整条生命线 + 全部激活块（parent 链递归，id 重映射）；复制 fragment=table 深拷贝；undo 一步 |

### 1.2 不变量

| # | 不变量 | 动作 |
|---|---|---|
| L1 | `lifeline.type ∈ 8 枚举`，非法→`object_lifeline` | clamp |
| L2 | `lifeline.size = node.height ∈ [120, 4000]` | clamp+同步 |
| L3 | activation 的 `parent_id` 必须是 life_line；x 恒 = `(lifeline.width − activation.width)/2`（相对坐标） | 重算（attachRule） |
| L4 | activation 相对 y ∈ [0, size−HEAD_H−ACT_MIN_H]（可略超出→clamp） | clamp |
| L5 | 删除生命线级联删除其全部 activation（M3 `remove` parent 链已覆盖） | 断言 |
| L6 | fragment 行数 ≥1、列 ≥2；`title` 非空（空→"alt"） | M1+默认 |
| L7 | activation 不参与 group/section 自动归属（见 §2.3） | 守卫 |

## 2. 渲染（`BR.sequence` 模块，仿 table/payload/mindmap 范式）

### 2.1 life_line 8 类型（头框 100×46 + 下方竖直虚线 + 端点标记）

| 类型 | 头图形 | 说明 |
|---|---|---|
| `actor_lifeline` | 火柴人 | 角色（人形） |
| `object_lifeline` | 矩形框 | 对象（默认） |
| `boundary` | 圆 + 左侧竖线 | 边界 |
| `control` | 圆 + 顶部小箭头 | 控制 |
| `entity` | 圆 + 下方横线 | 实体 |
| `data_base` | 圆柱（椭圆顶） | 数据库 |
| `queue` | 矩形 + 左开口/隔层 | 队列 |
| `collection` | 双矩形叠加 | 集合 |

- 头框内：图标（左）+ 名称文字（`text.text`，默认类型名中文）；竖虚线从 `(cx, y+46)` 到 `(cx, y+size)`，末端小端标记（实心圆点）；选中/锁定/端口沿用通用；`data-lifeline-type` 属性供验收。
- 头框是锚点边界（连线可锚 top/right/bottom/left），竖线本身不产锚点（避免细线命中困难）。

### 2.2 activation（依附生命线）

| 项 | 规则 |
|---|---|
| 位置 | x 恒居中于生命线（L3）；y = 相对头框底偏移；宽 24 固定、高可变（默认 120） |
| 渲染 | 现有 activation 矩形（蓝填充）；加 `data-owner-lifeline`；其父为生命线时渲染在生命线之后（nodes 层内按 z，activation z > 生命线 z） |
| 跟随 | 生命线移动：parent 相对坐标自动跟随（worldOf 链）；生命线 resize 宽：x 重算居中；resize `size`（高）：只改线长，activation 相对 y 不变、超出则 clamp |
| 增删 | 右键生命线「添加激活块」（在头框下 20px 处新建默认高 120）/ 从生命线竖线拖拽竖直区间创建；删除激活块独立；删除生命线级联（L5） |
| 拖离 | 拖动 activation 时按 attachRule 实时吸附；松手若 `|x−center| > DETACH_X` 或 y 超出生命线范围 → 解除 `parent_id`（保留世界坐标，成为自由矩形）+ toast（Q3-A）；拖回生命线附近 → 重新吸附 |
| 缩放 | activation 只允许竖直方向（上/下手柄改高与相对 y）；水平缩放禁用（宽固定 24） |

### 2.3 与 group / section / 其他关系

| 关系 | 规则 |
|---|---|
| group/section 归属 | life_line 可被 group/section 归属（普通节点）；**activation 不参与 Region 自动归属**（唯一父=生命线；`settleContainer` 对"父为 life_line 的节点"跳过，R-04）；成组时 activation 被过滤（同连线/画笔，Q7-A） |
| group 含生命线 | group 移动/缩放 → 生命线移动/缩放 → activation 经 parent 链跟随；解组不破坏父链 |
| 外部连线 | 允许连到生命线头框或 activation 框（锚节点边界）；消息线=普通 connector（手工连线，不自动生成） |
| 遮挡 | 片段与生命线：见 §3.4（分图层）；生命线内部：头框 < 竖线 < activation（z 递增） |
| 锁定 | 锁定生命线 → 其 activation 随祖先锁定（M3 `isLockedByAncestor` 已有）；锁定 activation 仅自身 |

## 3. combined_fragment 操作数区域（复用 M1 槽位）

### 3.1 数据映射（不新增字段）

| 概念 | M1 映射 |
|---|---|
| 操作符标签 | `table.title`（10 预设 + 自由文本，Q4-A） |
| 操作数区域 | `table` 数据行（r≥1）：每行一个横向分区 |
| guard 条件 | 每行第 1 列 cell（文本 `[condition]`，可空） |
| 操作数内容 | 第 2..n 列 cell |
| 分区增删 | M1 `tableOps.insertRow/deleteRow`（片段菜单改名为「添加操作数/删除操作数」） |

### 3.2 渲染（片段专用外观，数据仍走 M1）

- 外框：虚线边框（`border_style` 默认 dashed）+ 半透明填充（≤15%）；左上角**操作符标签页**（五边形，宽自适应文本，高 18，显示 `table.title`）。
- 操作数分隔：行间用**虚线**横线（替代 M1 实线网格）；首列 guard 右侧画一条实线竖线；其余列不画竖线（保持"分区带"观感）；cell 文本按 M1 换行/截断规则。
- 标题条：**不渲染 M1 标题条**（操作符标签页替代 title 条）；body 高 = 全部行高。
- DOM：`g.node[data-type="combined_fragment"]` + `.fragment-tab[data-operator]` + `.fragment-operand-sep`（r 行），供验收断言。

### 3.3 图层与遮挡

- `render.mount` 新增 `<g id="layer-fragments">`：绘制顺序 **sections → fragments → connectors → nodes → overlay**（RFC：片段在消息线/生命线之下、分区之上）。
- fragment 的 `z_index` 只在片段层内排序（跨层不生效）；front/back 对 fragment 仅在层内生效（提示文案不误导）。
- 选中/拖动/缩放/连线/删除沿用通用链路（DOM 仍是 `.node[data-node-id]`）。

### 3.4 操作与属性窗

| 操作 | 入口 |
|---|---|
| 操作数增删 | 右键片段：「添加操作数（在下方）/删除本操作数」→ M1 row ops |
| 操作符选择 | 属性窗 select（10 枚举 + 「自定义…」→ 文本输入）；双击非单元格区域 = 属性窗（单元格双击=M1 cell 编辑，保持不变） |
| 片段尺寸/行列 | 属性窗沿用 M1 `.table-field`（行数/列数/列宽）；片段专属 `.fragment-field`（操作符） |
| 复制/undo | 走 M1/通用快照；复制片段=table 深拷贝 |

## 4. 交互汇总

| 场景 | 行为 |
|---|---|
| 工具栏创建 | 左栏 life_line 单击创建默认 `object_lifeline`（8 类型在属性窗切换，Q1-A）；activation 仅右键生命线创建；combined_fragment 单击创建（默认 alt+2 操作数） |
| 双击 | life_line/activation/片段非单元格区 → 属性窗；fragment 单元格 → M1 单元格文本编辑（沿用） |
| 右键 | 生命线：添加激活块、属性、复制、锁定、删除；activation：属性、删除；片段：添加/删除操作数、属性、复制、锁定、删除 |
| 属性窗 | 生命线：类型 select（8）、长度 size、名称；activation：相对 y/高度（只读 x 居中）；片段：操作符 select、行数/列数/列宽（M1） |
| 快捷键 | 沿用通用（Delete/方向键/undo）；不新增时序专用快捷键（自动布局 P2） |
| 与连线 | 生命线头框/activation 框可锚任意 connector；片段不参与连线锚定（仅单元格文本编辑） |

## 5. 原子/形式化视角

| 概念 | 映射 | 说明 |
|---|---|---|
| life_line | **Node（几何/头样式）+ M3 attach** | activation = 附着节点（attach 边=parent_id + attachRule）；不是新原子 |
| combined_fragment | **Region + M1 操作数槽位** | 片段=受限 Region（非容器，不 contain 消息）；操作数=表格行槽位；标签=Label |
| 消息线 | 现有 connector（Edge） | 手工连线；P2 自动布局时再由布局器生成 |
| 声明层 | `preset.sequence = { lifelineTypes:[8], activation:{attach:"lifeline", axis:"y", x:"center", detachX:80}, fragment:{operators:[10], operands:"tableRows"} }` | 程序只读；未来时序图自动布局复用 M4 投影接口（P2） |

## 6. R-xx → 代码位置 → 验收对照表（实现者逐条勾选）

| 勾 | 编号 | 实现点（可执行） | 代码位置 | 验收 |
|---|---|---|---|---|
| ☐ | R-01 | 新增 `sequence.js`（`BR.sequence`：isLifeline/isActivation/normalizeLifeline/render/attachOps/fragmentMeta），`index.html` 于 table.js 后、render.js 前加载 | `board-reference/sequence.js` + `index.html` | 静态检查 |
| ☐ | R-02 | **接线 M3 `attachRule`**：`REGION_TYPES` 加 `life_line` + `settleContainer` 对 life_line 子节点按 attachRule（x 居中/y 相对）吸附，不走 bbox ratio | `data.js::REGION_TYPES/settleContainer/attachRule` | S180/S184 |
| ☐ | R-03 | **Region 守卫**：父为 life_line 的节点不参与 group/section 自动归属；成组过滤 activation | `data.js::settleContainer/settleAll/groupSelection` | S190 |
| ☐ | R-04 | `createNode` / `normalize` 白名单 `lifeline`/`activation` + `normalizeLifeline`（L1–L7，父非生命线解绑） | `data.js::createNode/normalize` | S179/S189 |
| ☐ | R-05 | life_line 8 类型头图形渲染 + 竖直虚线/端点标记/头框名称 + `data-lifeline-type` | `render.js::specialBody` 拆 `BR.sequence.render` | S179 |
| ☐ | R-06 | activation 渲染（父生命线、`data-owner-lifeline`）、x 居中重算（reflow）、竖直缩放限制 | `BR.sequence` + `canvas.js` resize | S180/S182 |
| ☐ | R-07 | activation 创建（右键生命线/拖竖线区间）、拖离阈值解绑（DETACH_X）、拖回吸附 | `context.js` + `canvas.js` 拖拽 + `BR.sequence` | S180/S184 |
| ☐ | R-08 | 删除生命线级联 activation（M3 remove 已覆盖，补断言）+ undo 恢复 | `data.js::remove` | S183 |
| ☐ | R-09 | 生命线移动/缩放跟随：移动经 worldOf；resize 宽 x 重算、resize 高同步 size 并 clamp activation y | `canvas.js` resize 结束 + `BR.sequence` | S182 |
| ☐ | R-10 | fragment 渲染：`#layer-fragments` 图层 + 操作符标签页（五边形）+ 虚线边框 + 操作数虚线分隔 + guard 竖线；**不渲染 M1 标题条** | `render.js::draw/specialBody` + `table.js` fragment 分支 | S185/S188 |
| ☐ | R-11 | 图层顺序 sections→fragments→connectors→nodes（片段在消息线/生命线下） | `render.js::mount/draw` | S188 |
| ☐ | R-12 | 操作数增删复用 M1 `tableOps.insertRow/deleteRow` + 片段右键菜单文案（添加/删除操作数） | `context.js` + `BR.table` | S186 |
| ☐ | R-13 | 操作符标签=table.title：属性窗 select（10 枚举+自定义）；双击非单元格区=属性窗，单元格=M1 编辑 | `ui.js::openProperty/applyProperty` + `index.html` | S187 |
| ☐ | R-14 | 属性窗：生命线类型/长度、activation 相对 y/高度（x 只读居中）、片段操作符/行列 | `ui.js` + `index.html` | S179/S182/S187 |
| ☐ | R-15 | 复制：生命线带全部 activation（parent 链）、片段 table 深拷贝；undo 原子 | `canvas.js::duplicateSelection` + `data.js` | S189 |
| ☐ | R-16 | 导出/导入 roundtrip：lifeline.type/size、activation parent+相对几何、fragment table/title/operands | `data.js` 全链路 | S189 |
| ☐ | R-17 | 生命线头框/activation 框作锚点边界（v0.4 锚点链路），竖线不产锚点 | `anchor.js`/`render.js` 端口 | S180 |
| ☐ | R-18 | 锁定/层级/选择走通用链路；锁定生命线级联锁激活块；front/back 对片段仅层内 | `canvas.js`/`render.js`（回归） | S188/S190 |
| ☐ | R-19 | 与 group/section：生命线可归组；group 移动整条生命线+激活块；解组不破坏 | `data.js` 归属管线（回归） | S190 |
| ☐ | R-20 | 上限/非法保护：size clamp、activation y clamp、父非生命线解绑、fragment 行列 M1 限制 | `BR.sequence`/`BR.table` | S179/S189 |
| ☐ | R-21 | 回归：table/group/mindmap/image/svg/segment-text 既有场景不回归（S109/S139–S178） | `board-reference/scenarios` | 全部 |
| ☐ | R-22 | 场景入库 S179–S190（`scenarios/S179-*.json`…）+ 全量计数只增 | `board-reference/scenarios` | 全部 |
| ☐ | R-23 | **默认值对齐**：life_line 创建 `size=360` 且 `node.height=size`；activation 创建 24×120、x 居中、y=头框底+20；fragment 创建默认 **2 行操作数**（覆盖 M1 默认 3 行的特例）+ `title="alt"` + 2 列（guard 120） | `data.js::createNode` + `BR.sequence` + `BR.table` | S179/S180/S185 |
| ☐ | R-24 | **交互路由与层内顺序**：双击 life_line/activation/片段非单元格区=属性窗（片段单元格=M1 编辑）；右键菜单分类型；activation 渲染在生命线之上（z 不变量）、生命线头框可选中 | `canvas.js::onDbl` + `context.js` + `BR.sequence.render` | S179/S180/S188 |

## 7. 验收场景（S179–S190，断言读 DOM + 数据，禁内部函数自证）

| # | 场景 | 操作 | 断言 |
|---|---|---|---|
| **S179** | 8 类型渲染 | 逐一设置 life_line 的 8 种 type | `data-lifeline-type` 正确、头图形按类型变化（人形/矩形/圆+线/圆柱/双框等）、名称与虚线/端点标记存在 |
| **S180** | activation 依附创建 | 右键生命线「添加激活块」；拖动竖线区间创建 | 新 activation `parent_id=生命线`、x 居中、y 在头框下；`data-owner-lifeline` 正确 |
| **S181** | activation 拖动调整 | 上下拖 activation 改 y/高度；左右拖 | y 区间变化且 x 保持居中；松手后相对坐标写盘 |
| **S182** | 生命线移动/缩放跟随 | 拖生命线；左右缩放改宽；上下缩放改 size | activation 随生命线移动；改宽后 x 重居中；改高后线长变化、activation 相对 y 不变（或 clamp） |
| **S183** | 删除级联 | 删除生命线；undo | 其全部 activation 同删；undo 一步恢复生命线与激活块 |
| **S184** | 拖离/吸附 | 把 activation 拖到远离生命线处；再拖回 | 超过 DETACH_X 解绑为自由矩形（parent 清除、世界坐标不变）；拖回吸附为子节点 |
| **S185** | 片段默认渲染 | 创建 combined_fragment | 操作符标签页 "alt"、虚线边框、2 个操作数行、虚线分隔、guard 列竖线；**无 M1 标题条** |
| **S186** | 操作数增删 | 右键片段添加/删除操作数；编辑 guard 与内容单元格 | 行增删后 M1 `row_sizes/cells` 正确、分隔线/标签不变、布局与高度一致 |
| **S187** | 操作符标签 | 属性窗依次选 10 种操作符 + 自定义文本 | `table.title` 更新、标签页文本/宽度自适应、渲染正确；取消不写 |
| **S188** | 遮挡与层级 | 片段与生命线/消息重叠；选中/拖动片段 | 片段在消息线/生命线之下、分区之上；可选中/拖动/缩放；front/back 仅层内变化 |
| **S189** | 导出/导入/复制/undo | 8 类型生命线+2 激活块+3 操作数片段 → export/import；复制生命线；undo | lifeline.type/size、activation parent+相对几何、fragment table/title/cells 全保留；复制生命线带激活块；undo 一致 |
| **S190** | 与 group/section | 生命线拖入 group；attempt 把 activation 拖入 group/section；删除 group 后 | 生命线归属 group 且激活块随组移动；activation 不被 group/section 吸走（父仍为生命线）；成组过滤 activation；解组不破坏 |

## 8. 裁决记录（Q1–Q7，**已裁决**）

用户 2026-12-13 确认：**Q1–Q7 全部按默认选项生效**（无修改）。实现者按"生效值"执行。

| # | 问题 | 用户裁决（生效值） |
|---|---|---|
| Q1 | life_line 8 类型入口 | **A 左栏单一入口创建（默认 object_lifeline），属性窗切换 8 类型** |
| Q2 | activation 创建方式 | **A 右键生命线添加 + 拖竖线区间创建** |
| Q3 | activation 拖离 | **A 超过阈值（|x−center|>80 或 y 越界）解除归属、保留世界坐标** |
| Q4 | 操作符标签 | **A 10 种预设 + 「自定义…」自由文本** |
| Q5 | 操作数结构 | **A 复用 M1 表格**：行=操作数、首列=guard、其余=内容 |
| Q6 | 片段图层 | **A 独立 `#layer-fragments`**（sections 上、connectors/nodes 下；z 仅层内） |
| Q7 | activation 归属 | **A 唯一父=生命线**（不参与 group/section 自动归属；成组过滤） |

## 9. 非目标

N1 不做时序图自动布局/消息自动生成（P2，未来复用 M4 投影）；N2 不做片段嵌套（P2）；N3 不做消息编号/返回消息语义（P2）；N4 不做激活块水平缩放/旋转；N5 不改 M1 表格数据不变量与 M3 归属既有行为（只加 attach 守卫）；N6 不把片段当容器 contain 生命线/消息（官方非容器）。
