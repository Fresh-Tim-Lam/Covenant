# 表格属性 + 网格槽位机制规范（M1）v0.1

> **状态**：v0.1 **已生效**（2026-12-13，用户裁决 Q1–Q6 全部按默认；Lead 2026-12-13 确认）。实现按 §6「R-01…R-20」逐条勾选交付。
> **用户裁决（2026-12-13，逐字结论）**：Q1 精简存储；Q2 独立标题条；Q3 不做单元格选中（P1）；Q4 槽位不开放连线锚定；Q5 合并/取消合并走右键；Q6 列宽 v0.1 属性窗、拖拽列 P1（见 §8）。
> **依据**：`docs/design/complex-node-gap-analysis-v0.md`（P0-1，四类共用 Table）；飞书 board-v1 [数据结构](https://open.feishu.cn/document/docs/board-v1/data-structure.md)（`table.title/cells/row_sizes/col_sizes/merge_info/children/style/text`，四类 `table`/`table_uml`/`table_er`/`combined_fragment` 共用）；`atom-model-v0.md`（Region/contain/Label/attach）；现状读码 `board-reference/{data,render,ui,canvas,context}.js`。
> **范围**：table 族的单元格/行列/合并/列宽数据模型与交互，`table` 做完整版，`table_uml`/`table_er`/`combined_fragment` 先映射共用结构（专属语义 P1）。**不含**：单元格样式编辑器、单元格内嵌子节点（children）交互、单元格级连线锚定（见 Q4）。
> **基线**：现有 `S109 表格类创建渲染编辑` 为**必须保持**的回归场景；现行表格实为"整块文本按行拆 + `|` 拆列"，无 `table` 字段（`data.js::normalize` 白名单不含 `table`，导入即丢——本规范 R-02 修复）。

## 0. 术语与常量

| 术语 | 定义 |
|---|---|
| 表族 | `table` / `table_uml` / `table_er` / `combined_fragment` 四类节点（共用 `table` 属性） |
| 轨道 track | `row_sizes[]`（行高）/ `col_sizes[]`（列宽），世界 px，与节点宽高有约束（§1.2） |
| 单元格 cell | 逻辑坐标 `(row_index, col_index)`，**1-based**（与官方一致）；DOM 记 `data-cell="r,c"` |
| 锚格 anchor | 合并区域左上角单元格，持有 `merge_info{row_span,col_span}` |
| 标题条 | 节点顶部渲染 `table.title` 的固定高区域（默认 36 世界px，Q2） |
| 槽位 slot | 网格中的一个可寻址单元格；v0.1 仅内部寻址（DOM/data），不开放外部锚定（Q4） |
| 常量 | `TITLE_H=36`；`MIN_ROW=24`、`MIN_COL=40`；`MAX_ROWS=50`、`MAX_COLS=20`；`CELL_PAD=6`；`CELL_FS=12`；单元格文本 ≤500 字 |

## 1. 数据模型

### 1.1 规范结构（存在 `node.table`，仅表族节点）

```json
"table": {
  "title": "标题",                       // 可选；空串=无标题条
  "row_sizes": [24, 32, 32],             // 必填，世界px，长度=行数，sum≈bodyH
  "col_sizes": [120, 160, 140],          // 必填，世界px，长度=列数，sum≈node.width
  "cells": [                             // 稀疏：只为非空/非默认/合并/有样式单元格建记录
    { "row_index": 2, "col_index": 1,
      "text": { "text": "订单号" },       // Text 子集：text/font_weight/font_size/text_color（沿用现在 nowText）
      "style": { "fill_color": "#eef4ff" },   // 可选，仅填充色（官方：单元格只能填填充）
      "merge_info": { "row_span": 2, "col_span": 1 },  // 仅锚格持有
      "children": [] }                    // 预留（官方 cells[].children）；v0.1 不写入
  ],
  "meta": { "version": 1 }                // 内部扩展；导出保留，导入忽略未知
}
```
- **派生字段不存**：`row_num = row_sizes.length`、`col_num = col_sizes.length`（官方为只读，不落盘）。
- `text` 与 `node.text`：**`table.title` 为唯一权威**，`node.text.text` 镜像 title（供左栏列表/搜索/旧逻辑）；修改任一侧以 table 为准。旧数据的 `node.text` 迁移见 §1.3。

### 1.2 不变量与规范化（`normalizeTable(n)`，normalize/交互写入共用）

| # | 不变量 | 规范化动作 |
|---|---|---|
| T1 | `row_sizes.length ∈ [1,MAX_ROWS]`，每项 ≥MIN_ROW | 缺失→等分为 3 行；越界截断/补末行；小于 MIN 抬到 MIN |
| T2 | `col_sizes.length ∈ [1,MAX_COLS]`，每项 ≥MIN_COL | 同上，默认 3 列 |
| T3 | `sum(row_sizes) = node.height − (title? TITLE_H:0)`、`sum(col_sizes) = node.width` | 偏差→按比例缩放轨道，取整残差计入末轨；节点 resize 时同规则（§3.5） |
| T4 | `row_index ∈ [1,rows]`、`col_index ∈ [1,cols]` | 越界 cell 丢弃 |
| T5 | 合并区域完全落在网格内且不与其它合并区域重叠 | 超出→clamp span；重叠→保留先者、后者删 `merge_info`（其区域拆回普通格） |
| T6 | 覆盖格（被合并的非锚格）不存在 cell 记录 | 写入合并时删除覆盖格记录（其文本丢失前先 toast/warn） |
| T7 | `cells` 按 `(row_index,col_index)` 升序、坐标唯一 | 排序+去重（同坐标保留最后写入） |
| T8 | 文本长度 ≤500 字符、`font_size` 6–48 | 截断+toast；非法值回落默认 |

### 1.3 旧数据迁移（必须，保证 S109 不回归）

`type ∈ 表族` 且**无 `table` 字段**但 `node.text.text` 非空 → 迁移：按 `\n` 拆行、按 `|` 拆列（保留现行渲染语义）；生成 `col_sizes` 等分（末列吸收余量）、`row_sizes` 等分 body 高；每格文本写入 `cells`；首行文本写入 `table.title`（若 `text` 首行非空）且首行仍作为数据行保留（避免丢内容）；行数 clamp 3–10、列数 clamp 1–3（与现行一致）。迁移一次写回 `node.table`，随后可按新规则编辑。

### 1.4 生命周期

| 事件 | 行为 |
|---|---|
| 创建 | `createNode(表族)` 增 `table` 默认：`title=节点名`；`row_sizes` 3 行等分（body 高）；`col_sizes` 等分且**列数按类型**（table 3 / table_uml 2 / table_er 3 / combined_fragment 2，见 §2）；`cells:[]`；`node.text.text` 同步 title |
| 编辑格子/行列/合并/列宽 | 一次 `data.update(id,{table})` + `save` + `draw` |
| 导出 `exportJSON` | 原样保留（深拷贝已覆盖 `table`） |
| 导入 `normalize` | **必须白名单新增 `if (n.table) created.table = 深合并+normalizeTable`**（当前缺失=致命，R-02）；`migrateLegacyTable(n)` 处理 §1.3 |
| 复制/粘贴（Ctrl+D / 右键复制 / paste） | JSON 深拷贝天然保留 `table`；`u`/几何相对不变；含 seg_ref 端点的连线仍按 v0.4 拒绝（不涉本功能） |
| 撤销/重做 | board 快照含 `table`，恢复即一致 |
| 锁定/删除 | 继承节点通用语义；锁定禁编辑格子 |
| 节点 resize / 角度 | resize 按 T3 重算轨道（§3.5）；`angle` 只影响整体变换，不改数据 |

## 2. 四类节点映射（P0 只做"共用结构 + table 完整"）

| 类型 | `table` 用法（本版落地） | 专属语义（P1，本版不做） |
|---|---|---|
| **table** | 完整：标题条 + 数据网格（1..N 行 × 1..M 列）+ 编辑/增删/合并/列宽 | — |
| **table_uml** | 标题=类名；数据行=成员行；默认 2 列（列 0 名称、列 1 类型/说明）；可增删行 | 三段隔间（类名/属性/方法）分区行、可见性 +/-/# 标记、构造/静态标记 |
| **table_er** | 标题=实体名；默认 3 列（字段/类型/约束）；可增删行 | PK/FK 徽标（Badge 原子，§5）、关系基数标签 |
| **combined_fragment** | 标题=操作符标签（alt/opt/loop/par/break/…，自由文本）；`cells` 表达操作数区域（首列 guard、后续列内容）；默认 2 列 | 操作数分栏线、嵌套片段、与生命线/消息的 contain/cross 关系 |

四类共用同一套 §1 数据与 §3/§4 交互；类型差异仅体现在**默认列数/默认标题/默认列宽**与 P1 专属渲染，**不新增数据字段**。

## 3. 渲染

### 3.1 DOM 契约

| 元素 | class / 属性 | 说明 |
|---|---|---|
| 节点组 | 现有 `.node[data-node-id]` | 选择/拖动/缩放/工具栏沿用 |
| 标题条 | `.table-title-bar` + `.table-title[data-owner]` | 有 title 时渲染；高 `TITLE_H` |
| 网格线 | `line.table-grid` | 横竖各 N-1 条（跳过合并内部） |
| 单元格填充/边框 | `rect.table-cell[data-cell="r,c"]` | 透明填充 + 可选 `table.cell.style.fill_color`；**每格一个 rect**（命中区，`pointer-events:all`） |
| 单元格文本 | `.table-cell-text[data-cell="r,c"]` | `paint-order:stroke; stroke:#fff; stroke-width:2`；`pointer-events:none`（命中由 rect 承担） |
| 合并区域 | 锚格 rect 放大 + 文本居中；覆盖格不渲染 | 视觉上无内部线 |

### 3.2 布局与绘制顺序

1. 外框 `rect`（现有 `specialBody` box）→ 2. 标题条（若 title）→ 3. 单元格底/填充 → 4. 网格线（跳过合并内部）→ 5. 单元格文本 → 6. 选中框/端口（通用层）。
2. 列 x 前缀和 `col_sizes`；行 y = 标题条底部 + `row_sizes` 前缀和；合并区域 rect/文本用合并后的矩形。
3. 文本：`render.textW/wrap` 按 `格子宽 − 2*CELL_PAD` 换行，字号 `CELL_FS`；行数上限 `floor((格高−2*CELL_PAD)/lineH)`；超出→末行截断加 `…`（**计算式截断**，保证 DOM 文本可断言）；水平/垂直对齐默认 `left/mid`（可用 cell.text.horizontal_align 覆盖，v0.1 不暴露 UI）。
4. 空单元格：只画 rect + 不画文本；`data-cell` 始终存在（命中需要）。

### 3.3 合并渲染

- 锚格：rect 覆盖 `row_span×col_span` 区域，文本按合并区宽高换行居中。
- 覆盖格：**不产 rect**（无 `data-cell`），点击穿透到锚格区域（锚格 rect 范围覆盖）。
- 网格线：合并区域内部横/竖线跳过；区域边界照常绘制。

### 3.4 缩放/选中/层级

- 选中框、端口、拖拽、缩放柄、复制、删除、层级、连线全部沿用通用链路（`canvas.js` 不新增节点类型分支，仅新增**单元格命中**判定，见 §4.1）。
- 选中态：整表选中（不做单元格选中，Q3）。

### 3.5 resize 策略

节点 resize 结束时按 T3 等比缩放 `row_sizes`/`col_sizes`（比例 = 新尺寸/旧尺寸；取整残差入末轨；下限 MIN）；**不重排单元格内容**；resize 期间（拖柄）只实时按比例重绘，`pointerup` 后写盘一次。缩小到无法满足 MIN（如 2 行×MIN_ROW > bodyH）→ 允许视觉溢出但数据仍 clamp（toast「表格过小，行高已到下限」）。

## 4. 交互

### 4.1 双击分流（关键）

| 命中目标 | 行为 |
|---|---|
| `rect.table-cell[data-cell]`（单元格） | 打开**单元格文本编辑窗**（`#text-dialog`，`mode="cell"`，dataset：`ownerId`、`cellR`、`cellC`；标题「编辑单元格 R,C」；预填该格文本） |
| 表格其他区域（标题条/边框/空白） | 打开属性窗（现状 onDbl 行为） |
| 非表族节点 | 现状不变 |

实现：`canvas.js::onDbl` 在现有 `closest("[data-node-id]")` 之前先 `closest("[data-cell]")`；命中且节点属表族 → cell 编辑；否则走现状属性窗。`onDown`/点击选择不变（点格子 = 选整表）。

### 4.2 单元格编辑（复用 `#text-dialog`）

| 项 | 规则 |
|---|---|
| 打开 | 双击单元格（4.1）；锁定节点→toast 拒绝 |
| 保存 | 写 `cells` upsert（`(r,c)` 不存在则 push 再归一化）；文本 trim 为空→**删除该 cell 记录**（恢复空网格）；同步 `node.text` 不动（title 权威） |
| 取消/关闭 | 零写入（沿用 S108 的点击外部/Esc 关闭规则） |
| 特殊 | 编辑合并锚格=编辑合并区文本；编辑覆盖格不可达（无 rect） |
| width 副作用 | **禁止**沿用 `editText` 对节点宽度的自动重算（R-12）；只写 cell.text |

### 4.3 行列增删（右键菜单 + 属性窗双入口）

| 操作 | 触发 | 数据变化 | 断言点 |
|---|---|---|---|
| 插入行（当前行下方） | 右键单元格 → 菜单项 | `row_sizes.splice(r,0,平均行高)`；`row_index>r` 的 cell +1；跨该行的 merge 锚格 `row_span+1`（若锚格在 r 上方且覆盖 r） | 行数+1；受影响 cell 坐标迁移；合并扩展 |
| 删除行 | 同上 | 删除该行 cell；`row_index>r` 的 cell −1；锚格覆盖该行→`row_span−1`（=0 则删 merge）；`row_sizes.splice` | 行数−1；越界 cell 清理 |
| 插入列（当前列右侧）/删除列 | 同上 | 与行对称（`col_index`/`col_span`） | 列数±1 |
| 属性窗改行数/列数 | 属性窗数字输入 + `确定` | 增加→末尾追加平均尺寸；减少→从末尾删除（有内容行被删前 toast 确认并入 undo） | 行/列数一致；`cells` 无越界 |
| 菜单可见性 | 右键命中单元格才显示以上项；非单元格（标题条/边框）→ 不显示（由属性窗兜底） | — | 菜单项存在性 |

### 4.4 合并/取消合并（右键入口，免多选）

| 操作 | 规则 |
|---|---|
| 向右合并 / 向下合并 | 命中格为锚格；相邻格（右/下）必须是**普通格且无合并、无内容冲突**（右/下格有文本→toast 拒绝，避免丢数据）；成功→锚格 `merge_info{row_span:1,col_span:2}`（或向下）；删除被覆盖格记录 |
| 取消合并 | 仅当命中格是锚格且 `merge_info` 存在；删除 merge_info（覆盖格恢复为空普通格） |
| 限制 | 合并结果不得越界、不得与已有合并重叠（否则菜单禁用 + toast） |
| undo | 全部走通用快照（一次操作一次 update） |

### 4.5 列宽（行高）拖拽（P1，默认 v0.1 不做）

属性窗提供列宽数字列表（等分/逐列 px）作为 P0 入口；P1 才做网格线上拖拽（命中 ±3 屏幕px → 拖拽改相邻两轨、MIN 约束、pointerup 写盘）。**Q6 待裁决**。

### 4.6 属性窗结构（连线之外的新控件）

| 区域 | 内容 |
|---|---|
| 通用 | 填充/描边/线宽/线型（现状） |
| 表格区（仅表族） | 「标题」输入；「行数」「列数」数字（1–MAX）；「列宽」只读列表 `120 / 160 / …`（P1 变可编辑/拖拽）；合并状态提示（当前格是否锚格，由右键命中提供，属性窗不显示选中格） |
| 保存 | 一次 `update({table})`；行/列数缩减触发的删除走 §4.3 规则并 toast |

### 4.7 键盘 / 选择 / 确认

- 单元格级选择、方向键导航、Tab 换格：v0.1 **不做**（Q3）；点击格=选中整表，Delete=删整表（现状）。
- 快捷键沿用全局（undo/redo 覆盖表格操作）。

## 5. 原子/形式化视角（M1 在 Covenant 中的定位）

| 概念 | 映射 | 说明 |
|---|---|---|
| Region | 表格外框（`node` 几何） | 表格 = 一个有边界的区域，不是新原子 |
| 网格槽位 | `row_sizes`×`col_sizes` 的轨道系统 + `cells` 索引 | **M1 机制**：行列轴、span、坐标换算、命中区；供 table 族共用，未来可被其它"网格类"预设复用 |
| Label | `cells[].text` | 每个非空单元格是一个附着到槽位的 Label（`attach: {kind:cell, node, r, c}`） |
| contain（未来） | `cells[].children[]` | 单元格可含子节点（官方支持）；v0.1 仅预留字段，不实现交互（P1） |
| 槽位绑定语义 | v0.1：槽位可**内部寻址**（`data-cell`、数据 `(r,c)`），**不开放外部锚定**——连线仍锚节点边界（Q4）。未来开放时用 `attached_object:{id, slot:{r,c}}` 作为 attach 的细粒度 anchor，不新增关系类型 | 与 `atom-model` §11 附着协议兼容 |

**形式化结论**：节点类型 `table*` 只是"Region + 网格槽位预设 + 默认 Label/列宽"的 preset；M1 的槽位系统应是**独立机制**（`grid`），后续 combined_fragment 操作数、ER 字段列、甚至 mind_map 的表格化排布都可复用同一机制，而非各自硬编码。

## 6. R-xx → 代码位置 → 验收对照表（实现者逐条勾选）

| 勾 | 编号 | 实现点（可执行） | 代码位置 | 验收 |
|---|---|---|---|---|
| ☐ | R-01 | `createNode(表族)` 增 `table` 默认（title/row_sizes/col_sizes/cells）并同步 `node.text.text` | `data.js::createNode` + `defaultSize` | S139/S143 |
| ☐ | R-02 | **`normalize` 白名单新增 `table`**：深合并 + `normalizeTable` + §1.3 旧文本迁移 | `data.js::normalize` / `migrateLegacyTable` / `normalizeTable` | S144/S109 |
| ☐ | R-03 | T1–T8 不变量实现（轨道长度/下限/和=宽高/越界 cell/合并 clamp/覆盖格清理/排序去重/文本上限） | `data.js::normalizeTable` | S140/S141/S144 |
| ☐ | R-04 | 渲染：标题条 + 网格线 + 单元格 rect/text（DOM 契约 §3.1），替换现 `specialBody` 表族分支 | `render.js::specialBody` 拆 `tableBody` | S139/S143 |
| ☐ | R-05 | 合并渲染（锚格 rect 放大、跳内部线、覆盖格不渲染） | `render.js::tableBody` | S141 |
| ☐ | R-06 | 单元格文本换行/截断（计算式 `…`）、`data-cell` 命中 rect | `render.js` | S139/S145 |
| ☐ | R-07 | 双击分流：`closest("[data-cell]")` 优先 → cell 编辑；否则属性窗 | `canvas.js::onDbl` | S139 |
| ☐ | R-08 | 单元格编辑窗 `mode="cell"`（预填/保存 upsert/空删/取消零写入）；**禁宽度重算** | `ui.js::editText` | S139/S145 |
| ☐ | R-09 | 行列增删（4 项）数据变换 + 右键菜单项（仅单元格命中可见） | `context.js` + `data.js` 表格 ops | S140 |
| ☐ | R-10 | 属性窗表格区（标题/行数/列数/列宽只读）+ 保存 | `ui.js::openProperty/applyProperty` + `index.html` | S140/S143 |
| ☐ | R-11 | 合并/取消合并（右键 3 项，相邻普通格校验） | `context.js` + 表格 ops | S141 |
| ☐ | R-12 | resize 结束按比例重算轨道（T3，残差入末轨，MIN 下限） | `canvas.js` resize 结束 + `normalizeTable` | S146 |
| ☐ | R-13 | 四类默认映射（uml 2 列/er 3 列/fragment 2 列 + 默认 title） | `data.js::createNode` + 表格默认 | S143 |
| ☐ | R-14 | 锁定态禁编辑格子；删除/复制/层级沿用通用链路不回归 | `ui.js`/`canvas.js` 守卫 | S145/S109 |
| ☐ | R-15 | 导出/导入/undo roundtrip（含 merge/cells 顺序稳定） | `data.js` 全链路 | S144 |
| ☐ | R-16 | 旧数据迁移（S109 场景数据 `text` 拆分后仍可用） | `migrateLegacyTable` | S109/S144 |
| ☐ | R-17 | （P1，可选）列宽拖拽：命中网格线 ±3 屏幕px，改相邻两轨，MIN 约束 | `canvas.js` + `render.js` 命中 | S142 |
| ☐ | R-18 | 场景入库 S139–S146（`scenarios/`）+ 全量场景计数只增 | `board-reference/scenarios` | 全部 |
| ☐ | R-19 | **表格操作单一实现** `data.js::tableOps{setCell,insertRow,deleteRow,insertCol,deleteCol,merge,unmerge,resizeTracks,setTitle}`；`context.js`（菜单）/`ui.js`（属性窗）/`canvas.js`（resize）只调用，禁任一入口自行改 `table`（防双写漂移） | `data.js::tableOps` | S140/S141/S146 |
| ☐ | R-20 | **标题双写同步**：`table.title` 权威，`node.text.text` 镜像；创建/迁移/属性窗保存/旧文本编辑路径全部经 `setTitle` 同步（单元格编辑不改 title） | `data.js::tableOps.setTitle` + `ui.js` | S139/S143/S144 |

## 7. 验收场景（S139+；断言读 DOM + 数据，禁内部函数自证）

| # | 场景 | 操作 | 断言 |
|---|---|---|---|
| **S139** | 单元格编辑/回显 | 创建 table → 双击 (2,1) 输入「订单号」保存 → 重开该格 | `.table-cell-text[data-cell="2,1"]` 文本正确、几何在格内；`cells` 有该记录；`node.text` 不变（title 权威）；再次双击预填 |
| **S140** | 行列增删 | 右键单元格：(下)插入行 → 删除行 → 插列 → 删列；再用属性窗改行/列数 | 行/列数、`row_sizes/col_sizes` 长度、受影响 cell 坐标迁移、merge span 扩/缩、越界 cell 清理、DOM 网格线数一致；undo 逐步回滚 |
| **S141** | 合并/取消合并 | 右键 (2,1)「向右合并」→「向下合并」→「取消合并」；再对已有合并相邻格尝试合并 | 锚格 `merge_info` 正确；覆盖格无 `data-cell`；内部网格线消失/恢复；冲突时 toast 且数据不变 |
| **S142** | 列宽拖拽（P1 可选） | 拖网格线 20px | `col_sizes[i]/[i+1]` 变化且和=宽；MIN 约束；undo 恢复 |
| **S143** | 四类映射 | 分别创建 table/table_uml/table_er/combined_fragment | 默认列数（3/2/3/2）与默认 title 正确；均出现标题条 + 网格；`table` 字段存在 |
| **S144** | 导出/导入 roundtrip | 编辑 2 格+合并+改列宽 → `exportJSON` → `setBoard(import)` | `table` 全字段保留（cells 排序、merge、轨道）；渲染一致；旧文本表数据迁移后可编辑 |
| **S145** | 撤销/重做/锁定 | 编辑格子 → 增删行 → 合并 → 依次 undo/redo；锁定后双击格子 | undo/redo 与操作反向/正向一致；锁定拒绝编辑+toast；Delete 删整表 |
| **S146** | 缩放/移动/连线回归 | 拖动表格、四角缩放、连线到表格 | 轨道按比例重算（T3，和=新宽高）；移动=整表移动；连线仍锚节点边界；S109 原断言不回归 |

## 8. 裁决记录（Q1–Q6，**已裁决**）

用户 2026-12-13 确认：**Q1–Q6 全部按默认选项生效**（无修改）。实现者按"生效值"执行。

| # | 问题 | 用户裁决（生效值） |
|---|---|---|
| Q1 | 存储形态 | **A 内部精简**：`title/row_sizes/col_sizes/cells`，字段名对齐官方；不存 `meta/row_num/col_num` 派生值 |
| Q2 | 标题呈现 | **A 独立标题条**（高 36，不占 `row_sizes`，数据行从 r=1 起） |
| Q3 | 单元格级选择/键盘导航/Tab 换格 | **A v0.1 不做**（点格=选整表；列 P1） |
| Q4 | 槽位是否可被连线锚定 | **A v0.1 不开放**（仍锚节点边界，槽位仅内部寻址） |
| Q5 | 合并入口 | **A 右键「向右/向下合并、取消合并」**（免多选，相邻格冲突拒绝） |
| Q6 | 列宽入口 | **A v0.1 属性窗（只读/微调），网格线拖拽列 P1** |

## 9. 非目标

N1 单元格样式编辑器（仅保留 `cells[].style.fill_color` 数据与渲染，无 UI）；N2 单元格内嵌子节点交互（`children` 仅预留字段）；N3 单元格级连线锚定（Q4-A）；N4 table_uml 三段隔间/ER PK-FK 徽标/fragment 操作数分栏等**专属语义**（P1，见 §2）；N5 表格内查找/公式/排序/筛选；N6 导入导出 board-v1 API 严格校验（本规范只保证字段名与结构兼容）。
