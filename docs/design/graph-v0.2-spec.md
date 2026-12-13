# graph v0.2 格式规范（草案）

> **状态**：P0 设计稿（2026-12-13，G2 R9 修订版），**不改 schema/源码**；与 [porting-architecture-v1.md](porting-architecture-v1.md) 配套，经 Lead G2 复审后进入 P2 实现。
> **设计依据**：甲方 Q2/Q7/Q9/Q13（重构级格式、双读单写、P4 删旧、设计精神全保留）；[atom-model-v0.md](atom-model-v0.md)（Node/Edge/Region/Label 四原子）；board-reference 复杂节点 spec（table/group/image/mindmap/sequence）；[porting-plan-v1.md](../guides/porting-plan-v1.md) §3。
> **口径**：本文是**格式契约**，不是 schema 文件；字段类型用 JSON Schema 风格描述；未列字段即未知字段（除 `x-*`）。

## 0. 设计原则（先于字段）

1. **四原子统一**：Node（点/形状/媒体）、Edge（线/树边/消息）、Container（Region：section/group/table/lifeline/fragment/tree）、Label（标签）；复杂节点 = **preset 组合**，不新增硬编码类型。
2. **机制固定、语义声明**：几何/路由/命中/布局由引擎固定；kind 词表、preset 绑定、必填/枚举/规则由 profile/notation 声明（L5）。
3. **语义与表现分离**：`semantic` 保留设计精神（name/summary/impl_status/evidence/links/constraints/props）；`style/text/at` 是画板表现，可重构。
4. **纯数据、确定性、可迁移**：同输入同序列化；v0.1 双读；写永远 v0.2；**图文件为数据、不支持注释**（注释迁移清理并归档，见 §1）。
5. **派生不落盘**：路由 points、junction、crossing、table 行列数、mindmap children、world 坐标派生值不写入；只存权威字段与手工 waypoints。

## 1. 顶层结构
```yaml
covenant: "0.2"                  # 版本；v0.1 为 "0.1"（双读，P4 删）
id: board/main                   # 文档 id，沿用 v0.1 docId pattern
profile: mixed@1                 # 设计精神：profile/notation 词表
notation: default                # 可选；profile 的记法变体
meta:
  title: 订单域画板
  purpose: 表达订单域服务与依赖
  non_goals: [不表达部署拓扑]
  rev: 7                         # 单调递增；CAS
  status: draft                  # draft|review|frozen|deprecated
  owners: [human:lily]
  updated: "2026-12-13T10:00:00Z"
  ai: { summary: ..., budget_tokens: 2000 }
graph:
  nodes: []                      # §2.1
  edges: []                      # §2.2
  containers: []                 # §2.3
  labels: []                     # §2.4
canvas:                          # §2.5
  viewport: { x: 0, y: 0, zoom: 1 }
  ink: []
  embeds: []
views: []                        # §2.6
annotations: []                  # §2.7（保留 v0.1 字段/状态机）
links: []                        # 文档级链接（§2.8）
constraints: []                  # 文档级约束（§2.8）
imports: [{ from: payments/context, select: [nodes, containers] }]  # 可选
```

- 顶层 `additionalProperties: false`，仅允许 `x-*` 扩展；`graph/canvas/views/annotations` 可选但推荐存在。
- **注释规范（2026-12-13 甲方补充裁决）**：图文件是数据、**不支持注释**；新文件禁写 `#`，serialize 只输出数据字段；写回不保留注释（继续 `js-yaml`，不新增 `yaml@2`）；迁移时清理全部注释并归档到 `migrate --report` 的 `comments[]`（file/line/text），含设计价值的信息转 `meta.purpose/non_goals`、`semantic.summary` 或 annotation。
- **校验/验收**：新文档含注释 → L1 schema/loader 报 `graph/comment-not-allowed`（error）；G3/G6 验收 = “注释不存在 + 迁移报告 comments[] 归档完整（数量与原文对账）”。
- **ID 命名空间**（全局唯一，迁移时统一 remap）：`n.*` 节点、`ed.*` 边、`c.*` 容器、`l.*` 标签、`i.*` 画笔、`em.*` 嵌入、`v.*` 视图、`a.*` 批注（ULID）、`k.*` 约束。pattern 沿用 `^[a-z][a-z0-9-]{0,62}$` slug。

