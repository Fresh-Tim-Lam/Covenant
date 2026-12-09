# 前端架构设计 v1（Frontend Architecture v1）

> **状态**：设计稿（2026-12-09），**不写实现代码**；依据 [frontend-rewrite-assessment.md](frontend-rewrite-assessment.md) v1 的用户裁决与 Lead 技术建议。
> **范围**：新前端（看板运行时）整体架构；旧前端只保留①悬浮窗机制②正交自动布线（行为保留、实现重写/复用）。
> **不变的边界**：`.cvn.yaml` 格式零改动、CLI/服务/补丁门禁不变、自包含 HTML 交付形态不变、"26 张图能看/能批注/能导出"不变。
> **关联**：[atom-model-v0.md](atom-model-v0.md)（四原子/交互）、[element-factory-v0.md](element-factory-v0.md)（声明驱动）、[interaction-usecases-v0.md](interaction-usecases-v0.md)（用例基线）、[declaration-schema-draft.md](../audits/declaration/declaration-schema-draft.md)（声明段）、[swimlane-design.md](swimlane-design.md)、[snapshot-replay-design.md](snapshot-replay-design.md)、[auto-run-runbook.md](auto-run-runbook.md)（门禁）。

## 0. 决策摘要

| # | 决策 | 理由（一句话） |
|---|---|---|
| D1 | 新建 **`packages/web`**，不在 `packages/render` 内扩建 | render 是构建期纯 SVG 写出器（黄金基线），浏览器应用需要独立 target/构建/依赖边界；混在一起会重演 `html.ts` 1948 行 |
| D2 | 不引框架，纯 TypeScript 模块 + 一个轻量 store | 与 Lead 建议一致；运行时零第三方依赖，单文件可控 |
| D3 | 旧 HTML 骨架/脚本 **不迁移**，按模块重写；行为以旧版清单为验收 | `html.ts` + `viewer/script-*` 是"字符串拼接 + 覆盖"的产物（AGENTS E2/E5 教训） |
| D4 | 正交布线 **复用 `@covenant/layout`**（build 期权威），浏览器只保留轻量预览路由 | 布线效果不能退化（用户硬要求）；不在浏览器重实现完整规划器 |
| D5 | 数据契约升级为 **`covenant/viewer-data/v2`**，构建期投影；旧 `.cvn.yaml` 零改动 | 新语义（labels/frames/axis/contact/projection/catalog）在 build 期算完再交给前端 |
| D6 | 元素编辑 **声明驱动**：build 期投影 catalog，运行时表驱动表单；完整校验在 gate/serve | 前端不打包 ajv/校验器；单一词表来源（element-factory） |
| D7 | 单文件 = shell 内联 CSS + JSON + **esbuild 打包的 app bundle**；CSP 不变（无外部请求） | 保持双击即开与离线；构建脚本产出资产、kit 复用 |
| D8 | 迁移采用 **双路径 + 逐里程碑替换**：旧 `renderHtml` 冻结不再加功能，M4 删除 | 避免"边迁边加"导致两套行为漂移 |

---

## 1. 目录与模块划分

### 1.1 包选择

| 方案 | 评价 |
|---|---|
| **A. 新包 `packages/web`（推荐）** | 两个入口：Node 侧 `@covenant/web/shell`（模板+投影，被 CLI 引用）、浏览器侧 `@covenant/web/app`（esbuild 入口）。Node/浏览器依赖可被 package exports 与边界检查强制分离；旧 `render` 只留 SVG 与 golden；M4 删 `html.ts` 时不动 SVG 基线 |
| B. 扩 `packages/render/src/web/` | 少建包，但同一个包混 Node 文件系统/浏览器 DOM、golden 与 app bundle 构建；无法用包边界阻止浏览器代码 import `node:fs`/layout 全量；不选 |
| C. 新包 `packages/frontend` | 与 A 等价，命名不如 `web` 直观；不选 |

### 1.2 模块清单（10 个：5 构建期/数据 + 5 运行时）

