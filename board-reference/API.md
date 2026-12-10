# board-reference API / 节点 JSON 参考

> 本参照实现的数据模型对齐飞书开放平台 **board-v1**；人类和 agent 都可以直接读写。
> 存储：`localStorage["covenant.board-reference.v1"]`；设置：`localStorage["covenant.board-reference.settings.v1"]` 持久化 `ownershipMode`（`first` / `later`，默认 `first`）；导出：顶部「导出」下载 `board-reference.json`；导入：顶部「导入」选择同一个 JSON。

## 1. 顶层结构

```json
{
  "version": "covenant/board-reference/v1",
  "whiteboard": {
    "id": "wb_reference_001",
    "title": "飞书画板参照",
    "theme": 1
  },
  "nodes": []
}
```

`nodes` 是节点数组。渲染按 `z_index` 从小到大叠放（越小越靠底）；`section` 永远在最底层图层；普通节点与 `paint` 合并为同一 z 排序层（置顶/置底对二者同时生效），`connector` 独立层。

## 2. 通用节点字段（对齐 board-v1）

| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string | 是 | 节点唯一 id（本实现示例 `shape_*` / `conn_*` / 自动 `rect_xxx`） |
| `type` | string | 是 | `composite_shape` / `text_shape` / `sticky_note` / `connector` / `paint` / `section`（第一批） |
| `parent_id` | string \| null | 否 | 容器父节点（第一批仅保留字段，未实现 group/table 容器） |
| `x` / `y` | number | 是 | 画布世界坐标（px，可负）；`connector` 仍保留，但几何由 start/end 决定 |
| `width` / `height` | number | 是 | 节点尺寸（px） |
| `angle` | number | 否 | 旋转角度（0/90/180/270；本实现支持任意数值旋转） |
| `locked` | boolean | 否 | 锁定后禁止拖动/缩放/删除/编辑文字 |
| `z_index` | number | 否 | 层级；工具栏「置顶/置底」会修改 |
| `text` | object | 否 | `{text, font_size, font_weight, horizontal_align, vertical_align, text_color}` |
| `style` | object | 否 | `{fill_color, fill_opacity, border_color, border_width, border_style, border_opacity}`；`border_width` 支持 `extra_narrow/narrow/medium/bold`，`border_style` 支持 `solid/dash/dot/none` |

`text` 缺省：居中/垂直居中、14px、regular。`style` 缺省：白底、蓝色细实线边框。

## 3. 各类型专属字段与示例

### 3.1 基础图形 `composite_shape`

`composite_shape.type` 取 7 种：`rect` / `round_rect` / `ellipse` / `diamond` / `triangle` / `hexagon` / `star`。

```json
{
  "id": "shape_a",
  "type": "composite_shape",
  "x": 100, "y": 160, "width": 190, "height": 92,
  "z_index": 1,
  "text": { "text": "需求澄清", "font_size": 14 },
  "style": { "fill_color": "#e8f1ff", "border_color": "#2563eb", "border_width": "narrow", "border_style": "solid" },
  "composite_shape": { "type": "round_rect" }
}
```

### 3.2 文字 `text_shape`

```json
{
  "id": "text_title",
  "type": "text_shape",
  "x": 96, "y": 72, "width": 300, "height": 42,
  "text": { "text": "飞书画板 · 核心能力参照", "font_size": 16, "horizontal_align": "left" },
  "style": { "fill_color": "transparent", "border_style": "none" }
}
```

### 3.3 便签 `sticky_note`

```json
{
  "id": "note_1", "type": "sticky_note",
  "x": 100, "y": 340, "width": 170, "height": 120,
  "text": { "text": "便签：先框选，再拖拽" },
  "style": { "fill_color": "#fff3b0" },
  "sticky_note": { "show_author_info": true }
}
```

### 3.4 分区 `section`

`section` 是**真容器**：子节点 `parent_id` 指向 section，子节点 `x/y` 是相对分区的坐标；移动 section 时子节点世界坐标自动跟随，删除 section 会级联删除子节点（以及挂在被删子节点上的连线）。section 也可嵌套 section（最多 5 层，坐标递归换算；拖父全后代跟随、拖子只子级跟随），`paint` 同样可作为子节点。