## 2. 字段定义

### 2.1 `graph.nodes[]`（点/形状/文本/媒体）
| 字段 | 类型 | 必填 | 说明/校验 |
|---|---|---|---|
| `id` | string `^n\.` | ✓ | 全局唯一 |
| `kind` | string | ✓ | 语义词表（如 `container`、`service`）；`table/group/lifeline/tree` 等结构 kind 必须落在 `containers`+`preset`（R9：kind≠结构） |
| `preset` | enum `plain|text|sticky|media` | — | 结构能力 preset；缺省 `plain`；与容器 preset 互斥 |
| `at` | object | ✓ | `{x,y,w,h,angle?,z?,locked?}`；世界坐标（浮点、可负）；w/h ≥ 1；angle 度；z 整数 |
| `style` | object | — | `{fill,stroke,strokeWidth,strokeStyle,opacity,cornerRadius,fontSize,fontWeight,color}`；未知键拒 |
| `text` | object | — | 显示覆盖：`{text,align,valign,fontSize,fontWeight,color,maxLines?}`；缺省由 `semantic` 派生 |
| `semantic` | object | ✓ | 设计精神载荷，见下 |
| `attach` | object | — | `{kind:"node"|"container"|"edge", id, u?}`；activation/附着语义；u 仅 edge |
| `content` | object | — | `{embed: "em.x"}`；media preset 引用 canvas.embeds |
| `slot` | object | — | 表格子节点：`{container, row, col}`（1-based，与 cells 一致） |
| `hidden` | boolean | — | 仅画布隐藏，不删语义 |

`semantic` 子字段：`name`（必填）、`summary`、`tech`、`tags[]`、`props{}`、`impl_status`（implemented/partial/planned/not_connected/unknown）、`evidence[{kind,path,lines?}]`、`links[{kind,ref}]`、`constraints[{id,text,kind?,ref?}]`、`roles[string]`、`ports[{id,name?}]`、`parent`（**语义父级**，非几何归属）。

### 2.2 `graph.edges[]`（线/树边/时序消息）
| 字段 | 类型 | 必填 | 说明/校验 |
|---|---|---|---|
| `id` | string `^ed\.` | ✓ | 全局唯一 |
| `kind` | string | ✓ | 语义关系 kind（calls/writes/tree/message…） |
| `from` / `to` | Endpoint | ✓ | 见下；`from!==to` 允许（自环）；contact 仅 node/container |
| `route` | object | — | `{shape: orthogonal|straight|polyline, waypoints?: [[x,y]…], avoid?: auto|off}`；waypoints 仅 polyline/手工 |
| `arrow` | object | — | `{start?: arrowStyle, end?: arrowStyle}`；board-v1 14 枚举，缺省 end=triangle |
| `style` | object | — | `{stroke,strokeWidth,dash,opacity}` |
| `text` | object | — | 整线标签覆盖；缺省 `semantic.summary` |
| `segmentTexts` | array | — | `[{u, text}]`；u∈[0,1) 起始边界，量化 1e-6，升序唯一 |
| `semantic` | object | ✓ | `{summary(必填), representation: line|contact, role?, props?, constraints?, impl_status?, evidence?, links?}` |
| `locked` | boolean | — | 锁定后禁止编辑 |

**Endpoint（union）**：
```yaml
{ kind: node,      id: n.order, side: right, position: 0.5 }   # 元素端点：四边锚点+沿边比例
{ kind: container, id: c.zone,  side: top }
{ kind: edge,      id: ed.host, u: 0.4271 }                    # seg_ref：宿主弧长位置（一等引用）
{ kind: free,      x: 640, y: 320 }                            # 自由端点；junction 派生不落盘
```