| # | 模块（目录） | 端 | F 职责 | R 依赖 | A/验收要点 | S 约束 |
|---|---|---|---|---|---|---|
| M01 | `web/src/contract` 数据契约 | 共享 | `viewer-data/v2` 类型、版本、v1→v2 适配器、深冻结/校验 | core 类型 | 契约单测 + JSON golden | 不 import DOM/Node；字段全可选兼容 |
| M02 | `web/src/project` 构建期投影 | Node | 把 `DocView` 投影为 docs 数据：geometry（nodes/anchors/centers/segments/frames/crossings）、labels、catalog、cdv、writeback 元信息 | core/profile/layout/render 类型 | 确定性 JSON golden；同输入同输出 | 纯函数；不读写文件 |
| M03 | `layout` 布局与布线（复用） | Node + 浏览器子集 | rank/barycenter/端口/正交折线/绕行/泳道/标签锚点；导出浏览器可用的 `previewRoute` 纯函数 | core | 现 15 golden SVG 零 diff；布线单测 + L5.5 截图 | 浏览器只 import `previewRoute`（≤100 行），不打包全量布局 |
| M04 | `web` 静态 SVG（复用 `@covenant/render`） | Node | 节点形状/边/区域/labels/contact 标记/交叉点，确定性字符串 | core/layout | 15 golden 逐字节不变；新增字段逐项快照 | 不改既有输出分支；新字段无值时不输出 |
| M05 | `web/src/shell` 页面壳 | Node | HTML 文档模板、CSS 内联、data JSON 安全内联、app bundle 注入、侧栏/header 静态标记、CSP/可访问性骨架 | web/project, contract | shell 快照 + 无外部请求断言 + 体积预算 | 不写业务交互；只拼装 |
| M06 | `web/src/runtime/windows` 悬浮窗系统 | 浏览器 | 三态 hover/clicked/pinned、多窗、级联/置顶/拖拽、颜色与色忆、引导线、指针封印、关闭规则 | contract, dom, geometry | 旧行为清单逐条测（fake clock）；F4 + 新场景 | 所有事件通道统一走状态机（E5） |
| M07 | `web/src/runtime/interaction` 画布交互 | 浏览器 | 命中测试（节点/边/段/标签/区域边界）、选择、缩放/平移/双击、键盘、拖拽 pins、文档切换 | contract, dom | jsdom + L5.5；多文档作用域限定（E4） | 不读全局 `querySelector`，只查激活文档根 |
| M08 | `web/src/runtime/editor` 声明驱动编辑器 | 浏览器 | catalog→表单、创建/删除元素与关系、文本编辑、原子字段/标签/区域字段编辑、暂存命令、撤销/重做、patch/edits 生成 | contract, catalog, gate 规则镜像 | 表单派生表测 + ops 断言 + gate 往返；F1/F2/F6/F8 | 只进暂存，**不改 DATA**；被引用删除本地先拒 |
| M09 | `web/src/runtime/inspector` 窗口内容/面板 | 浏览器 | 元素/关系/段窗内容、批注与状态、evidence、CDV 双区、图例、跨边界面板、泳道信息 | contract, dom | 逐面板 DOM 测；旧 html.dom 对应用例迁移 | 只读投影数据；写操作经 M08/M06 注入 |
| M10 | `web/src/runtime/app` 应用装配 | 浏览器 | store/事件总线、启动、主题/布局壳交互、toast、localStorage 迁移、导出/写回编排、错误边界 | 全部 runtime | 启动/切图/写回/预算；无网络 | 单入口 `main.ts`；不得反向依赖 Node |

**依赖方向**：`core ← layout ← render`；`core/profile → web/project → web/shell`；`web/runtime → web/contract`（+ `layout/previewRoute`）；`cli → web/{project,shell}`。运行时**禁止** import `@covenant/layout`（除 `previewRoute`）、`@covenant/profile`、`@covenant/patch`、`node:*`；用 `scripts/check-web-boundaries.mjs` 在 L0/L1 强制。

**文件粒度**：新源码文件 ≤300 行、测试 ≤400 行（AGENTS L12）；模块目录带 `README.md`（F/R/A/S）。预期每个 runtime 模块拆 3–8 个文件，不再出现 >500 行文件。

