# 原子模型 v0（Atom Model：节点 / 线 / 区域 / 标签）

> **用途**：定义 Covenant 图元素的四种原子、原子间关系、交互行为与"组合表达能力"设计原则；作为元素工厂（Element Factory）的结构基础。
> **目标读者**：元素工厂实现者、viewer 交互实现者、agent 接口设计者；Lead 决策者。
> **状态**：概念草案（2026-12-08），**不含 schema 变更**；用户已确认四原子划分。
> **关联**：[element-factory-v0.md](element-factory-v0.md)（由本模型生产元素）、[namespace-model-v0.md](namespace-model-v0.md)（元素命名空间=模具）、[format-spec-v0.md](format-spec-v0.md)（ElementDef/RelationDef/frames/annotations）。

---

## 1. 四种原子

| 原子 | 定义 | 形状/样式来源 | 对应 schema |
|---|---|---|---|
| **节点 Node** | 图上的"东西"：方框、圆、圆柱、人形、菱形、3D 盒… | `shape` 枚举（约 10 种） | `elements` |
| **线 Edge** | 连接节点的"关系"：实线/虚线/点线、箭头/双向/无向、可多段 | `line` 枚举（约 8 种） | `relations` |
| **区域 Region** | 把节点圈成一组：边界框、泳道、系统边界；可嵌套 | `region` 枚举（约 3 种） | `frames`（+ `element.parent`） |
| **标签 Label** | 文字：节点名、边名、独立注释 | `label` 枚举（约 3 种） | 元素 `name` / 批注 / `canvas` |

**边界**：图种（C4/时序/状态机/DFD/ER…）不是原子，是"原子 + 布局"的预设组合（`diagram-taxonomy.md` §3 已论证）。

## 2. 设计模式

| 模式 | 落点 | 说明 |
|---|---|---|
| **组合 Composite** | 区域 | 区域 = 子节点 + 子区域（可嵌套）；区域不是新类型，是节点的容器 |
| **原型/工厂 Prototype + Factory** | 四原子 | 命名空间=模具（ElementSpec），工厂生产实例（见 element-factory-v0） |
| **关联 Association** | 线、标签 | 线连节点（from/to）；标签附任意图元（target）——统一"附着"协议 |
| **访问者/投影 Visitor/Projection** | 视图 | 同一原子集被不同布局器投影成不同图；**原子不变、投影变** |

## 3. 原子关系（只有 5 种）

| 关系 | 语义 | 基数 | 现有支持 |
|---|---|---|---|
| `connect` | 线连接节点 | 线 → from/to | `relations.from/to` |
| `contain` | 区域包含节点/区域（可嵌套） | 区域 → N | `element.parent` / `frames` |
| `attach` | 标签附着到任意图元（节点/线/区域/视图） | 标签 → 1 | `annotation.target` |
| `cross` | 线穿过区域边界 | 线 ⇄ 区域（布局期） | 无显式；v0 布局计算 |
| `share` | 线共享端点/段 | 线 ⇄ 线（布局期） | 无显式；v0 布局计算 |
| `junction` | **线连"线上的点"**：用 junction 节点（节点的特殊样式 `node_style: junction`）转接 | junction 节点 → 多条线 | ✅ 已实现（`topology/junction` 示例）；语义=分叉/汇合/总线 |
| `adjacent`（空间） | 两框贴边/共享边界（无线连接） | 几何接触 | v0 **布局吸附**（不推断语义）；v1 语义化 |
| `overlap`（空间） | 区域/实体重叠（共享/交叉） | 几何重叠 | v0 布局计算；v1 语义化 |
| `flush`（空间） | 区域边界与实体框对齐贴合 | 几何对齐 | v0 布局吸附；v1 语义化 |

**不变量**：不允许出现第 6 种**结构**关系（结构关系 = connect/contain/attach/cross/share 五种）；`junction` 是节点样式而非结构关系；`adjacent/overlap/flush` 是空间关系，默认只是视觉/布局、不推断语义，v0 起由命名空间 `contact` 段声明语义（用户裁决 2026-12-08）。新语义（如"依赖""包含"）通过**线的 kind** 表达，不新增结构关系。

### 3.1 关系表达光谱

| 表达方式 | 例子 | 语义强度 | 承载 |
|---|---|---|---|
| 显式线 + kind | 服务 A 调用服务 B | 强 | `relations` |
| 嵌套/包含 | 服务在系统边界内 | 强（归属） | 区域 contain |
| junction 转接 | 总线分叉到两个服务 | 强（拓扑） | junction 节点 |
| 接触/贴合（无线） | 两个框贴边（同层/紧耦合） | 中（**默认不推断，需声明**） | 几何 + v1 声明 |
| 重叠 | 两个区域重叠（共享职责） | 特殊 | 几何 + v1 声明 |
| 邻近/对齐（不接触） | 同列排列 | 弱（通常无语义） | 布局 |