- `u` = 沿宿主**解析后 points** 的归一化弧长，量化 1e-6；解析 `polylinePointAt(host.points, u)`（入参归一化 u，禁止再乘 L）；宿主缺失/退化→迁移/结算降级为 `free` + warning（不删线）。
- **成环**：绑定图 = 子边→宿主边有向图（每端一条出边）；创建/改绑/导入统一 DFS 环检测；只防真环，**无深度上限**。
- 派生不落盘：`points`、junction、crossing、路由偏移；仅 `waypoints`（手工）与 `segmentTexts` 持久化。

### 2.3 `graph.containers[]`（Region：section/group/table/lifeline/fragment/tree）

| 字段 | 类型 | 必填 | 说明/校验 |
|---|---|---|---|
| `id` | string `^c\.` | ✓ | 全局唯一 |
| `kind` | string | ✓ | 语义 kind（`trust-boundary`、`group`、`table`、`life_line`、`combined_fragment`、`mind_map`…） |
| `preset` | enum `region|group|table|lifeline|fragment|tree` | ✓ | 结构能力；与 node preset 互斥 |
| `at` | object | — | `{x,y,w,h,z?,locked?}`；region 可由成员包围盒派生，显式时优先 |
| `members` | string[] | — | 成员 id（node/container）；exclusive 归属唯一；overlap 允许多归属 |
| `membership` | enum `exclusive|overlap` | — | 缺省 exclusive；boundary 区域通常 overlap |
| `parent` | string | — | 嵌套父容器（必须同时出现在父 `members`；防环/深度≤5） |
| `overlapWith` | string[] | — | 允许重叠的容器 id（v0.1 frame.overlap 迁移） |
| `layout` | object | — | `{axis: horizontal|vertical, order: [id…]}`（泳道）；仅 region |
| `table` | object | — | 仅 `preset=table|fragment`：`{title?, rowSizes[], colSizes[], cells[], variant?}` |
| `sequence` | object | — | 仅 `preset=lifeline`：`{type: 8 枚举, size: number}` |
| `tree` | object | — | 仅 `preset=tree`：`{root, layout: 7 枚举, lineStyle: curve|right_angle|round_angle}` |
| `policy` | object | — | `{ownership: first|later}`（region/group 归属策略） |
| `style` | object | — | 容器边框/填充；`semantic` 同 node（可含 name/summary/links/constraints） |

**table 子结构（1-based）**：`cells[{row,col,rowSpan?,colSpan?,text?,style?}]`；不变量：`rowSizes.length=行数`、`colSizes.length=列数`、`sum(rowSizes)=h-(title?TITLE_H:0)`、`sum(colSizes)=w`、合并区不重叠、覆盖格无记录、坐标唯一升序；`rowSizes/colSizes` 必填且 ≥ MIN；子节点用 `node.slot{container,row,col}` 进入单元格（坐标世界坐标，允许）。
**sequence**：lifeline 8 类型 `boundary|control|entity|data_base|queue|collection|actor_lifeline|object_lifeline`；activation = node preset `plain` + `attach{kind:"container",id:lifeline}`（无专属字段）；fragment 操作数=table 行（title=alt/opt/loop 等由 semantic 表达）。
**tree**：`tree.root` 为节点 id；树边 = `edges.kind=tree`；子节点坐标由布局派生（`at` 可作缓存但以投影为准）；`layout` 7 枚举由 profile 声明可选项；折叠状态 `node.semantic.collapsed`。

### 2.4 `graph.labels[]`
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string `^l\.` | ✓ | 全局唯一 |
| `text` | string | ✓ | 1–2048 字符 |
| `attach` | object/null | ✓ | `{kind:"node"|"edge"|"container", id, u?}`；null=独立标签，需 x/y |
| `anchor` | enum | — | `inside-top|mid|title-bar|cell|above|below`；与 attach.kind 相容 |
| `offset` | object | — | `{dx,dy}`；attach 非 null 时可选 |
| `x`/`y` | number | — | attach=null 时必填 |
| `style` | object | — | 字号/颜色/背景；可选 |