---

## 2. 数据契约（`covenant/viewer-data/v2`）

### 2.1 载体与版本

```html
<script id="covenant-data" type="application/json">{...}</script>
```

```jsonc
{
  "version": "covenant/viewer-data/v2",
  "generator": { "name": "covenant", "version": "0.5.0" },   // 不含时间戳，保证可复现
  "hash": "sha256:…",                                        // 仅对 docs 规范化序列计算
  "meta": { "title": "…", "docs": 26, "annotations": 231 },
  "docs": [{
    "key": "docId#viewId", "docId": "…", "viewId": "v.main", "title": "…",
    "group": "系统契约", "purpose": "…", "nonGoals": ["…"], "rev": 7, "profile": "c4-container@1",
    "sourcePath": "arch/system.cvn.yaml",
    "capabilities": ["labels","frames-axis","crossings","legend","factory","cdv","edit-elements","edit-relations","writeback-serve"],
    "view": {
      "size": { "width": 1200, "height": 800 },
      "layout": { "nodes": { "e.a": { "x":0,"y":0,"w":180,"h":64 } } },
      "anchors": { "elements": {}, "relations": {} },
      "centers": { "elements": {}, "relations": {} },
      "segments": { "r.ab": { "points": [[x,y],…], "segmentCount": 5 } },
      // 区域/标签的「几何投影」；声明本体在 doc.frames / doc.labels
      "frames": { "f.zone": { "rect": {"x":0,"y":0,"w":0,"h":0}, "titleRect": {"x":0,"y":0,"w":0,"h":0} } },
      "crossings": [ { "relation": "r.ab", "frame": "f.zone" } ],
      "legend": [ { "kind":"container","type":"element","shape":"rounded-box","dash":"","label":"container" } ],
      "labels": { "l.p0": { "rect": {"x":320,"y":80,"w":24,"h":16} } }
    },
    "elements": [ { "id":"e.a","kind":"container","name":"…","summary":"…","tech":"…","tags":[],
                    "props":{},"implStatus":"partial","implStatusExplicit":true,
                    "evidence":[{"kind":"code","path":"…","lines":"1-20"}],
                    "shape":"rounded-box","parent":null } ],
    "relations": [ { "id":"r.ab","kind":"calls","from":"e.a","to":"e.b","summary":"…",
                     "representation":"line","role":"request","implStatus":"implemented",
                     "implStatusExplicit":false, "evidence":[] } ],
    "frames": [ { "id":"f.zone","kind":"trust-boundary","name":"…","members":["e.a"],
                  "parent":null,"overlap":["f.b"],"axis":"vertical","order":["e.a","e.b"] } ],
    "labels": [ { "id":"l.p0","text":"P0","attach":null,"x":320,"y":80 } ],
    "annotations": [ { "id":"a.…","target":{},"type":"risk","severity":"high","title":"…",
                       "body":"…","status":"open","author":"human:lily","aiHint":"…" } ],
    "catalog": { "profileRef":"c4-container@1", "namespaces":["c4-container@1"],
                 "kinds":["container","datastore"],
                 "byKind": { "container": { "shape":"rounded-box","required":["tech"],"enums":{},
                                            "defaults":{},"constraints":[],"layer":null,
                                            "projection":{"intent":[],"impl":[]} } } },
    "cdv": { "layer":"L1","includeClosed":false,
             "elements": { "e.a": { "props":{}, "links":[], "impl_status":"partial" } },
             "relations": {} },
    "writeback": { "docPath":"arch/system.cvn.yaml","baseRev":7,"baseHash":"sha256:…",
                   "serve": { "patch":"/api/patch","edit":"/api/edit" } }
  }]
}
```