**设计原则**：连接方式越"隐式"，语义越需要**显式声明**；否则相同几何会被错误解读。

## 4. 交互行为（七操作 × 四原子）

| 操作 | 节点 | 线 | 区域 | 标签 |
|---|---|---|---|---|
| 创建 | 选形状 → 点/拖画布；双击空白=默认圆角框 | 节点连接点拖出预览线 → 落目标 | 框选一组 → 成组；或拖拽画边界 | 选中对象 + `L`；或双击空白写文字 |
| 选择 | 单击 / Shift 多选 / 框选 | 单击选整条；点段选段 | **点边界选区域；点内部穿透** | 单击标签 |
| 编辑 | 双击改名称；属性面板 | 双击改标签/属性 | 双击改名称；拖边界调整 | 双击改文本 |
| 移动 | 拖拽（吸附对齐 + 参考线；**贴边吸附**、区域边界吸附实体框） | 拖端点换节点；拖中间点加折点 | **拖区域 = 组移动** | 拖标签（自由 / 吸附到线） |
| 删除 | Delete（引用拦截） | Delete（批注拦截） | Delete 只删容器不删成员（确认） | Delete |
| 复制 | Ctrl+C/V | Ctrl+C/V | 复制区域 = 区域 + 成员 | 复制标签 |
| 批注 | 角标 + 气泡 | 段级角标 | 边框角标 | 标签是内容、批注是意图（不混） |

**交互不变量（防歧义，直接来自 2026-12-08 点检教训）**：
1. Esc 两段式（先取消进行中，再取消选择）；
2. 空白点击只取消选择；
3. 双击语义唯一（空白=创建；对象=编辑/缩放按模式）；
4. 区域点击穿透规则固定（点边界选区域、点内部穿透）；
5. 所有操作可撤销（全局撤销栈）；
6. 模式可见（状态条常显模式/选中数/暂存数）。

## 5. 组合表达能力设计

| # | 决策 | 效果 |
|---|---|---|
| 1 | **原子有限、组合无限** | 10 形状 × 8 线型 × 3 区域 × 3 标签 = 720 组合，覆盖全部图种；新增图种不加原子 |
| 2 | **形状 ≠ 语义（正交）** | 同一 kind 可换形状（视图样式覆盖）；同一形状可表达不同 kind（不同命名空间） |
| 3 | **区域可嵌套** | 表达"系统边界 ⊃ 泳道 ⊃ 服务"层级，不新增类型 |
| 4 | **线是路径不是单段** | 多段折线、共享端点、段级批注——一线可表达多个语义 |
| 5 | **标签可附着任意原子** | 节点/线/区域/视图都能挂说明 |
| 6 | **视图即投影** | 同一原子集投影多图（C4 三档/时序/状态机），表达力倍增 |
| 7 | **扩展位 + 投影契约** | `x-*` 扩字段；`projection` 分 intent/impl，人-agent 各写各的 |

**组合公式**：`表达能力 = 原子数 × 正交维度 × 嵌套深度 × 投影数量 × 扩展位`。

## 6. 与现有实现的映射

| 原子模型概念 | 现有实现 | v0 处理 |
|---|---|---|
| 节点 shape | `packages/render` 的 `THEME` / `elementPaintAttrs` | 工厂读同一 THEME；v1 迁入命名空间声明 |
| 线 line | `render` 的 `isDashed(kind)` / 边线型 | 同上 |
| 区域 | schema `frames` + `element.parent` | 复用；v0 不新增字段 |
| 标签 | 元素 `name` / 批注 / `canvas` | 复用；v0 不新增 |
| 原子关系 | `relations.from/to`、`parent`、`annotation.target` | 复用；`cross/share` 布局期计算 |
| 交互 | viewer 现有行为（含 2026-12-08 修复） | 按 §4 矩阵逐步对齐；区域穿透/标签编辑 v1 |

## 7. v0 边界与待确认

**做**：原子模型作为工厂 Spec 的边界（shape/line/region/label 枚举）；交互矩阵作为 viewer 验收依据；关系 5 种作为校验规则来源；**空间关系语义（adjacent/overlap/flush）在 v0 就必须有**（用户裁决 2026-12-08，纠正为 v0 而非 v1）。