### 2.5 `canvas`

```yaml
canvas:
  viewport: { x: -120, y: 40, zoom: 0.8 }        # 初始视口（轻量持久化，非事实源）
  ink:                                           # 画笔/高亮，与 node 同 z 空间
    - { id: i.hl1, type: highlight, color: "#fbbf24", width: 18, lines: [[90,630],[405,635]], z: 30 }
  embeds:                                        # 图片/SVG（Q8：A 默认内嵌，B 显式开关）
    - id: em.logo
      kind: image                                # image|svg
      src: { type: data, value: "data:image/png;base64,…" }  # type=data|url
      natural: { w: 640, h: 480 }
      fit: contain                               # contain|cover|fill|none
      alt: 订单域 Logo
```

- A 默认：`src.type=data`（data URL）；`url` 仅当 profile 声明 `payload.network: true`，且校验器记录 warning；上限 image 2MB / svg_code 200KB；SVG 必须过 sanitize（禁 script/foreignObject/外部 href/on*）。
- 画笔 `paint.type`: `highlight|marker`；`lines` 世界坐标点序列；`width` 1–43；`z` 与节点同层排序。

### 2.6 `views[]`（视图=过滤+表现，不是第二套坐标）
| 字段 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `id` | string `^v\.` | ✓ | 唯一 |
| `title` | string | ✓ | 非空 |
| `profile` | string | — | 视图级 profile 覆盖 |
| `include`/`exclude` | selector | — | `{nodeIds?, edgeIds?, containerIds?, labelIds?, kinds?, tags?}` |
| `present` | object | — | `{notation?,theme?,showContainerLabels?,nodeStyle?,annotations?:{status[],severity[]}}` |
| `canvas` | object | — | 视图级 `{viewport}`（覆盖根 canvas.viewport） |
| `geometryOverrides` | object | — | **仅迁移期**：`{nodes?:{[id]:{x,y}},containers?:{[id]:{x,y}}}`；新文档禁止写（warning） |

> v0.2 **几何是文档级**（`node.at/container.at`），多视图共享；v0.1 迁移必须**逐视图计算旧布局**，差异逐视图写入 `geometryOverrides` 并在报告列 `conflicts`（多视图 fixture 验收，R9）。

### 2.7 `annotations[]`（保留 v0.1）

```yaml
- id: a.BBXNVV8125C9B232TK8JRZY9FC
  target: { kind: node, id: n.order }             # node|edge|container|label|view|document|region
  type: risk                                       # risk|question|decision|todo|defect|smell|conflict
  severity: high                                   # blocker|high|medium|low
  title: 缺少超时
  body: ...
  status: open                                     # open|ack|resolved|wontfix|superseded
  author: human:lily
  created: "2026-12-13T10:00:00Z"
  ai_hint: ...
  links: [{kind: code, ref: ...}]
  thread: [{author, at, text}]
  resolution: {by, at, ref?}
```

- 边/段批注：`target:{kind:"edge", id, u?, segment?, aspect?}`；`u` 优先、`segment` 兼容旧数据（段号在重路由后漂移，迁移报告标注）。
- 区域批注：`{kind:"region", view, rect:[x,y,w,h], quote?}` 保留。

### 2.8 `links` / `constraints`

- `links[]`：文档级 `{kind: code|adr|issue|doc|url|metric, ref}`（node/edge/container 也可各自带 links）。
- `constraints[]`：沿用 v0.1 `k.*` 闭集 `type`（acyclic/no-direct-relation/implication/layer-order/exactly-one-of-kind/reachable-from/required-prop/required-parent/no-outgoing/no-incoming/data-store-reachable/code-binding-resolves）+ `severity/on/if/then/layers/forbid_backward/props`；`on` 枚举改为 `nodes/edges/containers/labels`（旧 `elements/relations/frames` 迁移映射）。