**契约规则**
1. **单一真源仍是 `.cvn.yaml`**；v2 只是构建产物投影，任何字段不外写回文档。
2. **所有新语义在 build 期算好**：labels、frame axis/order/overlap/parent、contact、crossings、legend、catalog、cdv 投影，前端不重新推导（只消费）。声明本体（`frames[]`/`labels[]`）与几何投影（`view.frames`/`view.labels` 的 rect）分开放：前者是语义，后者是布局结果。
3. **旧数据零改动**：`.cvn.yaml` 不要求任何新字段；v2 对缺失字段输出缺省/省略（`capabilities` 标出该文档可用能力）。旧版 HTML 的 `viewer-data/v1` 由 `contract` 适配器读入（缺 `catalog/labels/writeback` 时给最小回退），因此"旧产物 + 新脚本"也能跑（用于迁移期回归，不承诺长期）。
4. **确定性**：键序稳定、集合排序稳定、无时间戳；`hash` 用于本地暂存失效判断与调试。
5. **只读**：运行时 `Object.freeze`（dev 下深冻结），写操作只进 pending store；禁止任何模块改 `DATA.docs`。

### 2.2 CLI 边界

`covenant build/bundle` 仍收集 `DocView`（doc + static svg + layout）。变化仅在最后一步：`renderSiteHtml` 改调 `@covenant/web/shell` 的 `assembleHtml(views, options)`；`project` + `shell` 在 Node 内完成投影与拼装。`covenant render`（静态 SVG）保持只走 `layout + renderSvg`，不受影响。

---

## 3. 渲染管线

### 3.1 构建期（Node，确定性）

```
load .cvn.yaml → checkDocument(0 error) → selectView
  → layout（rank/泳道/端口/正交布线/contact 排除/label anchor）        [M03]
  → renderSvg 静态 SVG（节点/边/区域/labels/contact 标记/交叉点）        [M04]
  → projectDoc → viewer-data/v2（geometry/labels/catalog/cdv/crossings） [M02/M01]
  → shell：CSS 内联 + data JSON + app.js 内联 + 静态 <section> 骨架     [M05]
  → 单个 HTML / bundle(index.html + views/*.svg + manifest)
```

- **静态层**（golden 可比对）：节点形状与坐标、边正交折线+箭头、区域边界、文档级 labels、contact 边界标记、交叉点标记。
- **运行时层**（不参与 golden）：角标 badge、选高亮、窗口/引导线、pending overlay、编辑器、CDV 徽章/双区、图例面板、跨边界面板、标签拖拽/编辑、批注状态与本地编辑、导出/写回提示。
- **不做运行时布局**：拖拽 pins 只生成 pending 编辑；pending 连线用 `previewRoute`（正交 3 段示意线，`ROUTE_STUB` 同源常量）；写回并重新 build 后以规划器真实布线为准（沿用 interaction-usecases UC-3 的 non-goal 结论）。

### 3.2 运行时（浏览器）

```
boot: parse #covenant-data → contract.normalize/adapter → createStore(data)
  → shell 静态骨架已存在（侧栏/stage/各 doc section）
  → interaction.mount(stage) / windows.mount() / inspector.mount() / editor.mount()
  → store.subscribe(render diff)   // 按模块订阅，局部 DOM 更新，不重建整页
```

- 文档切换 = 显示/隐藏静态 section + 清空窗口/选择（旧版行为：切图关全部窗、清编辑态）。
- 所有 DOM 查询限定在"激活文档根"（`#stage .doc[data-doc=key]`），修复 E4 类问题。
- 交互状态机（编辑模式/连线模式/拖拽/平移/指针封印）集中在 M10 store + M06/M07，事件通道统一审计（E5）。

---

## 4. 声明驱动元素编辑器

### 4.1 声明来源与表单派生

`catalog`（M02 投影，输入 `buildCatalog(profile)` + namespace 声明 loader）→ `FormSpec`（M08 派生，纯函数）：

| 声明字段 | 表单表现 |
|---|---|
| `kinds[]` / `byKind[kind].shape` | 创建选择器（带形状图标）；kind 只读于编辑态 |
| `required[]` | 必填标记 + 前端阻断（空则不可提交） |
| `enums` | `<select>` 选项（默认值确定性取首项，仅用户提交时写入） |
| `defaults` | 表单初始值（不写进 DATA，只进草稿） |
| `constraints[]` | 字段旁提示 + 已知规则码本地预检；完整校验延迟到 gate |
| `projection.intent/impl` | 表单/窗口"设计意图 / 实现投影"分组（CDV 双区）；未声明时全部归入"属性" |
| 关系矩阵（profile/namespace） | 连线目标合法性提示；非法时禁用目标并 toast（不是静默） |

