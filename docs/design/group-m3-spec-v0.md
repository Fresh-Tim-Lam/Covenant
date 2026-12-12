# group 归属 / 成组 + M3 归属树机制规范 v0.1

> **状态**：v0.1 **已生效**（2026-12-13，用户裁决 Q1–Q7 全部按默认；Lead 2026-12-13 确认）。实现按 §6「R-01…R-21」逐条勾选交付。
> **用户裁决（2026-12-13，逐字结论）**：Q1 删除组级联（同 section）；Q2 缩放组成员位置等比/尺寸不变；Q3 锁定级联；Q4 成员优先单选（组=归属边界）；Q5 层级对组+后代同步；Q6 成组过滤连线与画笔；Q7 group 拖出门槛 0.5（section 保持现状）。
> **依据**：`docs/design/complex-node-gap-analysis-v0.md`（P0-2：`group`/`life_line` 官方为容器类型，`parent_id` 现仅服务 section）；飞书 board-v1 [数据结构](https://open.feishu.cn/document/docs/board-v1/data-structure.md)（容器类型 `section/table/group/life_line`；节点 `parent_id` + 只读 `children`）；`atom-model-v0.md`（Region + contain + attach）；现状读码 `board-reference/{data,canvas,context,ui,render}.js`。
> **范围**：M3 归属树（Region 容器统一 + 自动归属管线）+ group 成组/解组与其移动/缩放/删除/复制/层级语义 + UI 入口；`life_line` 挂 `activation` 仅**预留接口**（P1-5 实现）。**不含**：table 单元格 children（另一机制，见 table-m1-spec）、真实时序自动布局。
> **基线**：section 现有归属管线为**必须保持**的回归（`S10/S38/S43/S109` 等现有场景不回归）；`ownershipMode` 先占有/后来者 两种模式语义不变。

## 0. 术语与常量

| 术语 | 定义 |
|---|---|
| Region 容器 | 可含成员的节点：现为 `section`；本规范新增 `group`（官方容器类型）；`life_line` 预留 |
| 成员 | `child.parent_id === container.id` 的**直接**子节点（不含后代） |
| 归属管线 | 拖拽/缩放/导入后把节点自动挂到容器的规则集（现 `data.js::settleContainer/settleAll/migrateContainers`） |
| 成组 | 由多选元素生成一个新 `group`（bbox 包住），成员改为其直接子节点；**显式归属**，不受先占有/后来者影响 |
| 解组 | 删除 `group`，直接成员上移到 `group.parent`，世界坐标不变 |
| 容器优先级 | 自动归属时多容器竞争：重叠比 → 全包含 → z → 创建先后（沿用现有 tie-break） |
| 常量 | `DETACH_RATIO=0.5`（group 专用：成员中心在外且重叠比 <0.5 → 解除归属）；`MAX_DEPTH=5`（与 section 一致）；`GROUP_MIN_SIZE=24`；组默认名 `"分组"` |

## 1. M3 归属树（Region 统一）

### 1.1 数据模型（不新增节点专属字段）

| 项 | 规则 |
|---|---|
| 结构 | 唯一归属边 = `node.parent_id`（board-v1 字段）；`children` 为只读派生，不落盘 |
| group 字段 | **不新增** `node.group`：组名用 `node.text.text`（默认「分组」）；样式用通用 `node.style`（边框/填充/线宽/线型）；可折叠等 P1 再加字段 |
| 容器清单 | **唯一来源** `data.js::REGION_TYPES = ["section","group"]`（P1-5 追加 `"life_line"`）；所有归属逻辑读该清单，禁止各处写 `type==="section"` 分支 |
| 成员判定 | `isMember(child, c) === child.parent_id === c.id`；`members(c) = nodes.filter(parent_id===c.id)` |
| 嵌套 | 允许 group 嵌套 group/section；`depth` 定义与 `depthOf` 一致（沿 parent 链）；**上限 `MAX_DEPTH=5`**（超出不成组/不归属，toast） |
| 防环 | 归属前检查新父链不含自身（复用 `depthOf` 的 `seen` 环保护）；成组时同理 |
| z 不变量 | `group.z_index < min(直接成员.z_index)`；成组时 `group.z = minZ − 1`；层级操作按 §1.7 |

### 1.2 自动归属规则（扩展 `settleContainer`）

| 步 | 规则 |
|---|---|
| 1 候选 | `REGION_TYPES` 中、非自身/非自身后代、与节点有重叠（`overlap>0`）的容器；容器节点（section/group）自动归属他人要求重叠比 ≥0.995（沿用 section 现状） |
| 2 比例 | `ratio = 重叠面积 / 节点面积`；**group 候选额外门槛**：节点中心在 group 内 **或** `ratio ≥ DETACH_RATIO` 才入选（否则视为拖出，不吸附；section 候选沿用现规则，避免回归） |
| 3 择优 | `max(ratio)` → 全包含（≥0.995）优先 → 差值 <0.05 视为并列 → `z_index` 高者 → 创建顺序**后**者（现 `b.idx - a.idx`，即后来者赢）；**容器类型不同**时：显式 `group` 优先于 `section`（用户手动成组语义 > 区域边界；同分时先按类型再按上述 key） |
| 4 写回 | `parent_id = 命中容器`；`x/y = 世界坐标 − 容器世界原点`（取整）；脱离时 `x/y = 世界坐标` |
| 5 触发点 | 节点拖动结束、节点缩放结束、容器拖动/缩放结束（`settleAll` 或 `settleContainer`）、导入 `migrateContainers`；**成组/解组为显式操作，不走此管线** |
| 6 模式 | `ownershipMode="first"`（默认）：仅无父节点者自动归属；`"later"`：全部重算（后进入者抢占）——语义保持现状 |

### 1.3 嵌套 / 深度 / 与 section 的关系

- **统一 Region 机制**：section 与 group 共用 `parent_id`、归属管线、世界坐标换算、删除/复制/undo 链路；差异仅在**表现层**（§4.3）与**成组来源**（group 可由成组创建，section 由拖框/工具创建）。
- section 的"仅 99.5% 全包含才可嵌套"规则保留；group 嵌套同样走该规则（除显式成组直接把 region 设为成员，成组时对 region 成员也允许，但深度受 `MAX_DEPTH` 限制）。
- 归属冲突：元素同时落在 section 与 group 内时，默认挂**最内层**容器（ratio/面积最小的候选优先，见 §1.2 步 3 的候选择优——`sectionAt/settle` 已按面积升序）。

### 1.4 删除

| 场景 | 行为（默认 Q1-A） |
|---|---|
| 删除 group | **级联删除直接/间接成员**（现 `data.js::remove` 的 doomed 递归逻辑天然覆盖，与 section 一致）；连线按现有规则随端点删除/降级 |
| 删除 section | 保持现状（级联） |
| 删除成员 | 仅删该节点，组保留（成员数减一） |
| Q1-B（待裁决） | 若用户选"删除组保留成员"→ 删除前先把直接成员 `parent_id` 上移、坐标回世界坐标，再删 group（实现分支预留） |

### 1.5 移动 / 缩放 / 层级

| 操作 | 语义 |
|---|---|
| 拖动 group | 只改 `group.x/y`；成员存**相对坐标**→ 自动跟随（`worldOf` 现成）；不写成员坐标 |
| 缩放 group（Q2-A 默认） | 组边界改宽高；**直接成员世界位置按比例跟随**（相对坐标 × 比例），成员自身 `width/height` 不变；嵌套组递归同规则（P1 可升级为尺寸等比） |
| 层级 front/back（Q5-A 默认） | 对 group 及其全部后代**同步偏移**同一 delta，保持相对顺序与"组在成员下"不变量；section 仍固定底层层（现状） |

### 1.6 复制

- 复制 `group` = **组 + 全部后代**深拷贝：新 id、`parent_id` 重映射、相对坐标保持、组内 z 偏移保持；复制 `section` 同理（修复现状"只复制框"）。
- 复制多选中同时含 group 与其成员：按**祖先去重**（只处理祖先，成员随祖先复制，不重复）。
- 含 `seg_ref` 端点连线的复制拒绝规则不变（v0.4 §2.9），组内连线不参与成组/复制扩展。

### 1.7 导出 / 导入 / undo

| 链路 | 规则 |
|---|---|
| 导出 `exportJSON` | `parent_id` 原样保留（不需新字段） |
| 导入 `normalize` | `migrateContainers` 扩展为**两遍**：先 section/group 容器本身（按现有规则吸附），再普通节点（可用容器已就位）；导入顺序无关；遇到父缺失→清 `parent_id` 并回世界坐标；环→断开 |
| undo/redo | 成组/解组为**单次原子操作**（add group + N 次 parent 更新合并为一次 `update`/批量 `add` 后一次 `save`），快照完整还原 |

## 2. 成组 / 解组

### 2.1 入口

| 入口 | 行为 |
|---|---|
| 右键菜单（选中 ≥2 元素） | 新增「成组 Ctrl+G」；选中单个 group 时新增「解组 Ctrl+Shift+G」 |
| 快捷键 | `Ctrl+G` 成组；`Ctrl+Shift+G` 解组（`canvas.js::onKeyDown`，输入框聚焦时不触发） |
| 选中工具栏 | 选中 ≥2 时显示「成组」按钮；选中 group 时显示「解组」（`index.html` 新增 2 按钮 + `ui.js::showToolbar` 可见性） |
| 元素工具栏（group 自身） | edit（改名）/duplicate/lock/front/back/delete + 「解组」 |

### 2.2 成组算法（`data.js::groupSelection(ids)`）

1. 过滤：丢弃 `connector`/`paint`（连线/画笔不参与成组，toast「连线/画笔不参与成组」）；至少 2 个有效节点，否则拒绝。
2. 计算成员世界 bbox 并集 → 新 group：`x/y = bbox 左上`，`width/height = max(bbox, GROUP_MIN_SIZE)`。
3. 新 group：`type="group"`、`text="分组"`、`z = min(member.z)−1`、`parent_id` 由归属管线决定（bbox 全含于某容器时挂该容器；否则顶层）。
4. 成员：`parent_id=group.id`；`x/y = 世界坐标 − group 原点`（保持世界位置不变）；z 相对顺序不变。
5. 原子写：一次批量 add/update + 一次 `save`；undo 一步还原。
6. 边界：成组后若组整体落在 section 内，组自动挂 section（普通归属），成员**不**再直挂 section（树内只有一条边）。

### 2.3 解组算法（`data.js::ungroup(groupId)`）

1. 取直接成员；`parent = group.parent_id`（可为空）。
2. 成员 `parent_id = parent`；`x/y = 世界坐标 − parent 世界原点`（世界位置不变）。
3. 删除 group（**不**级联，因成员已上移；不复用 `remove` 的 doomed 逻辑）。
4. 嵌套 group 作为成员时保留其内部关系（只上移一层）。
5. 原子写 + 一次 save；undo 一步还原。

### 2.4 成组后的交互语义（全表）

| 操作 | 语义 |
|---|---|
| 移动 | §1.5（带走成员） |
| 缩放 | Q2-A：成员位置按比例、尺寸不变（默认）；Q2-B：位置+尺寸等比；Q2-C：仅边界 |
| 删除 | Q1-A 级联（默认）/ Q1-B 保留成员 |
| 复制 | §1.6 递归 |
| 组内元素单独选中/编辑 | Q4-A（默认）：**成员优先单选**，可正常编辑/连线；组只是归属边界（与 section 一致）。Q4-B：组锁定模式（点成员=选整组，双击进入组内） |
| 锁定 group | Q3-A（默认）：级联锁（成员禁拖/禁编辑，但可单选查看）；Q3-B：仅组自身锁定 |
| 组内成员被拖出 | 归属管线按 §1.2 判定：中心在外且 ratio<DETACH_RATIO → 解除 parent（组保留） |

## 3. life_line 挂 activation（仅预留接口，P1-5 实现）

| 项 | 设计（本版不实现，仅固化接口形状） |
|---|---|
| 归属 | `activation.parent_id = life_line.id`；life_line 加入 `REGION_TYPES`（P1-5 启用） |
| 吸附规则 | `attachRule("life_line") = { axis:"y", x:"center-of-lifeline", y:"relative-to-head" }`：激活块 y 相对生命线头，x 居中于竖线；拖动生命线→激活块跟随；缩放只改线长不改 x |
| 删除/解绑 | 删除 life_line → 激活块级联（与 Q1 同策略，P1-5 按当轮裁决）；暂不在本版接线 |
| 程序约束 | 归属规则以 `REGION_TYPES` + `attachRule(type)` **表驱动**，`settleContainer` 不分 `type` 分支；activation 因此无需新机制 |

## 4. UI

### 4.1 入口与操作表（见 §2.1）；成员高亮

- 选中 **group** 时，在 overlay 层为其**直接成员**画虚线包围框（`.group-member-outline`，1px 虚线、高亮色、`pointer-events:none`）；嵌套组的成员不重复画（只画直接成员；嵌套组自己可选后再画其成员）。
- hover group 同样显示（可选，P2）；选中 group 时组自身边框加粗（现状选中样式）。

### 4.2 属性窗（group）

| 区域 | 内容 |
|---|---|
| 通用 | 填充/描边/线宽/线型（现有属性窗字段） |
| 文本 | 「名称」输入（= `node.text.text`，默认「分组」）→ 写 `text` |
| 只读 | 成员数（`members(group).length`）、嵌套深度（`depthOf`） |
| 不提供 | 成员列表管理（P2；成员通过画布拖入/拖出） |

### 4.3 group 视觉（表现层）

- bbox 圆角矩形：`stroke-dasharray` 虚线、填充默认透明（`fill_opacity ≤15`）、无标题条（与 section 不同）；名称绘制在 **bbox 左上角外侧/上方** 小字（`.group-name`），避免遮挡成员。
- section 表现保持不变（实线/标题条/底层）；二者代码共用 Region 逻辑、渲染分支不同（`render.js::specialBody`）。
- **命中规则（与 section 一致，即"可穿规则"）**：成员 z 在上优先命中成员；组空白/边界命中组自身（虚线框即提示）；不做"穿透到画布"——与 section 现状一致，只保证成员优先，避免选中歧义。

## 5. 原子/形式化视角

| 概念 | 映射 | 说明 |
|---|---|---|
| group / section | **Region**（同一原子，两种表现） | 都不新增原子/结构关系；差异是 `region_kind`（presentation）与创建入口 |
| contain | 唯一结构关系：容器 → 成员 | `parent_id` 承载；`children` 只读派生；不引入新关系 |
| 成组 | 原子操作：创建 Region + 批量 contain | 不是新类型语义；解组=撤销 contain + 删 Region |
| 未来声明式约束 | `preset.group = { contains: [composite_shape, text_shape, sticky_note, table*, group, section], minChildren: 2, presentation: "bbox-dashed", attach: "bbox" }`；`preset.lifeline = { attachRule:{axis:"y",...} }` | 由**形式化定义层（namespace/element-factory）声明**，程序只读：容器允许含哪些节点类型、最少成员数、表现与吸附规则；禁止在 `settleContainer`/渲染里硬编码业务类型清单 |
| 与 table cells 的关系 | table cell `children` 是"**槽位化 contain**"（M1，另一机制）；group/section 是"**自由 contain**"（M3） | 二者共享 `parent_id` 世界坐标链与删除/复制/undo 管线；M1 完成后，M3 是通用树机制、M1 是其槽位特例 |

**结论**：`group` 不应作为新硬编码类型扩展；它是 **Region 的第二种表现**，能力由 M3 归属树机制提供；"组必须包含哪些元素类型/最少几个"由声明层配置，程序只消费声明。

## 6. R-xx → 代码位置 → 验收对照表（实现者逐条勾选）

| 勾 | 编号 | 实现点（可执行） | 代码位置 | 验收 |
|---|---|---|---|---|
| ☐ | R-01 | `REGION_TYPES=["section","group"]` 单一来源；替换全部 `type==="section"` 归属判断 | `data.js` 顶部常量 + `sectionAt/settleContainer/settleAll/migrateContainers` | S149/S156 |
| ☐ | R-02 | `settleContainer` 候选改为 `REGION_TYPES`；group 候选加 `DETACH_RATIO/center` 门槛；显式 group 优先于 section；section 规则保持不回归 | `data.js::settleContainer` | S149/S156 |
| ☐ | R-03 | `migrateContainers` 两遍导入（先容器后节点）+ 父缺失/环清理 | `data.js::migrateContainers` | S155 |
| ☐ | R-04 | `groupSelection(ids)`：过滤连线/画笔、bbox、z=minZ−1、父归属、相对坐标、原子写入 | `data.js::groupSelection` | S147 |
| ☐ | R-05 | `ungroup(id)`：成员上移、世界坐标回算、删组不级联、原子写 | `data.js::ungroup` | S150 |
| ☐ | R-06 | 删除策略 Q1-A 级联（现有 `remove` doomed 已覆盖，补断言）；Q1-B 分支预留 | `data.js::remove` | S152 |
| ☐ | R-07 | 复制递归 `collectSubtree`（duplicateSelection/paste）：id 重映射、祖先去重 | `canvas.js::duplicateSelection` + `context.js::copy/paste` | S153 |
| ☐ | R-08 | 移动带走：拖 group 只改组坐标（断言成员 world 跟随；无需额外写码，补测试） | `canvas.js` 拖拽 + `data.js::worldOf` | S148 |
| ☐ | R-09 | 缩放 Q2-A：成员相对坐标按比例重算（resize 结束一次写盘）；嵌套递归 | `canvas.js` resize 结束 + `data.js` 辅助 | S148/S154 |
| ☐ | R-10 | 深度 ≤5 + 防环（成组/归属共用 `depthOf` 语义） | `data.js::groupSelection/settleContainer` | S151 |
| ☐ | R-11 | group 渲染（bbox dashed + 左上名称）与成员虚线框 overlay | `render.js::specialBody` + 选中 overlay | S147 |
| ☐ | R-12 | z 不变量 + front/back 对组+后代同步偏移 | `data.js`/`context.js::front/back` | S154 |
| ☐ | R-13 | 右键菜单：成组/解组（多选与 group 命中时出现） | `context.js::nodeItems/onItem` | S147/S150 |
| ☐ | R-14 | 快捷键 `Ctrl+G`/`Ctrl+Shift+G`（输入框聚焦不触发） | `canvas.js::onKeyDown` | S147/S150 |
| ☐ | R-15 | 选中工具栏「成组」「解组」按钮 + 可见性 | `index.html` + `ui.js::showToolbar/onToolbarClick` | S147/S150 |
| ☐ | R-16 | group 属性窗：名称/样式/成员数只读 | `ui.js::openProperty/applyProperty` | S147 |
| ☐ | R-17 | 选择语义：成员优先单选（Q4-A）；组边界可点（填充透明时命中 rect） | `canvas.js::onDown`/`render.js` | S147 |
| ☐ | R-18 | 导出/导入/undo roundtrip（parent_id/嵌套/成组原子 undo） | `data.js` 全链路 + `app.js` | S148/S155 |
| ☐ | R-19 | `attachRule(type)` 表驱动接口 + `life_line` 预留（不接线、不改行为） | `data.js` 常量/接口 | 静态检查 + P1-5 |
| ☐ | R-20 | 场景入库 S147–S156 + 全量场景计数只增（S109 等不回归） | `board-reference/scenarios` | 全部 |
| ☐ | R-21 | **锁定 group 级联锁（Q3-A）**：`group.locked` 时其直接/间接成员按锁定语义拒绝拖动/编辑（选中查看允许）；解锁逐级恢复；不写成员 `locked` 字段（用祖先链判定） | `canvas.js::onDown` 拖拽过滤 + `data.js::isLockedByAncestor` + `ui.js` 守卫 | S154/S145 系列 |

## 7. 验收场景（S147+；断言读 DOM + 数据，禁内部函数自证）

| # | 场景 | 操作 | 断言 |
|---|---|---|---|
| **S147** | 成组 | 框选/Shift 选 3 个元素 → Ctrl+G | 新增 `type=group` 节点，bbox 包住成员；3 成员 `parent_id=group.id`；成员世界坐标不变；组 `z=minZ−1`；undo 一步还原 |
| **S148** | 移动带走 / 缩放 | 拖 group 100px；再拖角缩放 1.5x（Q2-A） | 移动：成员相对坐标不变、世界坐标跟随；缩放：成员世界位置按比例、自身宽高不变；均一次 undo 还原 |
| **S149** | 拖入/拖出 | 元素拖入 group；再拖出到组外（中心在外、ratio<0.5）；切换 ownershipMode=later 重复 | 拖入→`parent_id=group`；拖出→`parent_id` 清除、坐标回世界；first 模式已有父不抢占、later 模式重算 |
| **S150** | 解组 | 选中 group → Ctrl+Shift+G | group 删除；成员 `parent_id` 回 group.parent（或空）、世界坐标不变；嵌套组成员关系保留；undo 还原 |
| **S151** | 嵌套 / 深度 | group 套 group 两层；再构造第 6 层 | 两层父子正确、世界坐标正确；第 6 层拒绝（toast）且不产生环 |
| **S152** | 删除 | 删除 group（Q1-A 默认） | 组与全部后代入 doomed 删除；undo 完整恢复；删除单个成员时组保留、成员数减一 |
| **S153** | 复制 | 复制 group（Ctrl+D / 右键复制 / 粘贴） | 组+全部后代副本、新 id、parent 重映射、相对坐标保持、世界位置偏移 24px；多选含组与成员时不重复复制 |
| **S154** | 层级 / 选择 | 对 group 置顶、再点成员 | 组与后代 z 同步偏移、组仍在成员下（成员可点）；点成员=选成员（Q4-A）；组边界可选中组 |
| **S155** | 导出/导入 | 嵌套 group + 成员 → export→import | `parent_id`/嵌套/世界坐标保留；导入后成组关系完整；不产生孤父；旧数据无 parent 的 group 顶层 |
| **S156** | 与 section 共存 | 元素同时落在 section 与 group 内；group 整体在 section 内 | 元素挂最内层（group）；group 挂 section；成员不直挂 section；S109/S10/S38/S43 等现有归属场景不回归 |

## 8. 裁决记录（Q1–Q7，**已裁决**）

用户 2026-12-13 确认：**Q1–Q7 全部按默认选项生效**（无修改）。实现者按"生效值"执行。

| # | 问题 | 用户裁决（生效值） |
|---|---|---|
| Q1 | 删除 group 时成员 | **A 级联删除**（与 section 一致） |
| Q2 | group 缩放语义 | **A 边界缩放 + 成员位置等比 + 成员尺寸不变** |
| Q3 | 锁定 group | **A 级联锁**（成员禁拖/禁编辑，选中查看允许） |
| Q4 | 组内成员点击 | **A 成员优先单选**（组=归属边界，与 section 一致） |
| Q5 | 层级 front/back | **A 组+全部后代同步偏移** |
| Q6 | 选中含连线/画笔时成组 | **A 忽略连线/画笔**（toast 提示，仅图形参与） |
| Q7 | 拖出判定门槛 | **A 仅 group 用 `DETACH_RATIO=0.5`/中心门槛，section 保持现状**（防回归） |

## 9. 非目标

N1 不做组内成员列表/成员管理面板（P2）；N2 不做 group 折叠/展开（P1）；N3 不做连线随组成组（连线端点自动改写，P2）；N4 不做真实时序自动布局（life_line/activation 仅预留接口，P1-5）；N5 不改 table 单元格 children 机制（M1 独立）；N6 不做跨画板/跨分区引用。
