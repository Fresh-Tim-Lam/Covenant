# 泳道布局（G7）实现方案 v0

> **状态**：设计稿（2026-12-09），待实现。**不改变现有行为**：只有声明 `frame.axis` 时启用。
> **关联**：[atom-model-v0.md](atom-model-v0.md) §8 G7、[schema-change-draft.md](../audits/declaration/schema-change-draft.md)（`frame.parent/overlap/axis/order` 已落 schema）、[namespace-model-v0.md](namespace-model-v0.md)。
> **用户裁决背景**：v0 必须包含空间语义（line/contact）；泳道=区域按轴/序排列成员，属 G7（`frame.axis+order` 机制已定，语义=轴含义/顺序值由声明）。

## 1. 问题（G7）

- `frame.axis`（horizontal|vertical）与 `frame.order`（member id 有序）已在 schema（`c174dea`）；
- 但 **layout 不消费**：`packages/layout` 只有 rank+pins，`frameBox` 是成员包围盒 → 声明了 axis/order 也不会排列；
- 结果：泳道图（用户故事地图的列、发布切片）只能靠手工 pins 摆，无法声明驱动。

## 2. 语义设计（v0）

| 声明 | 语义 | 布局行为 |
|---|---|---|
| `frame.axis: horizontal` | 横向泳道（**列**） | 每个 frame 成为一列；列内成员纵向排列；`frame.order` 决定**列从左到右**的顺序 |
| `frame.axis: vertical` | 纵向泳道（**行**） | 每个 frame 成为一行；行内成员横向排列；`frame.order` 决定**行从上到下**的顺序 |
| `frame.axis` 缺省 | 普通区域 | 现状（成员包围盒，不参与泳道排列） |
| `frame.order` 缺省 | 成员数组顺序 | 泳道内成员按 `order` 排列；无 order 按数组序 |
| `frame.parent` | 嵌套泳道 | **v0 不消费**（单层泳道；嵌套留 v1） |
| `frame.overlap` | 允许重叠 | **v0 不消费**（声明不报错，布局忽略） |

**约束**：同一文档混合 horizontal/vertical 泳道 → v0 只按各自轴排列，不做矩阵网格（矩阵留 v1）；泳道 frame 之间不重叠（布局时按顺序拼接）。

## 3. 布局算法（packages/layout）

```
输入：doc（elements/relations/frames/views）
1. 收集泳道 frame：frames 中 axis 存在者，按 axis 分组（horizontal/vertical）；
2. 对每组：
   a. 列/行顺序 = 组内 frame 按 order（无 order 按 frame 数组序）；
   b. 泳道尺寸 = max(成员包围盒, 最小列宽)；成员在泳道内按 order（无则数组序）排列；
   c. 相邻泳道间距 GAP（复用现有 gap 常量）；
3. 非泳道成员/关系：按现有 rank 布局，最后整体平移到不与泳道重叠的位置；
4. 输出：每个 frame 的 bounds + 成员坐标（与现有 layout 输出同形，viewer/render 无需改）。
```

**与现有布局的隔离**：无 `frame.axis` 的文档走原路径（字节级不变，golden 零 diff）。

## 4. 渲染与交互（packages/render / viewer）

- 渲染：复用现有 frame 渲染（标题栏 + 虚线边界）；泳道 frame 加"轴方向"视觉提示（如列头 / 行首加粗），由 `frame.axis` 驱动；**不新增静态元素**（样式通过现有 frame 属性/class）。
- viewer：frame 窗口显示「泳道方向：水平（列）」+「顺序：1/2/3」（`frame.order` 序号）；无 axis 不显示。
- 交互：泳道内成员拖动（v0 不做——拖拽布局是 P1-6 撤销/重排的一部分，留后续）。

## 5. 测试策略

| 层 | 用例 |
|---|---|
| layout 单测 | axis=horizontal 3 列 order 排列；axis=vertical 2 行；混合轴（各自排列不崩）；无 axis 走原路径（输出与旧快照一致） |
| golden | 无 axis 的 15 示例零 diff（固定列表不受影响） |
| DOM | frame 窗口显示泳道方向/序号；无 axis 不显示 |
| L5.5 剧本 | 新示例 `examples/atom-swimlane.cvn.yaml`（3 列泳道 + 成员）→ 渲染截图/窗口断言（Lead 亲跑） |

## 6. 边界（v0 不做）

- 嵌套泳道（`frame.parent`）、overlap 几何校验、泳道内拖拽、矩阵网格、自动列宽优化；
- 语义层：泳道"轴含义"（如"阶段 vs 优先级"）由命名空间声明（v1），v0 只做 axis/order 机制。

## 7. 实施顺序（建议）

1. layout：`packages/layout/src/swimlane.ts`（新，≤300 行）+ 单测；无 axis 走原路径；
2. render：frame 渲染加 axis 视觉提示（运行时/构建期，静态 SVG 尽量不变）；
3. viewer：frame 窗口方向/序号行（script 分片）；
4. 示例 + 剧本；
5. Lead 门禁（typecheck/test/golden/verify/build/L5.5）。

## 8. 风险

| 风险 | 缓解 |
|---|---|
| layout 改动波及所有文档 | 只有 `frame.axis` 存在才走新分支；无 axis 文档字节级不变（测试断言） |
| 前后端 gap/坐标系不一致 | 复用现有 layout 输出的 bounds/坐标结构，viewer 不新增几何逻辑 |
| golden 误伤 | golden 固定 15 示例（均无 axis），零 diff 可证 |