**纯函数边界**：`deriveFormSpec(spec, mode)`、`validateDraft(draft, catalog, existing)`、`draftToCommands(draft)` 在 M08 内可单测；DOM 渲染只消费结果。

### 4.2 编辑能力与 patch 映射（与现有 gate 对齐）

| UI 操作 | 生成操作 | 门禁/落盘路径（已支持） |
|---|---|---|
| 新建元素 | `add /elements/-`（value 全量元素） | `gate/element-*`；`apply` 追加 YAML 块 |
| 删除元素 | `remove /elements/<id>`（引用检查） | `gate/element-exists` + 引用拒删（本地先拦+服务端 findings） |
| 新建/删除关系 | `add /relations/-` / `remove /relations/<id>` | `gate/relation-endpoints` 等 |
| 关系 representation/role | `replace /relations/<id>/representation|role` | atom 字段门禁 |
| 区域 parent/overlap/axis/order | `replace /frames/<id>/parent|overlap|axis|order` | atom 字段门禁 |
| 标签增删 | `add /labels/-`、`remove /labels/<id>` | gate 原子字段 |
| 元素文本（name/summary/tech）、关系 summary、pins | `edits.json` 的 `set /elements/<id>/...` | `covenant edit` / serve `/api/edit`（现有文本编辑通道） |

**已知 gate 缺口（不假装支持，M3/M4 需 Ask First 再扩）**：
- 元素 `props`/`kind` 的编辑没有 `replace /elements/<id>/props/...` 路径 → M3 只做"创建/删除 + 文本 + pins"，属性编辑留待 gate 扩 op（P1）；
- **区域创建**没有 `add /frames/-`、成员变更没有 `replace /frames/<id>/members` → 画框/拖成员进泳道推迟到 M4 且依赖 gate 扩展；
- 标签拖拽只改 anchor/offset/x/y，需要 `replace /labels/<id>/...`（当前仅 add/remove）→ P1。
> 这些缺口必须在 M3 开工前由 Lead 拍板"扩 gate 还是降范围"；本设计不把未支持的写路径伪装成可用。

### 4.3 暂存、撤销/重做、校验与写回

- **单文档 pending store**：`{removes:{elements,relations,labels}, adds:{…}, fieldOps:[], textEdits:{}}`；顺序安全：先删关系→删元素→加元素→加关系→字段→标签（避免临时悬空引用）。
- **命令化**：每个 UI 动作 = `Command{apply,invert,label}`；undo/redo 栈（默认 100，redo 在新动作时清空）；只作用于 pending，不触碰已提交文档；重载后 pending 丢失（可见 toast 提示，不假装持久）。
- **本地校验**：引用完整性、id 唯一（含 pending）、必填/枚举、关系端点/自环、frame.order ⊆ members、label anchor 合法性；错误在表单内联 + 顶栏计数。
- **写回**：①导出 `.patch.json`/`edits.json`（离线 C1）；②`serve` 下 POST `/api/patch` + `/api/edit`，服务端 `gate + apply` 到临时基线并返回 diff/findings；失败展示前 3 条 finding（沿用 interaction-usecases GAP-6.1）；成功 rev+1 后提示"需重新 build 以刷新布局"，不伪造新几何。
- **兼容**：未知 profile / 无 catalog（旧产物）→ 回退"当前文档已有 kind + 最小字段"；旧文档不写不迁移；已有批注/关系/区域数据只读不动。

---

## 5. 保留功能移植方案

### 5.1 悬浮窗系统（行为保留、实现重写）

旧版行为清单（以 [interaction-and-ai-loop.md](interaction-and-ai-loop.md) §4.5 + `viewer.verify.test.ts`/`html.dom.test.ts` 断言为准）逐条进验收：

