# image / svg 内容负载规范（M2）v0.1

> **状态**：v0.1 **已生效**（2026-12-13，用户裁决 Q1–Q7 全部按默认；Lead 2026-12-13 确认）。实现按 §6「R-01…R-23」逐条勾选交付。
> **用户裁决（2026-12-13，逐字结论）**：Q1 url 为主+token 兼容；Q2 SVG 清洗后 data-URL `<image>`；Q3 严格清洗；Q4 不做剪贴板粘贴；Q5 支持拖入文件（空白创建+节点替换）；Q6 natural 持久化；Q7 图片 ≤2MB、SVG code ≤200KB。
> **依据**：`docs/design/complex-node-gap-analysis-v0.md`（P0-3：`image` 缺官方 `token`（required）、`svg` 缺 `svg_code`（required），当前仅示意图标）；飞书 board-v1 [数据结构](https://open.feishu.cn/document/docs/board-v1/data-structure.md)（`Image.token`、`Svg.svg_code`，二者非容器）；`atom-model-v0.md`（Node + 内容负载）；现状读码 `board-reference/{data,render,ui,context,index.html}.js`。
> **范围**：M2 内容负载的数据模型、加载/渲染、属性与拖入交互、安全清洗与导出；**不含**：画布导出 PNG 的 CORS/taint 处理、视频/附件、远端素材上传服务（本地以 URL/dataURL 承载，`token` 仅兼容保留）。
> **基线**：沿用 P0-1 已验证的模块范式 `board-reference/table.js`（`BR.table`：`isTable/init/normalize/render` + `index.html` 在 `render.js` 前加载 + `data.js` hook + `ui.js` 属性窗 `.table-field` 分组）；normalize 白名单漏字段=导入即丢（table 教训），本规范 R-03 必须一次做对。

## 0. 术语与常量

| 术语 | 定义 |
|---|---|
| M2 内容负载 | 节点除几何/文字/样式外承载的内容：图片字节（URL/dataURL/token）或矢量代码（svg_code） |
| payload | `node.image` 或 `node.svg` 对象；由 `BR.payload` 模块统一归一化/渲染 |
| fit 模式 | `contain`（完整显示居中）/ `cover`（填满裁剪）/ `fill`（拉伸变形）/ `none`（原尺寸居中裁剪） |
| state | 渲染态：`empty`（无内容）/`loading`/`ok`/`error`（加载失败）/`token`（token 未解析） |
| 常量 | `MAX_IMAGE_BYTES=2MB`（dataURL 字符串，约合原文件 ≤1.5MB）；`MAX_SVG_CODE=200KB`；`MAX_URL_LEN=3.5M` 字符；`CACHE_MAX=100`；占位文案见 §2.4 |

## 1. 数据模型（M2）

### 1.1 结构（仅 image/svg 节点；不新增节点顶层字段）

```json
// node.type = "image"
"image": { "url": "https://… 或 data:image/png;base64,…", "token": "board-v1 token（兼容保留，可选）",
           "fit": "contain", "alt": "替代文本", "natural": { "w": 640, "h": 480 } }
// node.type = "svg"
"svg": { "svg_code": "<svg …>…</svg>", "fit": "contain" }
```

| 项 | 规则 |
|---|---|
| 官方字段 | `image.token`（required，官方）、`svg.svg_code`（required，官方）；本实现以 `url` 承载实际内容（http(s)/data:image），`token` 仅原样保留做 board-v1 roundtrip（无上传服务→`token` 态占位） |
| url 允许协议 | `https:` / `http:` / `data:image/*`；**拒绝** `javascript:` / `file:` / `blob:`（blob 刷新即失效，不落盘） |
| fit | 枚举 `contain|cover|fill|none`；非法→`contain` |
| natural | `{w,h}` 正整数；内存缓存为准，持久化为可选（Q6）；**渲染不写数据**（写入只在设置内容/加载完成回调） |
| 兼容 | 节点仍用 `x/y/width/height/angle/locked/z_index/style/text`；文字=节点标签/替代文本（`alt` 优先，空则显示占位文案）；连线/分区/锁定/层级全部走通用链路 |

### 1.2 规范化与生命周期（`BR.payload.normalize(n)`）

| # | 不变量 | 动作 |
|---|---|---|
| P1 | `fit` 合法 | 非法/缺失→`contain` |
| P2 | url 长度 ≤`MAX_URL_LEN`、协议白名单 | 超限/非法→清空 url（落 `error` 态占位），toast |
| P3 | `svg_code` 字符串、≤`MAX_SVG_CODE`、清洗后非空 | 超限/解析失败→拒绝写入（保留旧值+toast） |
| P4 | `natural` 数值合法 | 非法→删除 |
| P5 | 无 payload 字段 | 保持 `image/svg={}`（空占位），旧数据零迁移（历史无内容） |
| 创建 | `data.js::createNode` 对 image/svg 调 `BR.payload.init(node)`：`image={url:"",fit:"contain",alt:""}`、`svg={svg_code:"",fit:"contain"}`；`node.text.text` 留空（占位文案渲染层给） |
| 编辑 | 一次 `data.update(id,{image|svg})`+`save`+`draw`（undo 一步） |
| 导出/导入 | `exportJSON` 原样保留；**`normalize` 白名单新增 `if (n.image) created.image=BR.payload.normalizeImage(n.image)`、`if (n.svg) created.svg=BR.payload.normalizeSvg(n.svg)`**（当前缺失=导入即丢，R-03） |
| 复制/粘贴/undo | JSON 深拷贝天然保留；与其它节点同一快照语义 |
| 锁定 | `locked` 时禁止修改 payload（属性窗只读/拖入拒绝+toast），选中查看允许 |

## 2. 加载与渲染

### 2.1 模块与调用链（沿用 table.js 范式）

| 文件 | 落点 |
|---|---|
| `board-reference/payload.js`（新） | `BR.payload`：`isPayload(n)`、`kind(n)→"image"|"svg"|null`、`init(node)`、`normalizeImage/normalizeSvg`、`render(n,st)`、`setContent(id,payload)`、`sanitizeSvg(code)`、`loadState(payload)`、`cache` |
| `index.html` | `<script src="./payload.js">` 置于 `table.js` 之后、`render.js` 之前 |
| `data.js` | `createNode` 调 `init`；`normalize` 白名单调 `normalizeImage/normalizeSvg` |
| `render.js` | `specialBody` 首部 `if (BR.payload && BR.payload.isPayload(n)) return BR.payload.render(n, st)`；删除现"山+太阳"占位分支 |
| `ui.js` / `context.js` | 属性窗 `.image-field`/`.svg-field`；右键「替换…/清除内容」（命中载荷节点时） |

### 2.2 状态机与缓存

| state | 触发 | 渲染 |
|---|---|---|
| `empty` | 无 url/无 svg_code | 占位框 + 图标 + 「双击设置图片 / SVG 代码」 |
| `loading` | 有 url 且缓存非 ok/error | 占位框 + 「加载中…」（骨架闪烁可选） |
| `ok` | 预加载成功（natural 记录）或 data: 即时解码 | 内容 `<image>` |
| `error` | 预加载失败/协议非法/解码失败 | 红色虚线占位 + ⚠ + 「图片加载失败」+ `alt`（若有）+ 保留数据可重试 |
| `token` | 仅有 `token` 无 url | 占位 + 「token 未解析（本地无上传服务）」 |

- 缓存：`Map<key,{state,natural,error}>`，key=`url`（或 `svg_code` 的 FNV 哈希）；LRU ≤`CACHE_MAX`；payload 变化即失效。
- 预加载：`new Image()`（`image`）/ 先 sanitize 再 data-URL 解码（`svg`）；成功或失败**各触发一次 `BR.render.draw()`**；`render()` 内只读缓存、绝不发请求、绝不写数据（防重入/死循环）。
- `data:` URL 即时可用；跨域 http(s) 图片可直接 `<image href>` 显示（`<image>` 不需要 CORS），无需代理；导出 JSON 无 taint 问题（不做 canvas 栅格化）。

### 2.3 渲染（fit / 裁剪 / DOM 契约）

| 项 | 规则 |
|---|---|
| 容器 | 现有节点组 `<g class="node" data-node-id data-type>`；先画底框/边框（保持现有样式），再画载荷，再画选中/端口 |
| 图片元素 | `<image class="node-payload" data-payload-kind="image" data-payload-state="ok" data-payload-fit="contain" pointer-events="none" href="…" width height preserveAspectRatio="…"/>` |
| preserveAspectRatio | contain→`xMidYMid meet`；cover→`xMidYMid slice`；fill→`none`；none→按 natural 1:1 宽高居中 |
| 裁剪 | 每节点一个 `<clipPath id="payload-clip-<nodeId>"><rect … rx=4/></clipPath>`，`clip-path` 应用到载荷；`none`/`cover` 必须裁剪，`contain` 也裁剪（防超框） |
| 边框 | 载荷之后画边框 rect（保证边框在内容上可见） |
| SVG | sanitize 后 `data:image/svg+xml;charset=utf-8,`+`encodeURIComponent(code)` 作为 `<image href>`（与图片同链路、共享 fit，无脚本执行/无 id 冲突） |
| 空/失败 | 占位 DOM：`.payload-placeholder`（含 `.payload-state` 文案、`.payload-alt` 文本）；始终有节点框，命中/选中由框承担 |
| 缩放/旋转 | 载荷在节点组 transform 内，随缩放/旋转/平移；无需重算（natural 仅用于 fit 计算） |
| 命中 | 载荷 `pointer-events:none`；节点框命中→选中/拖动/连线，与通用链路一致 |

## 3. 交互

### 3.1 属性窗（新增 `.image-field` / `.svg-field` 分组，仿 `.table-field`）

| 字段 | image | svg |
|---|---|---|
| 内容 | `prop-img-url`（URL/data: 文本） | `prop-svg-code`（textarea，等宽） |
| 上传/导入 | `prop-img-upload`（`<input type=file accept="image/*">`） | `prop-svg-upload`（accept `.svg,image/svg+xml`） |
| 适配 | `prop-img-fit`（contain/cover/fill/none） | `prop-svg-fit`（contain/cover/fill/none） |
| 其它 | `prop-img-alt`（替代文本） | — |
| 只读 | `prop-img-status`（自然尺寸/加载态/token 提示） | `prop-svg-status`（代码长度/清洗结果） |
| 清除 | `prop-img-clear` | `prop-svg-clear` |

- 打开属性窗：按类型 show/hide 分组（同 `openProperty` 现有 `.arrow-field/.table-field/.group-field` 机制）；`<textarea>`/上传按钮在 `index.html` 新增。
- **提交语义**：文本/适配/alt 在「确定」时一次写入；上传/清除在窗内为**暂存**（仅预览与内存 pending），「取消」零写入（沿用 S108 外部点击取消规则）。
- 锁定节点：分组只读、确定不写 payload（toast「节点已锁定」）。

### 3.2 拖入文件

| 场景 | 行为 |
|---|---|
| 文件拖到画布空白 | 校验类型（png/jpg/jpeg/gif/webp/svg）与大小 → `FileReader.readAsDataURL` → 在落点创建对应 `image`/`svg` 节点：尺寸=natural 等比、最大 480×360（限制内），fit=contain |
| 文件拖到已有 image/svg 节点 | 替换该节点 payload（保留 fit/几何；一步 undo） |
| 非法类型/超限 | 拒绝 + toast（不产生节点、不改数据） |
| 拖动提示 | `dragover` preventDefault + 画布高亮/节点高亮 class（`.drop-target`），`dragleave/drop` 清理 |

### 3.3 双击 / 替换 / 清除

- 双击 image/svg 节点 = 打开属性窗（现状 onDbl），焦点落内容字段（空载荷也一致，占位文案提示）。
- 右键菜单（载荷节点）：新增「替换内容…」（=打开属性窗并 focus 内容字段）、「清除内容」（清空 payload→`empty` 占位，一步 undo）。保留现有编辑文字/复制/锁定/层级/删除。
- 粘贴（Ctrl+V）图片：v0.1 **不做**（Q4 默认；P1 可加 `paste` 事件读取 image blob）。

## 4. 安全与导出

### 4.1 SVG 清洗（`BR.payload.sanitizeSvg`，保存前执行）

| 规则 | 处理 |
|---|---|
| 解析 | `DOMParser("image/svg+xml")`；解析错误→**拒绝保存**（保留旧 code + toast「SVG 代码无效」） |
| 禁止元素 | `script`/`foreignObject`/`iframe`/`object`/`embed`/`audio`/`video`/`image`（嵌套位图 v0.1 禁）→ 删除 |
| 事件属性 | 任意 `on*` 属性 → 删除 |
| 外部引用 | `href`/`xlink:href` 以 `http:`/`https:`/`//` 开头→删除；`use`/`image`/`style` 外链同规则；仅允许 `#id` 内部引用 |
| 样式 | 删除 `<style>` 元素与 `style` 中 `@import`/`url(…)`（Q3 默认严格） |
| 实体/doctype | 删除 `DOCTYPE`/实体声明（XXE 防护） |
| 结果 | 清洗后为空→拒绝保存；清洗数>0→toast「已移除 N 处不安全内容」；**保存的是清洗后代码**（导出即安全） |
| 大小 | `MAX_SVG_CODE=200KB`，超限拒绝 |

### 4.2 导出/跨域

- `exportJSON`：`image.url`/`image.token`/`image.fit`/`image.alt`/`image.natural`/`svg.svg_code`/`svg.fit` **原样保留**；**不内联 base64**（data: 本身已内联则原样）；不做字段降级。
- 跨域：JSON 导出无 CORS 限制；若未来导出 PNG 需处理 canvas taint（非目标 N3）。
- `token` 仅保留不解析：拥有 token 但无 url 的板导入后显示 `token` 占位，替换/设置 url 即可恢复。

## 5. 原子/形式化视角

| 概念 | 映射 | 说明 |
|---|---|---|
| image/svg | **Node + payload**（M2） | 几何/命中/连线/样式=Node；内容=payload；不是新原子 |
| 载荷语义 | 由**声明层**给的 preset 声明：`preset.image={payload:"media", fits:[…], maxBytes}`、`preset.svg={payload:"vector", sanitize:"strict", maxCode}` | 程序只读声明（字段/枚举/上限/清洗策略），不硬编码业务语义；未来新增"视频/附件"=新增 payload 类型声明，不加节点类型 |
| 渲染 | payload 渲染是"内容插槽"：`<image>`/占位/状态都挂在 Node 几何内 | 与 M1 槽位、M3 容器组合：image 可作为 group 成员/表格单元格子节点（后者 P1） |
| 安全边界 | sanitize 属于**载荷声明**的一部分（`sanitize:"strict"`），不是 image/svg 类型特判 | 程序读 `preset.payload.sanitize` 执行 |

## 6. R-xx → 代码位置 → 验收对照表（实现者逐条勾选）

| 勾 | 编号 | 实现点（可执行） | 代码位置 | 验收 |
|---|---|---|---|---|
| ☐ | R-01 | 新增 `payload.js`：`BR.payload` API（isPayload/kind/init/normalizeImage/normalizeSvg/render/setContent/sanitizeSvg/loadState/cache），`index.html` 在 `table.js` 后 `render.js` 前加载 | `board-reference/payload.js` + `index.html` | 静态检查 |
| ☐ | R-02 | `createNode` 对 image/svg 调 `init`（默认 payload 结构）；`text.text` 留空 | `data.js::createNode` | S157/S166 |
| ☐ | R-03 | **normalize 白名单新增 image/svg**（`normalizeImage/normalizeSvg`：fit 枚举/url 协议与长度/svg 清洗与长度/natural 合法性） | `data.js::normalize` | S163/S157 |
| ☐ | R-04 | `render.specialBody` 首部载荷分派；删除旧"山+太阳"占位分支 | `render.js::specialBody` | S157 |
| ☐ | R-05 | 图片渲染 `<image>` + fit→preserveAspectRatio + clipPath + 边框置顶 + DOM 契约（data-payload-*） | `render.js` + `BR.payload.render` | S157/S159 |
| ☐ | R-06 | SVG 渲染：sanitize→data-URL `<image>`（与图片共享 fit/裁剪链路） | `BR.payload.render` | S162 |
| ☐ | R-07 | 状态机 + 缓存（`empty/loading/ok/error/token`；LRU≤100；预加载成功/失败各触发一次 draw；render 只读不写） | `BR.payload` | S157/S158 |
| ☐ | R-08 | 占位渲染（空/加载/失败/token 四态 + alt 文案，`.payload-placeholder/.payload-alt`） | `BR.payload.render` | S158/S166 |
| ☐ | R-09 | natural 持久化时机：仅在设置内容/加载完成回调写 `data.update`（render 不写）；Q6 默认可关 | `BR.payload.setContent/onSettled` | S160/S163 |
| ☐ | R-10 | 属性窗 `.image-field` 分组（URL/上传/fit/alt/清除/状态）+ 打开时 show/hide | `ui.js::openProperty` + `index.html` | S159/S160 |
| ☐ | R-11 | 属性窗 `.svg-field` 分组（textarea/导入/fit/清除/状态） | 同上 | S162 |
| ☐ | R-12 | 属性窗「确定」一次写 payload；上传/清除为暂存、取消零写入；锁定节点只读 | `ui.js::applyProperty` | S160/S165 |
| ☐ | R-13 | 文件选择上传（FileReader dataURL；类型/大小校验 `MAX_IMAGE_BYTES`） | `ui.js` 上传按钮 | S160 |
| ☐ | R-14 | 拖入文件（空白创建/节点替换、非法拒绝、drop 高亮） | `canvas.js` drop 事件 + `BR.payload` | S161 |
| ☐ | R-15 | 双击→属性窗 focus 内容字段；右键「替换内容…/清除内容」 | `canvas.js::onDbl` + `context.js` | S166 |
| ☐ | R-16 | SVG 清洗（script/on*/foreignObject/iframe/外部引用/style/doctype；无效拒绝；保存清洗后代码；toast） | `BR.payload.sanitizeSvg` | S162 |
| ☐ | R-17 | token 兼容占位（无 url 显示 token 态；roundtrip 保留 token 字段） | `BR.payload.render` | S163 |
| ☐ | R-18 | 复制/粘贴/undo/导出导入 roundtrip（url/token/fit/alt/natural/svg_code 全保留） | `data.js`/`canvas.js` | S163/S164 |
| ☐ | R-19 | 缩放/旋转/选中/连线/锁定/层级走通用链路不回归；载荷 pointer-events:none | `render.js`/`canvas.js` | S165 |
| ☐ | R-20 | 导出 JSON 原样（不内联 base64、不做 lossy）；跨域说明写入 `API.md`/README（文档同步） | `data.js::exportJSON` | S163 |
| ☐ | R-21 | 场景入库 S157–S166（`board-reference/scenarios/S157-*.json`…）+ 全量场景计数只增 | `board-reference/scenarios` | 全部 |
| ☐ | R-22 | **缓存失效与重试**：payload 内容变化/节点删除时清除对应缓存 key；`error` 态允许"重试"（重新预加载，超次仍失败则保持 error 占位）；draw 重入保护（同一 key 同时只发一次预加载） | `BR.payload.cache/setContent/preload` | S158/S166 |
| ☐ | R-23 | **fit 计算与 natural 默认值**：natural 未知时按节点宽高初始化（cover/fill 不依赖 natural；contain/none 需 natural，缺失时先按节点尺寸显示、加载完成回调再修正并重绘一次） | `BR.payload.render/onSettled` | S159 |

## 7. 验收场景（S157–S166，断言读 DOM + 数据，禁内部函数自证）

| # | 场景 | 操作 | 断言 |
|---|---|---|---|
| **S157** | URL 图片渲染 | 创建 image → 属性窗填 `data:image/png;base64,…`（1×1 或 8×8 测试图）→ 确定 | `.node-payload[data-payload-kind="image"][data-payload-state="ok"]` 存在、`href` 一致、fit=contain 的 preserveAspectRatio 正确、节点框内 |
| **S158** | 加载失败占位 | 设置非法图片 data（如 `data:image/png;base64,AAAA`）或坏 https URL | 出现 `.payload-state` 失败文案 + alt 文本；数据保留；改为有效内容后恢复 ok；无未捕获异常 |
| **S159** | 适配模式切换 | contain→cover→fill→none 依次切换 | 每次 `data-payload-fit` 与 `preserveAspectRatio`/`width/height` 断言正确；裁剪范围=节点框；取消属性窗不改变 |
| **S160** | 属性窗上传 | 用 File/DataTransfer 模拟选择 PNG → 确定 | payload.url 为 `data:image/`；natural 记录；渲染 ok；取消时零写入；超限文件 toast 拒绝 |
| **S161** | 拖入文件 | 拖 PNG 到空白画布；再拖 SVG 到已有 image 节点 | 空白处创建 image 节点（尺寸等比 ≤480×360）；落到节点替换 payload；非法类型/超限不产生节点 |
| **S162** | SVG 代码渲染 + 清洗 | 粘贴含 `<script>`、`onload=`、外部 `<image href="http…">`、`<style>@import</style>` 的 SVG → 确定 | 保存的 `svg.svg_code` 无 script/on*/外链/style；渲染为 `data:image/svg+xml,` 的 `<image>`；非法（无法解析）代码被拒绝且旧值保留 |
| **S163** | 导出/导入 roundtrip | 图片（url/fit/alt/natural）+ SVG（code/fit）+ 仅 token 节点 → export→import | 全字段保留且数值一致；token-only 节点显示 token 占位；`exportJSON` 不出现 base64 内联新增 |
| **S164** | 复制/撤销 | 复制 image/svg 节点；undo/redo 设置 payload 的操作 | 副本 payload 深拷贝；undo 恢复旧 payload、redo 恢复新；复制不共享可变对象 |
| **S165** | 缩放/旋转/选中/连线/锁定 | 对 image/svg 节点缩放、旋转、点击选中、连线、锁定后双击 | 载荷跟随变换、命中由节点框承担、连线锚定节点边界；锁定后 payload 不可改（toast）且渲染不变 |
| **S166** | 空占位/清除/重设 | 新建 image（空）→ 查看占位；设置内容；右键清除内容 | 空态占位文案正确；清除后回 empty 占位且数据清空；undo 可恢复；双击聚焦内容字段 |

## 8. 裁决记录（Q1–Q7，**已裁决**）

用户 2026-12-13 确认：**Q1–Q7 全部按默认选项生效**（无修改）。实现者按"生效值"执行。

| # | 问题 | 用户裁决（生效值） |
|---|---|---|
| Q1 | image 内容形态 | **A `url`（http/https/data:image）为主 + `token` 兼容保留** |
| Q2 | SVG 渲染方式 | **A 清洗后 data-URL `<image>`**（安全、无 id 冲突） |
| Q3 | SVG 清洗强度 | **A 严格**：去 script/on*/foreignObject/iframe/外部引用/style/doctype |
| Q4 | 剪贴板粘贴图片 | **A v0.1 不做**（P1 加 paste 事件） |
| Q5 | 拖入文件 | **A 支持**（空白创建 + 落到节点替换） |
| Q6 | natural 尺寸持久化 | **A 持久化**（写入=设置内容/加载完成回调，render 不写） |
| Q7 | 内容大小上限 | **A 图片 dataURL ≤2MB、SVG code ≤200KB**（localStorage 配额约束） |

## 9. 非目标

N1 不内联 base64 导出（data: 原样除外）；N2 不做远端素材上传/token 解析服务；N3 不做画布导出 PNG 的 CORS/taint 处理；N4 不做视频/附件/音频载荷；N5 不做剪贴板粘贴（Q4-A，P1）；N6 不做 SVG 动画/脚本能力的白名单放行（严格静态）；N7 不改 table/group 的既有链路。
