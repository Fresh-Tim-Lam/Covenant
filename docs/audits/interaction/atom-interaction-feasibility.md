# 原子模型交互 / 实现可行性评审（2026-12-08）

> **用途**：对照 `atom-model-v0.md` §4 七操作×四原子矩阵与 §7 空间语义，核对现有 viewer 支持度、给出 P0/P1 顺序与测试策略；只评审，不改设计。
> **读者**：Lead、arch-owner、元素工厂/交互实现者。
> **输入（只读）**：`docs/design/atom-model-v0.md`、`docs/design/element-factory-v0.md`、`packages/render/src/**`、`packages/layout/src/**`、`packages/patch/src/gate.ts`。
> **方法**：读运行时代码与既有 DOM 测试，逐项标 ✅已支持 / 🟡需改 / 🔴缺失 / ⚠️冲突；结论均给符号路径。

## 0. 三行结论

- **最可行**：整边/段两级选择补全、边标签可点选、元素工厂 catalog 投影 + 创建表单迁移——都在 viewer 字符串脚本内可改，不碰 schema/golden。
- **最大风险**：`representation: line|contact` 的自动贴合/布局约束（layout 无求解器、frames 无显式几何、relation 端点只支持元素）；v0 只能做"契约+校验+边界标记"，不能承诺自动吸附。
- **P0 顺序**：①整边/段选择语义 → ②边标签可选中 → ③frame 只读选择/批注（运行时注入热区，静态 SVG 不变）→ ④工厂 catalog 迁移；contact 与区域编辑放 P1。

## 1. 交互矩阵（七操作 × 四原子）

图例：✅ 现有实现可用；🟡 需改/仅部分；🔴 缺失；⚠️ 现有行为与目标语义冲突。

| 操作 | 节点 | 线 | 区域（frames） | 标签 |
|---|---|---|---|---|
| 创建 | 🟡 编辑态双击空白/工具栏放置→表单→暂存 add；仅编辑态，kind 取自现有 doc，非工厂 | 🟡 检查器 `⇒` 连线→点目标→关系表单→暂存 add；无拖拽预览线/连接点 | 🔴 无 frame 创建 UI/ops；gate v0 只放行 annotations+elements/relations | 🔴 无独立标签创建；名称/边文由对象创建派生 |
| 选择 | ✅ 单击 `.node` 开窗；🔴 无 Shift 多选/框选（`selected` 单值） | ⚠️ 单击 `.seg-hit` **总是**选中"段"（2 点边也一样）；整边须段窗按钮，非"单击选整条" | ⚠️ 无 frame 监听：边界点击落入 document 清空选择；内部因 `fill="none"` 天然穿透（规则只实现一半） | 🔴 边标签是独立 `<text>`、无监听；点它=点空白；节点名文本属于 `.node`，选中的是元素不是标签 |
| 编辑 | ✅ 编辑态检查器改 name/summary/tech+pins，即时改 SVG 文本，走 edits.json | 🟡 只能改 summary；标签文字由 `relationLabelText(props/kind)` 决定，改 summary 不改标签；无 props 编辑 | 🔴 无表单/ops | 🟡 节点名可改；边标签不可编辑；无独立标签 |
| 移动 | 🟡 编辑态拖拽→写 pins；无吸附/参考线/多选；非编辑态拖=平移画布 | 🔴 无端点/折点拖拽；schema 的 `routing/waypoints` 未被 render/layout 读取 | 🔴 无组移动；frame 边界由 `frameBox(members)` 自动推导，不能单独拖 | 🔴 不可拖，位置由 `placeLabels` 自动 |
| 删除 | ✅ 编辑态 Delete→暂存 remove；批注/关系/frame 引用拦截 | ✅ 编辑态 Delete→暂存 remove；批注（含段级）拦截 | 🔴 无 | 🔴 无独立标签，随对象删除 |
| 复制 | 🔴 无 Ctrl+C/V 复制；`copySelection` 只是复制语义+批注 JSON 到剪贴板 | 🔴 同上，不产生副本 | 🔴 无 | 🔴 无 |
| 批注 | ✅ 角标+小窗+状态流转+导出 | ✅ 整边+段级批注均已实现（段窗/段角标/段 target） | 🔴 schema 支持 frame/region target，但 viewer 的 badgePos/renderWin 只处理 element/relation（frame 批注无落点，region 无渲染） | 🔴 annotation target 无 label 类型；"标签是内容、批注是意图"无目标 |

**矩阵外 6 条交互不变量（§4）现状**：①Esc 目前一次性清窗/表单/连线/放置，无"先取消进行中再取消选择"两段式（`html.ts::keydown`）→⚠️；②空白点击取消选择 ✅；③双击空白在非编辑态=缩放、编辑态=创建，与"空白双击=创建"冲突→⚠️；④区域穿透只做了内部穿透，边界选择缺失→⚠️；⑤仅批注/增删元素关系有 `pushUndo`，节点拖拽 pins 无撤销，无全局栈→🔴；⑥顶栏有编辑态/暂存计数，无常显模式条→🟡。