| 项 | 行为 |
|---|---|
| 三态 | hover（进入形状/段热区，移开 **120ms** 关，`relatedTarget` 在任一窗内不关）→ clicked（点击保留）→ pinned（📌；点空白/Esc 不关，仅 ×/切图清） |
| 多窗 | 可同时存在；每窗独立颜色/引导线；点击置顶（DOM 末位 + z-index） |
| 颜色 | 8 色确定性调色板、未占用优先、400ms 色忆防闪、同色贯穿边框/色点/高亮/引导线 |
| 引导线 | `#insp-guides` overlay；窗最近边中点 → 元素中心 / 关系弧长 t=0.5 中点 / 段中点；拖拽/缩放/平移/resize/侧栏折叠实时更新 |
| 指针封印 | 拖窗/平移期间及释放后 **260ms** 内抑制 hover/click；所有事件通道（pointerenter/leave/click/dblclick/document click）统一由状态机裁决（E5） |
| 其他 | 级联 +18、窗口内容不遮挡锚点、Esc 两段式、切图清窗/清选中 |

实现：M06 用显式 `WindowState` 联合类型 + 注入时钟（`now/timer` 便于 fake timers 测试），DOM 操作经 M09 渲染内容；颜色/几何为纯函数（`colorFor`/`guidePoints`/`polylineMidpoint`）单测。**不复制旧字符串脚本**，只把行为用例迁入新测试。

### 5.2 正交自动布线（复用 + 边界）

- **build 期权威**：完整复用 `@covenant/layout` 的 `routePorts`/`clearPath`/`dedupe`/端口侧选择/lane 分离/泳道布局（M03）；`renderSvg` 输出保持逐字节兼容（M1 硬验收：15 golden 零 diff）。
- **浏览器端**：只打包 `previewRoute`（纯函数，3 段正交 + 端口法线 stub + 轴对齐，常量复用 `ROUTE_STUB`）供 pending 连线示意；不打包布局引擎/避障（体积与 non-goal）。写回重建后以真实布线覆盖。
- **移植约束**：布局算法不改语义，只允许"新增字段分支"（如 `frame.axis`、`contact` 排除、label anchor）；无新字段文档走原分支（golden 证明）；每次布线改动必须更新 `layout.test.ts` 的走向/交叉回归断言。

### 5.3 旧代码处置映射

| 旧实现 | 新归属 | 处置 |
|---|---|---|
| `html.ts`（骨架 + SCRIPT 主 IIFE） | M05 shell + M06/M07/M08/M09/M10 | M1–M3 参考行为；M4 删除 |
| `viewer/script-state.ts` | M10 store + M01 适配 | 重写为类型化 store |
| `viewer/script-edit-elements/relations/toolbar` | M08 | 重写为命令/表单 |
| `viewer/script-cdv/atoms/contact/crossings/legend/projection` | M09 + M02 | 投影留在 Node，展示写模块 |
| `render/index.ts`（静态 SVG） | M04 | 保留，输出兼容 |
| `layout/*`（含 swimlane） | M03 | 保留，扩展分支 |
| `viewer.css.ts` | `web/src/runtime/styles/*.css` | 重写并内联；按模块拆分 |
| `html.dom.test.ts` / `viewer.verify.test.ts` | M06/M07/M08/M09 测试 | 行为用例迁移（非逐行复制）；旧文件 M4 删 |

---

## 6. 打包与交付

### 6.1 构建链

```
pnpm build:web   → node scripts/build-web.mjs（esbuild）
                 → dist/web/app.js（IIFE，target es2020）+ sha256
pnpm build:html  → build:web → covenant build … → 单文件 HTML（内联 CSS/JSON/JS）
pnpm build:bundle→ build:web → covenant bundle … → dist/site（index.html 同款 + views/*.svg）
pnpm package:kit → build:web → 把 app.js/CSS 放入 kit viewer/ → CLI bundle 内嵌资源
```

