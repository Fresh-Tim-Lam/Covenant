# 复杂节点功能差距清单 v0.1（飞书 board-v1 官方能力 vs 当前实现 + 原子/形式化视角）

> **状态**：v0.1（2026-12-13，只读盘点）——**待用户选择优先级后生效**；本文件不含实现方案、不改代码。
> **背景**：用户 2026-12-13「复杂节点的设计很多都只是占位，功能不完善」，选择"先出差距清单再决定"。
> **官方依据（已抓全文）**：[board-v1 数据结构](https://open.feishu.cn/document/docs/board-v1/data-structure.md)（下称 `[DS]`）、[board-v1 概述](https://open.feishu.cn/document/docs/board-v1/overview.md)（`[OV]`）。board-v1 是**数据模型文档**，只定义节点类型与字段，不定义 UI 交互；凡"数据支持、UI 未定义"者标 `[产品待核]`，不当作官方事实。
> **当前实现基线（读码确认）**：`board-reference/` 的 `data.js`（`SPECIAL_TYPES`/`defaultSize`，无专属属性字段）、`render.js::specialBody`（占位绘制 + 表格线）、`ui.js`（仅创建入口 + 通用属性窗）、`canvas.js`（无类型分支）、`API.md`（`parent_id` 注：仅保留字段，未实现 group/table 容器）、`anchor.js`/`shapes.js`（48 形状，含 6 符号）。**10 类节点共享能力**：创建、选择、拖动、缩放、旋转、锁定、层级、复制、删除、改文字（单块）、连线、分区归属——**除此之外均为占位**。

## 0. 结论摘要（先看这 5 条）

1. **P0（不可用/占位）节点 = 10/10 类**：每类都缺"使其成为该类型"的核心能力，当前只是"带装饰的矩形 + 一块文本"。
2. **最大共用缺口 = 表格属性（`table`）**：`[DS]` 明确 `table`/`table_uml`/`table_er`/`combined_fragment` **四类共用同一 Table 结构**（`cells`/`row_sizes`/`col_sizes`/`merge_info`/`title`），当前零实现——一次机制可覆盖 4 类（最高杠杆）。
3. **第二缺口 = 成员归属（contain）**：`group`/`life_line` 在 `[DS]` 中是**容器类型**，`parent_id` 在我们代码里只服务 `section`；group 不纳成员、life_line 不挂 activation。
4. **第三缺口 = 内容负载**：`image` 需 `token`（`[DS]` required）、`svg` 需 `svg_code`（`[DS]` required）——当前都是示意图标，无法承载真实内容。
5. **方向**：这 10 类不应继续作为 10 个硬编码渲染分支扩展；按 `atom-model-v0` 的四原子 + 5 关系，应抽出 **4 个形式化机制**（网格槽位 / 内容负载 / 归属树 / 布局投影）+ **标记装饰原子**，节点类型退化为"预设组合（preset）"。

## 1. 分级口径与成本口径

| 项 | 口径 |
|---|---|
| P0 不可用 | 缺核心能力 → 节点无法表达该类型的语义，只能当占位矩形（用户主诉） |
| P1 体验 | 核心能力有替代路径，但操作繁琐/信息不全（能用难用） |
| P2 锦上添花 | 风格、快捷键、次要属性 |
| 成本 小/中/大 | 小≈单文件 ≤1 天；中≈2–3 文件 + 新交互 ≤3 天；大≈新机制（data 模型 + 渲染 + 交互 + 持久化）≥1 周 |
| 通用验收 | 每项落地需：DOM/数据双判据 + 导出 roundtrip + undo/redo + 场景剧本（禁内部函数自证） |

## 2. 逐类差距表

> 列说明：**官方依据**（`[DS]`=数据结构字段；`[产品待核]`=数据支持但 UI 未定义）；**成本**；**原子/形式化落点**（§3 展开）。

### 2.1 table（表格；**[DS] 容器类型**）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 单元格文本与单元格样式 | `[DS] table.cells[].text`（Text）、`cells[].style`（仅填充） | 无单元格；整块 `text` 一个对话框，渲染时按行拆、"|"拆列（`render.js::specialBody`） | **P0** | 中 | Label + 单元格槽位 |
| 行/列数量与尺寸 | `[DS] row_sizes[]/col_sizes[]`；`row_num/col_num` 只读 | 固定 3 列；行数=文本行+2，clamp 3–10；无尺寸字段 | **P0** | 中 | 网格槽位机制（行列轴） |
| 行列增删（交互） | `[产品待核]`（数据可写回） | 无 | P1 | 中 | 网格槽位机制 |
| 合并单元格 | `[DS] cells[].merge_info{row_span,col_span}` | 无 | P1 | 大 | 槽位 span |
| 单元格内子节点 | `[DS] cells[].children[]` + 容器类型 | 无（`parent_id` 仅 section 用） | P1 | 大 | contain / Region 嵌套 |
| 表格标题 | `[DS] table.title` | 用 `text` 首行兼任 | P2 | 小 | Label（attach） |
| 表格/单元格样式 | `[DS] table.style/text` | 仅节点级 style | P2 | 小 | 样式层 |

### 2.2 table_uml（UML 类表；`[DS]` 非容器，共用 Table）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 类名/属性/方法三段隔间 | `[DS]` 无专门字段（Table+Text）；`[产品待核]` 类图三段 | 2 列网格线；无隔间语义、无分隔线语义 | **P0** | 中 | 节点内 compartment 槽位（`atom-model` §10-C3 已列缺口） |
| 单元格编辑（属性/方法逐行） | `[DS] cells` | 无 | **P0** | 中 | 槽位 + Label |
| 属性/方法行增删 | `[产品待核]` | 无 | P1 | 中 | 槽位 |
| 可见性修饰（+/-/#/~）与类型 | `[产品待核]`（文本惯例） | 无 | P2 | 小 | Label 文本约定 |
| 类间关系（继承/实现/关联） | 连线已有 14 箭头 | 普通连线可近似 | P2 | 小 | Edge kind 声明 |

### 2.3 table_er（ER 表；`[DS]` 非容器，共用 Table）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 实体名/属性/类型三列 | `[DS]` Table；`[产品待核]` ER 惯例 | 3 列网格线 + "|" 拆文本 | **P0** | 中 | 槽位 + Label |
| 主键/外键标记（PK/FK） | `[产品待核]` | 无 | P1 | 小 | **标记/装饰原子**（§4） |
| 关系基数（1:1/1:N/N:M） | 连线箭头 + `[产品待核]` | 普通连线 | P1 | 中 | Edge kind + Label |
| 单元格编辑/行增删 | `[DS] cells`；`[产品待核]` | 无 | **P0** | 中 | 槽位 |

### 2.4 group（分组；**[DS] 容器类型**）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 成员归属（parent/children） | `[DS]` 容器类型 + `parent_id`/`children` | 仅虚线框+标题；建组**不收纳**任何成员；`parent_id` 仅 section 逻辑使用 | **P0** | 中 | Region + contain（`atom-model` 已有原子） |
| 成组/解组（框选→组） | `[产品待核]` | 无 | **P0** | 中 | Region + contain |
| 拖组 = 成员整体移动 | `[产品待核]` | 只移动框本身（子节点若 parent 未设则不跟随） | **P0** | 中 | contain 派生 `worldOf`（section 机制可复用） |
| 缩放组 = 边界/成员联动 | `[产品待核]` | 只缩放框 | P1 | 中 | Region |
| 组标题 | `[DS]` 无专属字段（用 text） | 有（`text` 首行） | P2 | 小 | Label |

### 2.5 image（图片；`[DS]` 非容器）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 图片内容加载（token） | `[DS] image.token` **required**（素材上传接口换 token） | 占位"山+太阳"图标；无 token、无上传、无 URL | **P0** | 中 | Node 内容负载（asset payload） |
| 适应方式（contain/cover/拉伸） | `[产品待核]` | 无 | P1 | 小 | 几何/投影 |
| 圆角/边框/透明度 | `[DS] style`（image 无填充） | 仅部分节点级 style | P1 | 小 | 样式层 |
| 替换/裁切图片 | `[产品待核]` | 无 | P1 | 小 | 内容负载 |

### 2.6 svg（SVG 图形；`[DS]` 非容器）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| SVG 代码渲染 | `[DS] svg.svg_code` **required** | 占位图标；无字段、不渲染 | **P0** | 中 | Node 内容负载（vector payload + sanitize） |
| 导入 .svg 文件/粘贴代码 | `[产品待核]` | 无 | **P0** | 中 | 内容负载 |
| 矢量缩放保真 | `[产品待核]` | 无关（占位） | P1 | 小 | 几何 |
| 着色/描边覆盖 | `[产品待核]` | 无 | P2 | 中 | 样式投影 |

### 2.7 life_line（对象生命线；**[DS] 容器类型**）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 8 种生命线类型 | `[DS] lifeline.type`：boundary/control/entity/data_base/queue/collection/actor_lifeline/object_lifeline | 无字段；统一"头框+虚竖线" | **P0** | 中 | Node shape + 声明 kind（类型→图形映射放声明层） |
| 生命线长度 | `[DS] lifeline.size`（默认 360） | 用节点 height 代替 | P1 | 小 | 几何 |
| 作为容器挂 activation/消息 | `[DS]` 容器类型 | 非容器；activation 不能归属 | **P0** | 大 | Region/contain + 时序布局投影 |
| 头部名称/类型图标 | `[产品待核]` | 有头框+文本 | P2 | 小 | Label + Badge |
| 时序图自动布局（生命线+激活+消息） | `[产品待核]` | 无 | P1 | 大 | 布局投影层（非节点类型） |

### 2.8 activation（控制焦点/激活块；`[DS]` 非容器、无专属属性）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 依附生命线（位置/宽度约束、随生命线移动） | `[产品待核]`；`[DS]` 无专属字段 | 独立矩形，可拖离生命线 | **P0** | 中 | Node + attach（`atom-model` §11 附着协议） |
| 执行期起止/多层嵌套 | `[产品待核]` | 无 | P1 | 中 | Region 嵌套 |
| 与消息线端点吸附 | 连线已有 | 普通连线可近似 | P2 | 小 | Edge |
| 样式（默认蓝填充） | `[DS] style` | 有 | P2 | — | 样式层 |

### 2.9 combined_fragment（组合片段；`[DS]` 非容器，**共用 Table 属性**）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 操作数区域（operator + guard + 多条分支） | `[DS]` table/cells（片段以表格表达）；`[产品待核]` operands UI | 仅左上标签页（`text`）；无操作数区域 | **P0** | 大 | Region 槽位 + Label |
| 操作符（alt/opt/loop/par/break…） | `[产品待核]` | 无 | **P0** | 小 | Label/声明枚举 |
| 行列/cells（与 table 共用） | `[DS]` Table | 无 | **P0** | 中 | 网格槽位（与 table 共用一套） |
| 片段嵌套 / 与生命线关系 | `[产品待核]` | 无 | P1 | 大 | Region 嵌套 + contain/cross |
| 片段样式 | `[DS] style/text` | 节点级 style | P2 | 小 | 样式层 |

### 2.10 mind_map（思维导图；`[DS]` 非容器，节点树）

| 能力 | 官方依据 | 当前实现 | 级 | 成本 | 原子/形式化落点 |
|---|---|---|---|---|---|
| 根/子节点树（parent_id/children、z_index 兄弟顺序） | `[DS] mind_map_root.*children[]`、`mind_map_node{parent_id,children,z_index}` | **固定 4 分支硬编码**"分支1–4"，无真实子节点、无 parent 关系 | **P0** | 大 | Node 树 + contain；树结构应形式化 |
| 分支增删/拖拽改父/折叠 | `[产品待核]` | 无 | **P0** | 大 | 树编辑（contain + 声明） |
| 7 种布局（左右/上下/左树/右树/平衡树/横/纵时间线） | `[DS] mind_map_root.layout` | 无 | P1 | 大 | 布局投影层 |
| 节点类型 3 种 / 分支线型 3 种 | `[DS] type/line_style` | 固定圆角矩形 + 直线 | P1 | 中 | 样式/声明 |
| 自动布局 | `[产品待核]` | 无（坐标全手动） | P1 | 大 | 投影层 |

## 3. 原子/形式化视角（Covenant 方向）

### 3.1 10 类节点的原子拆解

> 依据 `docs/design/atom-model-v0.md`：四原子 = 节点 Node / 线 Edge / 区域 Region / 标签 Label；结构关系 = connect / contain / attach / cross / share（+ junction 节点样式）；"图种 = 原子 + 布局预设，不是新类型"。

| 节点类型 | 原子拆解 | 应由形式化层提供的机制 | 硬编码节点类型应退化为 |
|---|---|---|---|
| table / table_uml / table_er / combined_fragment | Region（表格边界）+ **网格槽位**（行/列/span）+ Label（单元格文本）+ contain（单元格内子节点） | **M1 网格/槽位区域** + M2 内容负载（cell text/style）+ M3 归属树 | preset：`grid`（行/列定义 + 分隔线样式 + 标题） |
| group | Region + contain（成员） | **M3 归属树/contain** | preset：`container`（无边距板式） |
| image / svg | Node + **内容负载**（token / svg_code / URL）+ 样式 | **M2 内容负载（media payload）** | preset：`media`（含 sanitize 与适配策略） |
| life_line | Node（头+线）+ contain（生命周期容器）+ 声明 kind（8 类图标） | **M3 归属树 + M4 布局投影**（时序） | preset：`timeline_actor` |
| activation | Node + **attach**（依附生命线）+ Region（多层嵌套） | M3 归属 + M2（无） | preset：`lifeline_segment` |
| combined_fragment（补充） | Region + 槽位（操作数）+ Label + Edge（消息穿过） | M1 槽位 + M4 布局 + M5 关系声明（cross） | preset：`frame_operator` |
| mind_map | Node 树 + contain（父子）+ 自动 Edge（分支线）+ Label | **M3 树 + M4 布局投影（7 种）** | preset：`tree`（layout 声明驱动） |

### 3.2 应由"形式化定义层"提供、不应固化进节点类型的 5 个机制

| # | 机制 | 内容 | 服务的节点 |
|---|---|---|---|
| **M1** | 网格/槽位区域 | 行列轴、span、单元格命中区、槽位内子节点坐标系 | table 族 + combined_fragment |
| **M2** | 内容负载（payload） | `media`/`vector`/`code` 载荷 + sanitize + 加载状态 + 适配策略 | image / svg |
| **M3** | 归属树（contain） | parent/children、成组/解组、拖组联动、树编辑、防环 | group / table cells / life_line / mind_map |
| **M4** | 布局投影 | 声明式布局预设（时序/思维导图 7 种/树），节点坐标由布局派生而非手拖 | life_line+activation+消息 / mind_map |
| **M5** | 标记/装饰原子（Badge） | 附着到 Node/Edge/Region/Label 的徽标（状态/优先级/PK-FK/操作符），不参与布局边界 | 见 §4 |

**结论**：节点类型保留"创建入口 + 默认样式 + 预设绑定"，其能力由 M1–M5 提供；新增复杂节点 = 声明一个 preset（原子组合 + 槽位 + 布局），**不新增 render 分支**。这与用户"形状/符号是未来复杂元素组合与形式化自定义的原子素材"一致。

## 4. 符号形状定位建议（plus / minus / times / check / question / exclamation）

| 项 | 现状 | 问题 | 建议 |
|---|---|---|---|
| 位置 | `data.js::SHAPES` 6 项，`group:"符号"`，与 42 个几何形状并列；`ui.js` 左栏"符号形状"组；`shapes.js::verts` 用多边形绘制 | 符号被当"可锚定面"：参与 boundary/锚点/连线判定，但其多边形边界语义差（如 `check`/`exclamation` 凹形） | **降为"标记/装饰原子（Badge）"**：`node_style:"marker"` + `glyph` 枚举；不生成默认四边锚点（仅中心一个连接点或不可连） |
| 用法 | 只能作为独立 `composite_shape` 拖出 | 无法把"✓/?"叠加到已有节点/连线/区域上（用户未来要"组合"的核心场景） | 新原子 `badge{target, glyph, position, color}`：attach 到任意原子（`atom-model` §11 附着协议），渲染 16–20px 徽标，**不参与布局边界、不改变宿主尺寸** |
| 语义 | 无 | 符号天然表达状态（✓ 完成 / ! 警告 / ? 待定 / × 取消 / + 添加 / − 移除） | 词表由**声明层**提供（`badges: [status, priority, risk, pk, fk, operator…]`），程序不硬编码业务语义 |
| 兼容 | 历史 6 形状数据 | 直接删除会破坏旧 board | 保留创建入口（映射为 marker 节点）；导入旧数据自动标 `node_style:"marker"`，渲染与选中不回归 |
| 迁移顺序 | — | — | ① 渲染/命中层先区分 marker（不产锚点）→ ② 加 badge 附着协议 → ③ 属性面板"以徽标附着"入口 → ④ 旧形状标 marker |

**定位结论**：几何形状（可锚定、可成区域）与符号（标记/装饰）**分离为两类原子素材**；符号作为 Badge 原子后，同时服务 ER 的 PK/FK、fragment 的操作符、mind_map 的折叠标记、表格的状态标记——一套机制多处复用。

## 5. 建议优先级（**请用户选择**）

| 级别 | 批次 | 覆盖节点 | 依赖 | 成本 | 理由 |
|---|---|---|---|---|---|
| **P0-1** | 表格属性 + 网格槽位（M1） | table / table_uml / table_er / combined_fragment（4 类） | 无 | 大 | 官方四类共用 Table；一次机制覆盖最多节点，直接消除"占位表" |
| **P0-2** | group 归属/成组（M3） | group（并解锁 section→Region 统一） | 无 | 中 | 复用 section 已有 `parent_id` 机制；用户"组合"诉求基础 |
| **P0-3** | image/svg 内容负载（M2） | image / svg（2 类） | 无 | 中 | 两类共用"载荷 + 加载 + 适配"，无内容=占位 |
| **P1-4** | 思维导图树 + 布局（M3+M4） | mind_map | M3、M4 | 大 | 需树编辑 + 7 种布局投影 |
| **P1-5** | 时序组合（life_line/activation/fragment 操作数） | life_line / activation / combined_fragment | M1、M3、M4、Edge | 大 | 组合能力最多、依赖最重，最后做收益最大 |
| P2 | 属性编辑器补全、单元格样式、P1 体验项 | 全部 | 上述机制 | 小–中 | 机制落地后自然可做 |

**两种可选顺序**：
- **顺序 A（覆盖优先，推荐先交付）**：P0-1 → P0-2 → P0-3 → P1-4 → P1-5（4+1+2 类先可用，用户感知快）。
- **顺序 B（形式化优先，长期更省）**：先抽 M1/M2/M3 三机制（各以 1 类为试点），再按 preset 批量映射全部 10 类；交付周期更长但避免二次返工。
- **不建议先做**：P2 与属性面板美化（机制未定会白做）。

## 6. 每类最小验收（落地时用；禁内部函数自证，DOM/数据双判据）

| 节点 | 最小可验收行为 |
|---|---|
| table 族 | 双击单元格就地编辑并保存；行列增删；`cells/row_sizes/col_sizes` 导出 roundtrip；undo/redo |
| group | 框选成组→成员随组移动/缩放；解组后成员保留；`parent_id` 导出正确 |
| image/svg | 上传/粘贴后真实渲染；token/svg_code 导出保留；失败可见（坏图/坏代码 toast） |
| mind_map | 增删分支、改父、切换 4 种布局；树与坐标导出/导入一致 |
| life_line/activation/fragment | 8 类型切换；activation 依附并随生命线移动；fragment 2 个操作数可编辑；时序剧本通过 |

## 7. 来源与读码基线

- 官方：`[DS]` = [board-v1 数据结构](https://open.feishu.cn/document/docs/board-v1/data-structure.md)（节点类型表、Table/Image/Svg/Lifeline/MindMapRoot/MindMapNode 字段）；`[OV]` = [board-v1 概述](https://open.feishu.cn/document/docs/board-v1/overview.md)。
- 仓库：`board-reference/data.js`（`SPECIAL_TYPES`、无专属字段）、`render.js::specialBody`（占位）、`ui.js`（创建入口/通用属性窗）、`canvas.js`（无类型分支）、`API.md`（`parent_id` 未实现容器）、`shapes.js`（6 符号）、`docs/design/atom-model-v0.md`（四原子/关系/附着协议/§10-C3 compartment 缺口）。
- 本文件为**只读盘点**；优先级与形式化落地顺序**待用户选择**后再进入设计/实现。