```json
{
  "id": "section_1", "type": "section",
  "parent_id": null,
  "x": 60, "y": 40, "width": 860, "height": 470,
  "z_index": 1,
  "style": { "fill_color": "#eef4ff", "border_color": "#8ab4f8", "border_style": "dash" },
  "section": { "title": "流程设计" }
}
```

子节点示例（世界坐标 = section.x + child.x）：

```json
{
  "id": "shape_a", "type": "composite_shape",
  "parent_id": "section_1",
  "x": 40, "y": 120, "width": 190, "height": 92,
  "composite_shape": { "type": "round_rect" }
}
```

在容器内放置新节点会自动写入 `parent_id` 并换算相对坐标。元素/画笔/**嵌套分区**主动拖拽/缩放时实时调用 `BR.data.settleContainer(id)`，按世界 bbox 与所有分区交集占对象面积的比例改归属：完全包含（≥99.5%）直接归；否则占比最大且差 ≥5% 归最大；差 <5% 归 `z_index` 最上；无相交解除并转绝对坐标；切换时世界坐标不变。分区创建/移动/缩放调用 `BR.data.settleAll()`：`first` 模式只给**无归属**对象做首次分配、已有归属不抢；`later` 模式对所有对象重算、可抢。嵌套分区候选必须是完整包含、排除自身后代以防环，父链深度≥5 时不继续嵌套。选中框提供四角 + 四边中点共 8 个 `.handle`（`data-handle` = nw/ne/sw/se/n/s/e/w）；边中点只改单维，左/上保持对边不动，最小尺寸 24px；元素/分区/画笔适用。所有可放置元素两点式创建，首点后显示对应预览并跟随鼠标，第二点完成。

### 3.5 连接线 `connector`

端点二选一：`attached_object`（吸附节点）或 `position`（自由坐标）。

```json
{
  "id": "conn_1", "type": "connector",
  "x": 0, "y": 0, "width": 1, "height": 1,
  "z_index": 20,
  "style": { "border_color": "#64748b" },
  "connector": {
    "start": { "attached_object": { "id": "shape_a", "snap_to": "right", "position": 0.35 } },
    "end":   { "attached_object": { "id": "shape_b", "snap_to": "left", "position": 0.5 } },
    "shape": "right_angled_polyline",
    "arrow_style": "triangle_arrow",
    "turning_point": []
  }
}
```

- `shape`：`straight`（默认）/ `right_angled_polyline` / `polyline` / `curve`。
- `arrow_style`：board-v1 的 14 种之一：`none/line_arrow/triangle_arrow/empty_triangle_arrow/circle_arrow/empty_circle_arrow/diamond_arrow/empty_diamond_arrow/single_arrow/multi_arrow/exact_single_arrow/zero_or_multi_arrow/zero_or_single_arrow/single_or_multi_arrow/x_arrow`（部分为近似 SVG marker）。
- `turning_point`：`[{x,y}]`，文档定义为相对起点偏移；本实现用于 `polyline`，`right_angled_polyline` 可留空自动走中点直角。
- `snap_to`：`top/right/bottom/left`；`position`：0–1，沿该边从左上/顶端的比例位置，缺省 0.5。每条线独立保存自己的 `position`；同元素同边多条线由 `BR.anchor.spread(nodeId)` 按最小 12px 错开，端点手柄可沿边拖动。非矩形形状由 `BR.anchor.point` 从中心向 bbox 目标点射线与真实形状边界求交（ellipse/diamond/triangle/hexagon/star），rect/round_rect 保持 bbox 边点。
- 连线交互为**点击-点击**：选中元素后点左侧“连线”工具即从该元素直接 pending；无选中时点第一次元素作为起点。点目标元素完成；点空白/Esc/起点自身取消，取消会**彻底退出连线状态**（`connectorTool=false`）。连接点仅作锚点显示，不再直接拖出。
- 拖到目标元素时目标边框与锚点高亮；工具栏“连线”按钮等价于对当前元素执行第一次点击。
- 路由：`attached_object.snap_to` 决定插入方向（top/bottom 末段竖直、left/right 末段水平），从锚点沿法线外走 20px stub；所有 `shape` 最终只输出 M/L 正交段（curve 字段保留兼容，渲染改为正交），并禁止连续 180° 折返。起终点同一对象（含 section）时生成外扩 30px 自环；普通元素（composite_shape/text_shape/sticky_note/paint）均作为障碍绕行，section 可穿过；section 本身可作起点/终点，端点落在分区边界。允许水平×垂直交叉，仅同向平行段受最小距离约束；交叉点由渲染层输出 `.cross-mark`：与任一线端点/拐点重合为 `solid`（实心），纯路由穿越为 `empty`（空心），屏幕固定 8px。自由端点拖拽 10px 内会吸附到其它连线的端点/线段；≥2 个自由端点共享同一世界坐标时输出 `.junction-mark`（屏幕固定 10px），拖动该标记会同步移动所有共享端点。`BR.route.layout` 做全局同向段冲突检测（最小距离 ≥8px）并按 10px 轨道递增偏移；`BR.route.pairOffset` 保留同对元素偏移。

### 3.6 画笔 `paint`

```json
{
  "id": "paint_1", "type": "paint",
  "x": 90, "y": 630, "width": 315, "height": 8,
  "z_index": 30,
  "paint": {
    "type": "highlight",
    "lines": [{ "x": 90, "y": 630 }, { "x": 250, "y": 630 }, { "x": 405, "y": 635 }],
    "width": 18,
    "color": "#fbbf24"
  }
}
```

`paint.type`：`highlight` / `marker`；`lines` 是世界坐标点序列；`width` 1–43。

## 4. Agent / 人写入接口（`window.BoardReference`）

打开页面后，在 DevTools Console 或通过 Chrome DevTools Protocol 执行：

```js
// 读取完整画板
const board = BoardReference.getBoard();

// 追加节点（返回新节点 id）
BoardReference.addNode({
  id: "shape_api_1",
  type: "composite_shape",
  shape: "round_rect",           // 或 composite_shape: {type:"round_rect"}
  x: 500, y: 300, width: 180, height: 90,
  text: "Agent 写入的节点",
  style: { fill_color: "#e7f7ef" }
});

// 修改
BoardReference.updateNode("shape_api_1", { x: 560, y: 340, text: "已移动" });

// 删除
BoardReference.removeNode("shape_api_1");

// 连线（端点可用 attached_object 或 position）
BoardReference.addConnector(
  { attached_object: { id: "shape_a", snap_to: "right" } },
  { attached_object: { id: "shape_c", snap_to: "left" } },
  { flow: "right_angled_polyline", arrow: "triangle_arrow" }
);

// 整体替换（导入）
BoardReference.setBoard(JSON.parse(jsonText));

// 导出 / 选中 / 适合内容
BoardReference.exportJSON();
BoardReference.selectNode("shape_a");
BoardReference.fit();
```

- 所有写操作立即写 localStorage；刷新页面仍在。
- `text` 既可传字符串，也可传 board-v1 `Text` 对象。
- `style` 与节点已有样式合并；`composite_shape` 可传入 `composite_shape:{type}` 或便捷 `shape`。
- 节点 id 建议 agent 自己保证唯一；重复 id 会导致渲染重复，不自动去重。
- 接口不提供实时协作/远程同步；只操作当前浏览器本地画板。

## 5. 导入 / 导出 JSON

1. 顶部「导出」→ 下载 `board-reference.json`。
2. 编辑 JSON（必须含 `nodes` 数组；`version` 可省略）。
3. 顶部「导入」→ 选择文件；导入后会按 `normalize()` 补齐基础字段并写入 localStorage。

## 6. 手动验证 API

在 Console：

```js
BoardReference.addNode({ type: "sticky_note", x: 100, y: 500, width: 180, height: 120, text: "API 便签" });
BR.render.draw();
```

节点应立即出现在画布，并在左侧「画布元素」列表出现。