- **shell 只拼装**：CSS 来自 `web/src/runtime/styles`（build:web 输出 `app.css` 或 shell 读取源码后内联）；data 已投影；app.js 作为 `<script>` 内联。
- **资产定位**：`assembleHtml(views, { assetsDir })`；CLI 解析顺序：显式 `--viewer-assets` → 仓库 `dist/web` → kit 相对 `../viewer`。缺失时**报错并给修复命令**（`pnpm build:web`），不静默产出坏页面（L6）。
- **CSP 不变**：`default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'`；无 `src=`/`href=http`、无 fetch。测试断言 + L5.5 网络面板断言。
- **体积预算**：app.js ≤ 300 KB（未压缩）/ ≤ 90 KB gzip；26 docs 单文件 HTML 目标 ≤ 1.5 MB（当前 300 KB 级，留余量）。build:web 输出体积，超预算 FAIL。
- **确定性**：esbuild 版本固定；数据无时间戳；同一输入 → 同 app.js sha256；HTML 中仅 bundle manifest（bundle 模式）保留 generatedAt（既有行为）。
- **CLI 不变**：`covenant build/bundle/render` 命令与退出码不变；`render` 不依赖 app.js；新增隐藏参数仅供测试/kit。

### 6.2 交付形态

- 单文件：双击即开、离线、可批注/编辑/导出；`file://` 下走导出补丁，`serve` 下走 `/api/*` 写回（与现状一致）。
- bundle：index.html 同款查看器 + `views/*.svg` + manifest v3 + annotations.json（派生，非事实源）。
- kit：CLI + 预构建 viewer 资产 + schema/templates/docs；`covenant build` 在用户项目可用。

---

## 7. 测试策略

| 层 | 内容 | 判定 |
|---|---|---|
| 单测（Node/vitest） | contract v1→v2 适配、project 投影确定性、form spec/validateDraft/commands 逆操作、previewRoute、store reducer、persistence 迁移 | 同输入同输出；正反例 |
| 数据 golden | 固定 fixture 的 `viewer-data/v2` JSON 快照（稳定键序） | 字节一致；新增字段需人工审后更新 |
| SVG golden | 现有 15 张静态 SVG **零 diff**（M1 硬门槛）；新增 labels/frames/contact 的单独 golden | `golden.test.ts` 全绿；**禁止** Agent 跑 `pnpm golden` 覆盖 |
| jsdom DOM | 窗口三态/多窗/色忆/引导线/指针封印、选择/缩放、编辑器表单/ops/undo、批注面板、CDV/图例/跨边界、切图清理 | 断言"用户可见结果"与导出的 ops（沿用旧测试口径） |
| 固定示例对比 | 26 docs 构建成功、SVG hash + 截图 diff（阈值化）、体积预算、无外部请求 | 全 26；差异需人工审 |
| 真实浏览器 L5.5 | 现有 11 剧本（F1–F11）+ 新增：编辑器创建/删除/撤销、标签拖拽、泳道布局、写回失败 findings | `node scripts/interaction/run.mjs …` 全绿；截图留证 |
| 快照回放 | `snapshot.mjs` 沉淀 M2/M4/M5 基线；跨版本 replay identical（changed 需人工审） | 回放退出码 0 |
| 架构门禁 | `check-web-boundaries`（运行时禁 node/layout 全量/profile/patch）、文件粒度、shell 无外部请求/体积、契约版本存在性 | CI FAIL 即阻断 |
| 回归阶梯 | L0 typecheck → L1 test → L2 golden → L3 verify（先 `index --write`）→ L4 build（26 docs）→ L5.5 → L6 用户 | Lead 亲跑并贴输出 |

**迁移期策略**：旧 `html.dom.test.ts`/`viewer.verify.test.ts` 保持绿直到 M3；M4 删除前把等价用例迁入 `web` 测试并跑新旧双跑（同一 fixture、同一断言），避免"新绿旧红"掩盖回归。

---

## 8. 迁移与里程碑（M1–M5）与风险

### 8.1 里程碑（每步可停、可验收）