## 3. 新一等能力落位（对照 v0.1）
| 能力 | v0.2 落位 | 关键不变量/说明 |
|---|---|---|
| seg_ref 端点 | `edges.from/to = {kind:"edge", id, u}` | u 1e-6；环检测；宿主缺失降级 free + warning；不写宿主 waypoints |
| table 族 | `containers[preset=table]` + `table.cells` | 4 类（table/table_uml/table_er/combined_fragment）共用 preset+variant；单元格可放子节点（slot） |
| sequence | `containers[preset=lifeline]` + `sequence` + activation/消息边 | lifeline 8 类型；activation attach 唯一父；fragment 复用 table 行作操作数 |
| mindmap | `containers[preset=tree]` + `tree` + `edges.kind=tree` | 7 布局；树不变量 T1–T7；`children` 派生不落盘 |
| group/frame | `containers[preset=region|group]` + members/parent/membership | v0.1 frame kind 保留为 `kind`；`frame.parent`→容器嵌套；`overlap/axis/order`→overlapWith/layout |
| paint | `canvas.ink[]` | 不进语义层；与节点同 z 排序；归属容器由父容器 members 表达 |
| image/svg | `canvas.embeds[]` + `node.content.embed` | A 内嵌默认；B 显式开关 + profile 允许；sanitize/上限 |
| 几何 | `node.at/container.at` + `canvas.viewport` | 世界坐标替代 `views[].layout.pins`；自动布局是动作（L3），不是文件字段 |
| junction/crossing | **派生**（不落盘） | 自由端点坐标重合=junction；路由交叉=渲染派生；手工拐点=route.waypoints |

## 4. 与 v0.1 的差异与迁移映射

### 4.1 破坏性变更（必列）

1. 根版本 `covenant: "0.2"`；`elements/relations/frames` → `graph.nodes/edges/containers`；`views[].layout` 移除。
2. ID 前缀重构：`e.*→n.*`、`r.*→ed.*`、`f.*→c.*`；`l/v/a/k` 保留；跨文档/批注/FRAS 引用需统一 remap。
3. `element.parent`（语义父）→ `node.semantic.parent`；frame.parent（嵌套）→ container.parent+members；两者不再同义。
4. 视图坐标：`views[].layout.pins` 删除；几何进 `node.at`（**逐视图计算**，差异逐视图写 `geometryOverrides`+报告 conflicts；多视图 fixture 验收）。
5. annotation target kind：element/relation/frame → node/edge/container；segment 保留兼容但推荐 `u`。
6. patch 路径 `/elements/-`→`/graph/nodes/-` 等；旧 patch 需兼容层（P2）。
7. FRAS 索引 key/映射按节点/边/容器重定；`arch/index.yaml` 重建。
8. 旧 `layout.engine/direction/spacing` 不再落盘（自动布局为 L3 动作/视图 present 可选）。

### 4.2 字段映射表

| v0.1 | v0.2 | 规则 |
|---|---|---|
| `elements[]` | `graph.nodes[]` | id remap；kind/name/summary/tech/tags/props/constraints/links/impl_status/evidence/ports → `semantic`；`parent`→`semantic.parent` |
| `relations[]` | `graph.edges[]` | id remap；`from/to`→`{kind:node,id}`；summary/props/constraints/impl_status/evidence/representation/role→`semantic`；`routing`→`route.shape`（bezier→straight+warning）；`waypoints`→`route.waypoints` |
| `frames[]` | `graph.containers[]`（preset=region） | id remap；kind 保留；name→semantic.name；members→members；parent→parent+父 members；overlap→overlapWith；axis/order→layout |
| `labels[]` | `graph.labels[]` | attach kind 映射；anchor 集合扩展；offset/x/y 保留 |
| `views[].id/title/profile/include/exclude/present/canvas` | `views[]` 同名字段 | selector 键映射（elements→nodeIds 等） |
| `views[].layout.pins` | `nodes[].at`+`geometryOverrides` | **逐视图**用旧布局计算坐标；首视图写 `at`，其余差异逐视图写 overrides；报告 `conflicts`；多视图 fixture 必测 |
| `annotations[]` | `graph.annotations[]` | target kind remap；其余字段原样 |
| `links/constraints/imports/meta/profile/notation` | 同名（constraints.on 键映射） | 字段保留；select 枚举更新 |
| `canvas.viewport/ink/embeds` | `canvas.*` | 已有字段沿用；ink/embeds 增强校验 |