## 2. 空间关系语义：`representation: line | contact`

**现状（结论：schema 尚未提供，0 实现）**：`schema/kernel.schema.json` 与 `packages/core/src/types.ts` 均无 `representation`/`contact`（`atom-model-v0.md` §7 标注 Ask First）。新增前不能落任何实现。

| 链层 | 现状与依据 | v0 可行做法 | 风险 |
|---|---|---|---|
| 契约 | relation 只有 from/to/kind/summary/routing/waypoints；无 representation | 先授权 schema：`representation` 枚举 + contact 语义声明段 | 破坏兼容；需 gate/validate 正反例 |
| 布局 | `layout()` 把所有 relation 加入 `adj`/rank/端口/edges；无约束求解器，只有 pins | contact 关系**排除**出 rank/端口/edges（定位仍由元素 rank 决定）；贴合只做"终态几何校验" | 排除会改变现有图布局与 golden；pins 后无自动对齐 |
| 渲染 | `renderSvg` 对每个 layout edge 画 path+marker；`frameBox` 用 members 推导区域框 | contact 不画线；画"边界贴条/角标"；复用节点 rect 几何 | 需要新增几何/图例；不得改变无 contact 文档字节 |
| 事件 | `html.ts::relationSegments` 用 layout.edges 建段热区/窗口/段批注；整边窗口靠段窗按钮 | contact 不生成段；点击共享边界/贴条选中整条 relation；禁止 contact+segment | 边界命中容差、多个 contact 同边界歧义 |
| 区域 | relations 端点只支持元素；frames 不是元素、无显式 bounds/parent/axis/order | 仅支持元素↔元素 contact；区域接触延后 | 区域 contact 需 schema+布局大改 |
| 投影/消费 | `projectDoc` 未投影 representation；CDV/alignment 无 contact 语义 | 投影 `representation` 与 contact 声明；alignment 同等读取 | 多视图/历史视图一致性与测试面扩大 |

**可行性判断**：v0 可做"契约 + 校验（从最终 rect 派生 adjacent/flush/overlap）+ 边界标记 + 选择"，**不可做**自动贴合/吸附布局（无求解器、frames 无显式几何、pins 是唯一人工布局手段）。

## 3. 元素工厂迁移对 viewer 创建表单的影响

**现状（四处硬编码，正是工厂要收编的）**：`script-elem-toolbar.ts::elementKindOptions()` 扫描当前 doc 已有元素 kind（空图只有 container）；`templateForKind()` 克隆首个同 kind 元素的 props/tech；`ELEM_PALETTE` 另硬编码 5 种 c4 类型；`script-edit-elements.ts::submitCreateElement()` 只校验名称非空/不重名；关系侧 `script-edit-relations.ts::relationKindOptions()` 同样从现有 relation 取词表。

**最小改法（不改 schema/render 行为）**：
1. 构建期把 `ElementFactory.list()`（落点建议 `packages/profile/src/factory.ts`）投影为**全局一份** `DATA.factory`（kind/shape/defaults/required/constraints），不要按 view 重复；viewer 运行时只读 DATA（单文件 HTML 无法运行时 import TS 包）。
2. `elementKindOptions()`→catalog kinds（保留"catalog 缺失时旧逻辑"回退）；`templateForKind()`→catalog 的 defaults，替代"从现有元素克隆"；`ELEM_PALETTE` 改为 catalog 子集，避免两套词表。
3. `submitCreateElement()` 用 catalog required/defaults 生成 ElementDef：必填缺失→alert/findings；props 默认合并；仍只进暂存，patch/gate 仍是最终权威。
4. 双向一致性测试：构建期断言 `DATA.factory == factory.list()`；DOM 测试断言下拉==catalog；现有 `element-edit.test` 的"选项来自当前 doc"用例需同步改写；SVG golden 不变。

**风险**：viewer 端必须有一份"通用 create"逻辑（声明式即可），否则工厂仍不是唯一入口；若选择把工厂 TS 编译进 bundle，会显著增大单文件 HTML。建议先接创建表单（最小闭环），CLI/agent 走真实工厂 `create()`。

## 4. P0/P1 顺序与测试策略

### P0（先做，低风险，不改 schema/golden）

| # | 项 | 最小改法 | 测试 |
|---|---|---|---|
| P0-1 | 整边/段两级选择 | 2 点边默认整边窗口（无 segment）；多段边保留段窗，并增加"整边"直接入口（边标签/边角标或 Alt+点击） | `html.dom.test` 段/整边用例；真实浏览器 `scripts/interaction/run.mjs` 点段/点边 |
| P0-2 | 边标签可选中 | `edge-label` 文本加 data-id+pointer-events，点击开整边窗口（标签仍无独立语义） | DOM 点标签开窗、点空白关闭；真实浏览器 |
| P0-3 | frame 只读选择/批注 | 构建期投影 frame bounds；运行时按 `ensureSegHits` 模式注入透明命中带（静态 SVG 字节不变）；counts/badgePos/renderWin 支持 frame；内部穿透保持 | DOM 边界点选/内部穿透/角标；`pnpm golden` 应零 diff |
| P0-4 | 工厂 catalog 迁移 | 见 §3：DATA.factory + 表单/工具栏改读 catalog + 回退开关 | 工厂 parity 单测；`element-edit.test` 更新；`pnpm test` |