| 阶段 | 交付物 | 验收（可判定） |
|---|---|---|
| **M1 骨架/契约** | `packages/web` 骨架（contract/project/shell/静态渲染接入）；`scripts/build-web.mjs`；app 最小版（切图/缩放/平移/侧栏）；旧 `renderHtml` 退役开关 | `pnpm build:html` 26 docs；15 SVG golden 零 diff；v2 data JSON golden；app.js 体积预算；无外部请求；F3（bigboard）绿 |
| **M2 悬浮窗** | M06/M07 完整（三态/多窗/颜色/引导线/拖拽/指针封印/选择/键盘）；旧窗口 DOM 用例迁移 | 行为清单逐条 DOM 测；F4 hover-block 绿；fake clock 下 120ms/260ms 精确；切图清理 |
| **M3 编辑器** | M08：catalog 表单、创建/删除元素与关系、文本/pins、pending/undo/redo、patch/edits 导出、serve 写回 + findings | ops 断言；gate 往返（临时副本 apply→check 0 error）；F1/F2/F6/F8 绿；DATA 深冻结断言；无未支持写路径伪装 |
| **M4 全量迁移** | M09 面板（批注/CDV/图例/跨边界/泳道/labels/contact）、视图切换、导出全部；删除 `html.ts` 与 `viewer/script-*`；双跑收尾 | 11 剧本全绿；旧 DOM 用例等价迁移完成；26 docs；`pnpm verify` 全绿；无旧代码路径残留 |
| **M5 收尾** | 真实浏览器全量点击流程 + 快照基线 + kit 打包 + 文档更新 | L5.5 全绿 + snapshot replay identical + `pnpm package:kit` 产物可用 + `cleanroom` 绿 + **用户 L6 点检** |

### 8.2 风险与缓解

| 风险 | 影响 | 缓解 |
|---|---|---|
| 悬浮窗细节回归（E5 类事件通道/时序） | 用户核心体验 | 行为清单 + fake clock DOM 测 + F4 剧本 + 快照回放；所有事件通道审计 |
| 正交布线移植后效果退化 | 用户硬要求 | 复用 layout 不重写；15 golden 逐字节 + 26 docs 截图对比；新字段走独立分支 |
| gate 写路径缺口（props/frames 创建/标签字段编辑） | M3/M4 范围落空 | 里程碑显式标注依赖；未支持操作 UI 不出现或明确禁用；M3 前 Lead 拍板"扩 op 或降范围" |
| 单文件体积/CSP 破坏 | 交付形态失效 | 体积预算门禁、无外部请求断言、app 仅内联；必要时拆 M5 再优化 |
| 迁移期双套维护漂移 | 行为不一致、工期 | 旧路径冻结（只修 bug 不加功能）；M4 删除；双跑测试 |
| 数据契约漂移 | 前端/构建不兼容 | 单一 `contract` 文件 + JSON golden + `hash`/版本校验；v1 适配器只读 |
| 本地暂存/缓存过期 | 用户数据混乱 | key = docId+rev+dataHash；不匹配丢弃并 toast；不持久 pending 承诺 |
| 真实浏览器/性能（26 docs、密集图） | L5.5 不稳/卡顿 | 静态 SVG 为主、运行时局部更新；大文档先只渲染激活 section；剧本 headless Edge |
| 黄金图误伤 | 全局回归 | M1 前不动 render 输出；新字段无值不输出；golden 仅 Lead 更新 |

### 8.3 待拍板（开工前）——**2026-12-09 用户拍板结果**：①技术路线=新包+无框架+单文件（同意）；②悬浮窗=增强（窗口跟随+自动避让）；③编辑器=完整增删改（先补 gate 缺口）。其余项（catalog 来源/资产交付/旧路径退役）由 Lead 按推荐值执行。

1. **gate 扩展**：是否在 M3 前加 `replace /elements/<id>/props/*`、`add /frames/-`、`replace /frames/<id>/members`、`replace /labels/<id>/*`？否则 M3/M4 的编辑范围需按 §4.2 缩减。
2. **catalog 来源**：只投影 profile，还是同时接 namespace 声明 loader（影响 M3 表单词表与 CDV 双区）。
3. **资产交付**：app.js/CSS 放 kit `viewer/`（推荐）还是构建时内嵌进 CLI bundle（体积换零文件）。
4. **旧路径退役节奏**：M1 是否即让 `covenant build` 默认走新 shell（推荐，旧 `renderHtml` 仅测试保留），还是保留 `--legacy-viewer` 开关到 M4。