## 5. 校验规则
| 层 | 规则（错误码建议） |
|---|---|
| **L1 schema** | 版本/根结构/字段类型/必填/枚举/pattern/additionalProperties（`graph/*`）；preset 与载体匹配（node/container）；id pattern；x-* 允许；含注释 `graph/comment-not-allowed`(error) |
| **L2 引用/不变量** | 全局 id 唯一 `graph/duplicate-id`；端点存在 `graph/dangling-ref`；容器成员存在/排重 `graph/member-invalid`；exclusive 归属唯一 `graph/member-multi`；嵌套环/深度>5 `graph/container-cycle`；preset 与载体错配 `graph/preset-carrier`；自由端点 `graph/free-endpoint`(warning)；geometryOverrides 新文档 `graph/geometry-override`(warning，P4 error)；table T1–T8 `graph/table-*`；sequence L1–L7 `graph/sequence-*`；mindmap T1–T7 `graph/mindmap-*`；embeds 协议/上限 `graph/embed-*`；seg_ref 环/降级 `graph/segref-*`；label attach/anchor `label/*`；annotation target `annotation/target` |
| **L3 语义** | profile 词表/关系矩阵/requiredProps/roles `profile/*`；constraints `k.*`；FRAS code-binding `index/*`；representation contact 端点限制；preset 允许的功能由 profile `presets` 声明 |
| **迁移** | v0.1 双读；migrate 报告 `{lossless,warnings,remaps}`；不可无损项（多视图 pins 差异、段索引、注释锚点）必须列出 |

## 6. FRAS 与 agent 约定保留

- **profile 扩展**（v0.2 同步，字段可重构）：`notation`（kinds/shapes/关系线型）、`presets`（plain/text/sticky/media/region/group/table/lifeline/fragment/tree 的启用与默认）、`relations[].roles`、`requiredProps/propEnums`、`constraints` 闭集、`payload`（image network/limits）、`layoutPresets`（tree 7/时序）、`anchors` 兼容集。
- **FRAS**：node/edge/container → 索引条目（key=id；F=语义职责；R=端点/成员关系；A=契约/证据；S=约束/状态）；annotation/label 不单独索引；`arch/index.yaml` P2 由新映射全量重建（Lead 批准）。
- **agent 约定**：MCP `graph.read/graph.patch/graph.validate`；CLI `graph check/render/migrate`；patch 路径 `/graph/nodes/-`、`/graph/edges/<id>/...`；agent 写入仍过 patch-check 信任边界（actor/rev/intent）。

## 7. 示例
### 7.1 简单图
```yaml
covenant: "0.2"
id: examples/order-v02
profile: c4-container@1
meta: { title: 订单简图, purpose: 演示 v0.2, non_goals: [不表达部署], rev: 1 }
graph:
  nodes:
    - { id: n.pay,   kind: container, at: { x: 80,  y: 80, w: 190, h: 92, z: 1 }, semantic: { name: 支付服务, summary: 处理支付, tech: TS, impl_status: implemented } }
    - { id: n.order, kind: datastore, at: { x: 380, y: 80, w: 180, h: 92, z: 2 }, semantic: { name: 订单库, summary: 订单持久化, tech: PostgreSQL } }
  edges:
    - { id: ed.pay-writes-order, kind: writes, from: { kind: node, id: n.pay, side: right }, to: { kind: node, id: n.order, side: left },
        route: { shape: orthogonal }, arrow: { end: triangle_arrow }, semantic: { summary: 写入订单, representation: line } }
```