**v0 空间关系语义方案（待用户授权 schema 变更后实施）**：
1. **表达方式**：关系增加 `representation: line | contact`——`contact` 关系**不画线**，用几何贴合/重叠/对齐表达（复用 `relations` 结构，不新增结构关系）；
2. **语义声明**：命名空间声明接触语义（如 `contact: { adjacent: 同层模块, overlap: 共享职责 }`），图里实例化（两个元素/区域之间声明 contact 关系）；
3. **渲染**：contact 关系渲染为"贴合高亮/边界标记"，不画线；布局对 contact 对施加贴合约束（吸附）；
4. **使用方**：alignment / 投影 / Chorus bridge 可读取 contact 语义（与线关系同等对待）；
5. **schema 变更点（Ask First）**：`relation.representation`（或 `relation.contact` 对象）+ 命名空间 `contact` 声明段；在获得授权前，文档层记录方案、不落 schema。

**v0 不做**（延后）：`cross/share` 显式建模、区域样式模板、标签独立类型、原子级投影（intent/impl 分字段）、线端点直接挂线段（b 方案，需 schema 扩展）。


**待用户确认**：①四原子是否作为 v0 的 Spec 枚举边界（shape/line/region/label 各给固定枚举）；②区域"点边界选区域、点内部穿透"是否作为交互规则；③标签是否允许"独立注释"（不挂任何图元）。

## 8. U2 补验结论与待拍板修订（2026-12-08 task-28）

> 三张 F/G/H 真实图（`examples/atom-fgh/`：故事地图/威胁模型/团队拓扑，mixed@1，27 节点/23 线/8 区域/9 批注，check 0/0）→ 报告 [atom-model-fgh.md](../audits/atom-model-fgh.md)。
> **结论：结构覆盖 ✅、语义覆盖 ⚠️（部分）**——四原子能"画出"F/G/H，但语义强度不足以支撑 agent 生成/规则校验。

**7 条缺口（可判定）**——**修正版：区分"机制"（程序预设、通用）与"语义"（命名空间声明、开放）**。语义绝不由框架预设枚举（`attack/priority` 等只是**示例声明**，不是框架常量）。

| # | 缺口 | 机制（程序提供） | 语义（声明提供） |
|---|---|---|---|
| G1 | 线角色无字段，只能 summary+props 兜底 | 关系支持 `role` 引用（**开放字符串**，程序不预设词表） | 命名空间声明 `roles: [attack, priority, …]`（示例） |
| G2 | 区域只有扁平包围盒，无嵌套/重叠/轴序 | `frame.parent` / `frame.overlap` / `frame.axis+order`（结构机制） | "接触/贴合=什么"由声明（如 `contact` 段） |
| G3 | 节点领域属性无类型/校验 | 工厂消费 `requiredProps/propEnums`（机制） | 属性名/枚举由声明写（story_points/team_type 是示例） |
| G4 | 无独立图例 | 提供图例容器与渲染（机制） | 图例条目/文案由声明 |
| G5 | 线穿区域只能人看 | 投影期派生 `crossings`（机制） | "跨边界=必须脱敏"由声明/约束 |
| G6 | 多跳路径无整体 | ~~`relation.props.chain_id`~~ **评审修正（不成立）**：路径由图遍历**派生**（不存储）；如需命名路径，用声明层 path 模板，不再往 `props` 塞机制 | 路径语义名/模板由声明 |
| G7 | 泳道无方向/顺序 | `frame.axis` + `frame.order`（布局机制） | 轴的含义/顺序值由视图/声明 |

**待用户拍板**：G1–G7 中哪些纳入 v0？建议 P0 = G1（role 引用机制 + 开放词表）+ G2（区域结构机制）+ G3（工厂消费属性声明）+ G5（cross 派生）；G4/G6/G7 可 v0 约定或 v1。**schema 变更点（`role` 引用、`frame.parent/overlap/axis/order`、`present.legend`）须用户明确授权后实施；语义词表一律由命名空间声明，程序不硬编码。**

## 9. 机制 vs 语义（设计总则，2026-12-08 用户裁决）

> 用户纠正：不得由 Lead/框架预设语义（如 attack/priority 枚举）；Covenant 的语义由**程序自己完善元素声明**产生。

| | **机制**（程序预设） | **语义**（声明提供，程序只读） |
|---|---|---|
| 谁决定 | 程序固定，保证通用 | 命名空间声明（用户/agent 可写、可扩展、可演进） |
| 语义强度 | **内核固定语义（最小、可校验）**——connect/contain/attach 本身带二元/部分整体/附着语义，不是"无语义" | 领域可扩展语义 |
| 内容 | 四原子、5 种结构关系、交互原语、几何/布局、引用完整性、投影/派生计算 | kind 名称、role 词表、属性名/枚举、接触语义、图例内容、约束参数 |
| 例子 | "线可以有 role 引用" | role 的取值 `attack/priority/…`（**示例声明**，可自定义） |
| 类比 | 编程语言的语法 | 用户定义的类型/变量名 |