### P1（依赖 schema/布局/大改，逐项单独立项）

| # | 项 | 依赖/风险 | 测试 |
|---|---|---|---|
| P1-1 | `representation: line|contact` 契约+校验+边界标记 | schema 授权；layout 排除 contact；涉及 golden | schema 正反例、gate/validate、golden 评审、真实浏览器点边界 |
| P1-2 | 区域编辑/组移动/嵌套 | 需 `frame.parent/overlap/axis/order` + gate frame ops；高 | 新 schema 用例、layout 用例、DOM 组移动 |
| P1-3 | 线端点/折点编辑 | schema 已有 routing/waypoints 但 render/layout 未消费；高 | layout/render 单测、真实浏览器拖拽 |
| P1-4 | 多选/框选 | 单 `selected`/单窗口模型，牵动所有事件；中高 | DOM 多选/框选、真实浏览器 |
| P1-5 | 原子复制/粘贴 | 需 id 重映射+引用重写+gate；中 | DOM 复制后导出 ops、gate 校验 |
| P1-6 | 全局撤销 + 模式条 | 现有 `pushUndo` 仅局部；中 | DOM 逐步撤销、真实浏览器 |
| P1-7 | 独立标签原子（可 attach 任意图元） | schema 无 label 实体/target；高，建议 v1 | schema/渲染/事件全套 |

## 5. 做不了 / 高风险（不要承诺）

1. **独立标签原子**：schema 无 label 实体、annotation target 无 label、canvas 不透明；v0 只能把标签当 name/props.label 的呈现文本，做不了"标签可 attach 任意原子"。
2. **contact 自动吸附/贴边布局**：layout 只有 rank+pins，无约束求解；frames 无显式 bounds；v0 做不了自动对齐，只能校验/标记。
3. **区域↔区域 contact**：relation 端点只校验元素；frames 不是元素且无显式几何。
4. **区域嵌套/泳道顺序/组移动**：缺 frame.parent/axis/order，且 frameBox 是成员包围盒；需 schema+layout 重做。
5. **线端点/折点拖拽**：routing/waypoints 是 schema 死字段（render/layout/viewer 均未读），等于从零实现路由编辑。
6. **区域"点边界选区域"**：边界只有 1.4px 描边且常被成员节点覆盖；需运行时命中带+优先级规则+真实浏览器验证，不能只靠 DOM 单测。
7. **region 批注（view+rect）**：schema 有 target 但 render/viewer 均未渲染矩形/角标，是独立子系统。
8. **全局撤销/两段式 Esc/模式可见**：当前状态机分散在 html.ts+多个脚本分片，改动面大，易回归。
9. **双击空白=创建**：与现有"双击缩放"UX 冲突，需 Lead/用户先裁决模式语义再改。

## 6. 证据索引（文件/符号）

- 原子矩阵与矩阵外不变量：`docs/design/atom-model-v0.md` §4；空间语义方案：§7。
- viewer 事件/选择/窗口：`packages/render/src/html.ts` `openWindow`/`selected`/`clearSelection`/`ensureSegHits`/`bindSegHit`/`annsForScope`/`counts`/`badgePos`/`renderWin`/`applyEditUi`/`copySelection`/`nodeDrag`/`keydown`。
- 增删元素/关系：`packages/render/src/viewer/script-edit-elements.ts` `elementKindOptions`/`templateForKind`/`submitCreateElement`/`deleteBlockReason`；`script-edit-relations.ts` `relationKindOptions`/`stageToggleRelRemove`；`script-elem-toolbar.ts` `ELEM_PALETTE`/`beginPlace`。
- 渲染线/区域/标签：`packages/render/src/index.ts` `renderSvg`/`edgePaint`/`frameBox`/`edge-label` 输出/`annotationCounts`。
- 布局：`packages/layout/src/index.ts` `layout()`（relations→adj/rank/edges）、`routePorts`/`clearPath`/`segmentMidpoint`；`relationLabelText`。
- 契约/校验：`schema/kernel.schema.json`（relation 字段、annotation target 无 label、frame target 存在）、`packages/core/src/types.ts`、`packages/patch/src/gate.ts`（v0 只放行 annotations+elements/relations）。
- 现有测试：`packages/render/src/html.dom.test.ts`（段/整边/标签相关）、`packages/render/src/viewer/{element-edit,relation-edit,cdv}.test.ts`、`packages/render/src/viewer.verify.test.ts`、`packages/layout/src/layout.test.ts`。