### 7.2 含连线锚点 + 表格
```yaml
covenant: "0.2"
id: examples/anchors-table-v02
profile: mixed@1
meta: { title: 锚点与表格, purpose: 演示 seg_ref/table, non_goals: [], rev: 1 }
graph:
  nodes:
    - { id: n.a, kind: container, at: { x: 60,  y: 60, w: 160, h: 80 }, semantic: { name: A, summary: a } }
    - { id: n.b, kind: container, at: { x: 420, y: 60, w: 160, h: 80 }, semantic: { name: B, summary: b } }
  edges:
    - { id: ed.ab, kind: calls, from: { kind: node, id: n.a, side: right }, to: { kind: node, id: n.b, side: left },
        route: { shape: orthogonal }, semantic: { summary: 调用, representation: line } }
    - { id: ed.child, kind: calls, from: { kind: node, id: n.a, side: bottom }, to: { kind: edge, id: ed.ab, u: 0.4271 },
        route: { shape: orthogonal }, semantic: { summary: 段锚定, representation: line } }   # 宿主弧长 42.71%
  containers:
    - id: c.tbl
      kind: table
      preset: table
      at: { x: 60, y: 220, w: 360, h: 140, z: 0 }
      table:
        title: 订单状态
        rowSizes: [32, 36, 36]
        colSizes: [120, 120, 120]
        cells: [{ row: 1, col: 1, text: { text: 状态 } }, { row: 1, col: 2, text: { text: 说明 } }, { row: 2, col: 1, text: { text: open } }]
      semantic: { name: 订单状态表 }
```

## 8. 验收判据（P0 设计 → P2 实现）
| # | 判据 | 方法 |
|---|---|---|
| G1 | **schema 可校验**：v0.2 正例通过、8 类反例（缺必填/未知字段/坏引用/table 越界/sequence 枚举/seg_ref 环/embed 超限/preset 错配）必须报对应码 | `schema/graph-0.2.schema.json` + validate 测试 |
| G2 | **示例可加载**：§7 两份示例 parse→serialize→parse 等字节稳定；YAML/JSON 双向 | loader + 确定性测试 |
| G3 | **迁移可跑**：21 份 `.cvn.yaml`（27 视图）v0.1→v0.2；逐视图布局/overrides/conflicts 报告无未解释 lossy；**多视图 fixture** 必过；注释归档完整；抽检节点/边/容器/批注/视图数量守恒 | `graph migrate` + 报告 + 甲方抽检 |
| G4 | **双读单写**：v0.1/v0.2 均可打开；写回只产生 v0.2；P4 删除 v0.1 后旧文件按既定迁移完成 | CLI/服务集成测试 |
| G5 | **不丢设计精神**：name/summary/impl_status/evidence/links/constraints/annotations/profile/FRAS 映射逐项守恒；FRAS 重建后条目可追 | 映射对账表 + index 检查 |
| G6 | **确定性+注释规范**：同输入 serialize 字节一致；文件无注释（`graph/comment-not-allowed` 反例必报 error）；迁移报告 comments[] 归档完整（数量与原文对账） | 重复序列化 hash + 注释 fixture + 报告对账 |
| G7 | **迁移无静默丢弃**：多视图 pins 差异、段索引、旧 id remap 均进报告 conflicts；旧 id 只进报告（不保留别名） | 报告 schema + 人工抽检 |

## 9. 待 G2 裁决（按 G2 §4 建议默认落文）
1. table 行列取 1-based（与 board-v1/引擎一致）；自由端点保留（L2 `graph/free-endpoint` warning，不阻断画板）。
2. `views.geometryOverrides` 仅迁移期（新文档 warning，P4 后 error）；旧 id 只进迁移报告，不保留别名。
3. YAML 写回按 2026-12-13 补充裁决（R5 决定②）：继续 `js-yaml`、不保留注释、不新增 `yaml@2`；**保留 `graph:` 嵌套层**。