**闭环**：agent/程序写声明 → 程序读声明做校验/渲染/投影/alignment → 人确认（门禁/patch）。程序不预设语义词表；`attack` 不是框架常量，是某个命名空间声明里的一个词。

**v0 落实**：`namespace.yaml` 声明段 = `elements`（kind+shape）、`relations`（kind+line+roles）、`requiredProps/propEnums`、`contact`（空间语义）、`projection`（intent/impl）。元素工厂只消费声明，不内置领域词。


## 10. 覆盖边界与结构性缺口（评审修正，2026-12-08 task-30）

> 依据 [atom-design-review.md](../audits/spec-review/atom-design-review.md)（arch-guard，评级中）。**四原子是"记法/画布原语"层，不宣称覆盖模型层核心抽象。**

| 层 | 承载 | 状态 |
|---|---|---|
| 记法/画布原语 | 四原子（节点/线/区域/标签）+ 声明段 | ✅ 结构可画（15 文档 + F/G/H 实证） |
| 模型层抽象 | namespace 声明 + document 层 | ⚠️ 部分：ISO 42010 viewpoint/concern/**correspondence** 无承载；v0 显式标"不做"，补 carrier 映射表（P0-1） |
| 结构性缺口 | — | ❌ 见下 C1–C3（v0 待决） |

**3 类结构性缺口（不能只靠"多写声明"解决，需 schema 前补机制或显式不做）**：

| # | 缺口 | 现实例 | v0 待决 |
|---|---|---|---|
| C1 | **port（连接点/接口）**：格式层仅 rom/to: e.x:port.y 字符串兜底，无 port 类型/方向声明 | SysML IBD 的 Parts/Ports/Connectors | schema 前补 port 原语，或显式写"v0 不支持 port，用节点近似" |
| C2 | **区域包含线**：contain 基数只有"区域→节点/区域" | UML 时序图组合片段（alt/loop 内含消息线） | 扩展 contain 允许线，或"v0 用区域+标签近似" |
| C3 | **节点内 compartment/正交 region**：region 只能做外部容器 | UML 类隔间、SysML Block compartments、组合状态 region | 补节点内 region 机制，或"v0 用 element.parent 近似（语义弱）" |

**已修正**：G6 改为路径派生（不存 props.chain_id）；关系计数澄清（5 种结构关系 + junction 样式 + 3 种空间关系）；机制表述改为"内核固定语义（最小可校验）"。
## 11. 标签附着协议（目标设计，2026-12-08 用户认可）

> 标签是一等实体，靠 ttach 指向目标；ttach: null 即独立标签。不新增第 5 原子。

`yaml
labels:
  - { id: l.order-title, text: "订单服务", attach: { kind: element, id: e.order }, anchor: inside-top }
  - { id: l.call-async,  text: "异步",     attach: { kind: relation, id: r.call }, anchor: mid }
  - { id: l.dmz-note,    text: "DMZ 边界", attach: { kind: frame, id: f.dmz },   anchor: title-bar }
  - { id: l.p0,          text: "P0",       attach: null, x: 320, y: 80 }        # 独立标签
`

| 目标 | 允许 anchor | 位置来源 |
|---|---|---|
| 元素 | inside-top / inside-bottom / above / below / left / right | 节点几何 |
| 关系 | start / mid / end / segment[k].mid | 线段几何 |
| 区域 | title-bar / top-left / border-top / inside-top | 区域边界 |
| 独立 | —（x/y） | 视图坐标 |

**生命周期**：删目标→附着标签随删（可撤销）；复制目标→复制并 remap attach；移动目标→按 anchor 重算位置；删标签→只删标签不删目标。
**渲染**：附着标签渲染进目标 SVG group（事件天然归属）；独立标签进 view 层；置顶绘制。
**交互**：单击附着标签→选中目标；双击→编辑文本；拖拽→改 offset/anchor；独立标签可自由拖拽。
**校验**：attach 指向必须存在；anchor 必须属于目标类型枚举；attach=null 必须有 x/y。

**与批注的区别**：标签=图元内容（人写）；批注=意图层（AI 可写）。二者共用同一 attach 协议（kind+id）。

**v0 范围**：labels[] + 附着元素/关系/区域 + 独立标签（attach=null）+ 最小 anchor 集（inside-top/mid/title-bar）；元素 name/summary 保持兼容不迁移（v1 统一）。

**代码落点**：core types（LabelDef）· schema（labels[] + attach/anchor 枚举）· layout（anchor 坐标）· render（标签渲染层）· viewer（事件委托）· gate（label ops + attach 引用校验）。