# seg_ref 功能域监督抽查报告（2026-12-12）

> **性质**：软件工程专家（engineering-expert）履行**事中/事后监督**的第一份实现-规范符合性抽查（task-169）。只读代码，不改任何源码/场景/证据。
> **触发**：用户 2026-12-12 质问「一个懂软件工程的人监督开发流程，它监督了吗」——S1「消费方统一」后仍遗留 **pending 状态第二点无段吸附预览**（用户实测：armed 正常、hand 正常、pending 不正常）。
> **抽查快照**：HEAD=`a5d7e21`（独立复验 112/112 PASS，19:53）；**工作区存在在途修复 task-168**（`git status`：`M connector-tool.js`、`M preview.js`、未跟踪 `scenarios/103-pending-preview.json` 与 `.tmp-s103/`）。**本报告结论以 HEAD 为准**；G1/G2/G4 在 T168 提交后需重审。
> **依据**：`docs/design/connector-interaction-spec-v0.md`（v0.3 生效）、`docs/guides/seg-ref-remediation-plan-2026-12-11.md`、`board-reference/{connector-tool,preview,render,route,canvas,data,context}.js`、`evidence/review/independent-review.md`（19:53）、git 历史。

## 0. 先回答「监督了吗」（事实，不绕）

| 问题 | 事实 |
|---|---|
| 事前评审做了吗 | **做了**：G2 两轮（M1–M11 / R1–R7）、seg_ref 整改计划（S0–S9）、12 项重路由风险与根因（几何双源/8 层假阳性/S3 非原子）都由评审产出；S91–S96 场景与主 bug 修复随之落地。 |
| 事中/事后抽查做了吗 | **没做**：S1「几何一致」交付后我**未做任何实现-规范符合性抽查**，只依据任务完成声明与 commit message；未验证「消费方统一」是否真的统一到三路径预览。 |
| 后果 | pending 段/端点预览缺口穿过 G2→S1→独立复验 112/112，最终由**用户实测**发现——用户质问成立。 |
| 我的计划也有责任吗 | **有**：整改计划 S1 只写「消费方统一」，**没有把「三路径预览矩阵 + 复用点清单」写成可验收条件**；G5 复验模板也未要求三路径对照，导致「统一」无法判定。 |
| 现在补什么 | 本报告 §2 缺口清单（G1–G12）+ §4 监督机制 7 条（含每里程碑强制抽查、复用点清单、缺口跟踪表、三路径矩阵、未覆盖项门）+ 立即把 G1/G2/G3/G9 追加为 task-168 验收条件。 |

## 1. 三路径一致性对照（核心发现）

判定入口、预览入口、高亮渲染理想上应各只有 1 个；实测如下（HEAD）：

| 路径 | 触发 | 吸附判定 | 候选→落点 | 高亮渲染入口 | 路由预览 | 高亮 mark（HEAD） |
|---|---|---|---|---|---|---|
| **armed**（未点第一点） | `connectorTool` 模式、无 pending | `pickSnap` | element/container→snap；segment/endpoint→点 | `preview.snap` / `preview.snapPoint` | 无（规范 S1 要求无） | ✅ element: halo+mark；segment/endpoint: 圆点 |
| **pending**（已定第一点） | pending | `pickSnap` | element→snap+halo；segment/endpoint→仅终点坐标 | `preview.connector` | ✅ route-preview | **❌ segment/endpoint 无任何 mark/halo**（element 有） |
| **hand**（拖端点） | endDrag | `pickSnap` | element→snap；segment/endpoint→点 | `preview.snap` / `preview.snapPoint` + `render.previewRecord` | ✅（render 预览，独立路径） | ✅ element+segment/endpoint |

**结论**：①**判定同源**（三路径都调 `connector-tool.js::pickSnap`）——这一层「统一」成立；②**预览渲染不同源**（三套入口 + 第四套 render 预览）；③**pending 段/端点 mark 缺失**=用户本次实测缺口，证据：HEAD `preview.connector` 只渲染 element halo 字符串，不渲染 segment/endpoint 标记；HEAD `pending` 分支调用它时未传 marker（该参数只在**未提交**的工作区版本存在）。

### 1.1 未复用点清单（U 清单）

| # | 未复用点 | 位置（HEAD） | 用户可见影响 |
|---|---|---|---|
| U1 | 吸附判定包装函数 `resolveAnchor` 定义并导出，但**全仓 0 调用点**；三路径直调 `pickSnap`，`record` 构造在 `complete`/`completeSegment`/`move`/`finish` 各自复制 | `connector-tool.js` | 规范 C1/C3「唯一入口、同一返回值」名义存在、实际未用；后续任一路径改规则会再次分叉 |
| U2 | 三路径预览渲染入口不同：`preview.snap`（element 光环）/ `preview.snapPoint`（点）/ `preview.connector`（路由+可选 element 光环）/ `render.previewRecord`（hand 实时路由） | `preview.js`、`render.js` | pending 段/端点无标记（本次用户 bug）；同候选点在三个状态观感不一致 |
| U3 | `.snap-mark/.snap-halo` HTML 有 **3 份拷贝**（`preview.connector` 的 halo、`preview.snap`、`preview.snapPoint`）；工作区在途修复又新增第 4 份 `markHtml` | `preview.js` | 改一处样式/半径需改四处；本次修复即走「再加一份」而非抽公共函数——**缺口会复发** |
| U4 | 路由预览两套实现：pending 用 `preview.connector` + `route.avoidOffset`；hand 用 `render.connectorGeometry` + `route.build` + `route.offsetFor`（缓存偏移） | `connector-tool.js`、`render.js`、`route.js` | 同一候选点在 pending/hand 可能显示不同绕行/偏移（边缘情况下用户会感到「预览跳」） |
| U5 | junction 命中用 `rec.position` 缓存判断（canvas），junction 渲染用解析后端点（render） | `canvas.js`、`render.js` | 宿主重路由后缓存与可见点不一致时，点击汇聚点可能无响应或误判 |
| U6 | 弧长参数数学两套：`connector-tool.js::segU` 与 `route.polylineLength/polylinePointAt`；u 量化 1e-6（规范 §2.7a 要求 1e-4） | `connector-tool.js`、`route.js` | 绑定点与解析落点可能有亚像素差；规范符合性存疑 |

## 2. 缺口清单（G1–G12，含代码位置/用户影响/严重级）

| # | 缺口 | 代码位置 | 用户可见影响 | 级别 | 建议闭环 |
|---|---|---|---|---|---|
| **G1** | pending 第二点移到连线段/自由端点时**无吸附标记**（halo/mark 均无）；element 正常 | `connector-tool.js::move` pending 分支 + `preview.js::connector`（HEAD 无 marker 参数） | 用户无法判断"是否吸到线上"；本次用户实测 bug | **P0** | task-168 修复并转绿 S103 |
| **G2** | 三路径预览渲染未复用（U2/U3）：pending 走 `preview.connector`，armed/hand 走 `snap/snapPoint`；标记 HTML 3–4 份拷贝 | `preview.js` 全文件、`render.js::connectorGeometry(usePreview)` | 本次缺口的结构性根因；任何单路径修补都会再次分叉 | **P0**（结构） | 抽 `preview.mark(pick,scale)` 单一标记函数 + 单一 preview 入口；三路径只调它 |
| **G3** | `resolveAnchor` 死代码（0 调用）；C1「唯一判定入口」未落地 | `connector-tool.js`（定义/导出处，无调用） | 判定/记录构造分散 4 处（complete/completeSegment/move/finish），规则漂移风险 | P1 | 三路径改为 `resolveAnchor` 返回值驱动（含 record），删除重复构造 |
| **G4** | **在途修复本身仍在重复**：`preview.js` 工作区新增 `markHtml`，与 `snapPoint` 的 HTML 同款拷贝；`preview.snap` 未复用 | `preview.js`（工作区未提交） | 行为可修好、结构债务加重；下次同类 bug 概率不降 | P1 | T168 验收加一条：`.snap-mark` 只允许在 1 个函数中产生（grep 可查） |
| **G5** | 路由预览双实现（U4）：pending 与 hand 的偏移/绕障来源不同 | `connector-tool.js::move`、`render.js::connectorGeometry`、`route.js::avoidOffset/offsetFor` | 边缘情况下 pending 与 hand 预览路径不同 | P2 | 统一用 `route.previewPath` 入参（同一个 resolved 端点 + 同一 ignore 集） |
| **G6** | junction 命中/渲染坐标源不一致（U5） | `canvas.js` junction 检测（`rec.position`） vs `render.js::junctionMarks`（`g.s/g.e`） | 重路由后汇聚点点击/拖动可能失效或误判 | P1 | junction 检测改用 `connectorGeometry` 解析点 |
| **G7** | `degradeBrokenSegRefs` 仍**无调用点**（仅在 normalize/remove/export 时机隐式处理） | `data.js`（定义+导出，无调用） | 宿主几何退化（折点塌缩/长度<0.5）后不降级、无 toast，直到刷新 | P1 | 接数据结算点：端点拖动结束/元素移动缩放结束/undo/remove/属性变更 |
| **G8** | 规范 v0.3 仍写「引用链深度 ≤8」（§2.7「成环/深度」行、§2.7 S3 段首、§8 落地映射的 route/render 行），代码已按用户裁决改为只防环（`data.wouldCycle`） | `docs/design/connector-interaction-spec-v0.md` | 规范与实现对不上；新成员按规范会再次实现深度上限 | P1 | S9 规范 v0.4：去深度、写环检测/文案/u 语义 |
| **G9** | 用户报告缺口的回归场景 S103 **未入库**：untracked；断言内含 `throw new Error('S103D=…')` 调试语句；`.tmp-s103/` 未清理 | `scenarios/103-pending-preview.json`（untracked） | 缺口无正式红线；独立复验 112/112 **不包含** S103 | **P0（流程）** | scenario-tester 将 S103 转为正常断言并入库；Lead 将 112→113 全绿写入验收 |
| **G10** | 验收口径：独立复验 112/112 PASS 同份报告自述 S4–S7（数据结算/junction 同源/性能/u 语义）未做，Lead 放行未显式接受或排期 | `evidence/review/independent-review.md` §三 | 用户看到「PASS」但 P1 缺口仍在；用户反馈恰落其中 | P1（流程） | 复验报告必须列"未覆盖项"；Lead 放行必须显式「接受/排期/阻塞」三选一 |
| **G11** | 复制/粘贴判定重复且文案不一致：canvas 用「自由端点的连线不能复制…」，context 用「自由端点或段绑定记录不能粘贴…」 | `canvas.js::duplicateSelection`、`context.js` paste 分支 | 交互提示不一致（功能行为均拒绝，问题轻） | P3 | 抽 `connector.copyGuard(nodes)` 共用判定与文案 |
| **G12** | 参数化精度不一致：绑定写 u 量化 1e-6；规范 §2.7a 要求 1e-4；`segU` 与 `polylinePointAt` 两套弧长实现（U6） | `connector-tool.js::segU/completeSegment/finish`、`route.js` | 亚像素差/规范偏差；跨版本回放可能不稳定 | P3 | 统一 u 常量与弧长函数；写入按规范 1e-4 |

> 观察项（不计缺口）：`render.bounds` 用节点 bbox 而非路由几何——非 seg_ref 范围，另案；`preview.connector` 的 element halo 与 `preview.snap` 也有重复（并入 G2）。

## 3. 规范条款 vs 代码（v0.3 逐条）

| 条款 | 判定 | 依据（HEAD） |
|---|---|---|
| §1.1 四态 + entry | **符合** | `connector-tool.js::state()` 返回 idle/armed/pending/hand；entry 记录并可断言 |
| §1.2 迁移表 | **部分** | 主干路径实现；S2/S3 组合事件靠代码约定，部分组合未被场景覆盖（见 G10） |
| §1.3 入口规则 | **符合** | 左栏 `arm`；元素工具栏 `startEntry(...,allocate)`；S22 已改 armed |
| §1.4 退出/完成 | **符合** | 右键/Esc/pointercancel/blur 均 exit（pointercancel 走 cancel 不回写）；tool 完成回 armed、element 回 idle；由 S22/S17 覆盖 |
| §1.5 事件通道 | **部分** | undo/redo/复制/删除在 `app.js` 有 idle 守卫；wheel/平移等只做了主干，S1–S3 全矩阵无集中表 |
| §1.6 状态与预览 | **部分（含 G1）** | S2 段/端点无高亮 mark；S1 无路由、S3 有路由正确；候选与预览同值由 `pending.end=pick` 保证 |
| §1.7 I1–I4 | **部分** | I2 只读预览已由「原子化 endDrag.preview」保证；I1 互斥靠多处分支拦截（无集中守卫）；I3/I4 有实现、缺三状态指纹场景 |
| §2.1 可锚定目标 A/B/C/D/E | **符合** | element/container/segment/endpoint 分类；D 仅自由端点 |
| §2.2 判定范围 | **符合** | lim/near/hysteresis 均按 `屏幕px/scale` 换算 |
| §2.3 分层判定（嵌套/重叠） | **符合** | Tier-A 极大内层 + element/container 包含剔除；C/D 不参与包含；S84/S85/S86 真拖拽回归 |
| §2.4 并列裁决 | **符合** | pri 0 端点 / 1 段 / 2 元素 / 3 容器；z→面积→id→距离 |
| §2.5 防抖 | **符合** | `prevKey` + `pri` + 3/scale 滞后；S86 覆盖 |
| §2.6 落点/量化/第一端点锁定 | **部分** | 锁定已修（`pending.startRecord`）；C 段落点精度按 0.1 未显式量化（见 G12） |
| §2.7 记录/生命周期/S3 四分支 | **部分（G7/G12）** | seg_ref 结构/环检测/导出 lossy 符合；`degradeBrokenSegRefs` 未接线（G7）；u 精度 1e-6（G12）；S3 原子化符合（endDrag.preview + finish 一次提交） |
| §2.8 junction × seg_ref | **部分（G6）** | 渲染语义顶点含解析落点、含绑定端禁拖已实现；命中仍用 `rec.position` |
| §2.9 复制/粘贴 | **部分（G11）** | 两端非 attached/含 seg_ref 均拒绝；判定/文案两处重复 |
| §2.10 排除规则 | **符合** | S1/S2 ∅；S3 排除 X 自身 + 两端 attached 元素；paint/connector 不作元素候选 |
| §2.11 C1–C4 | **部分（G3/G2）** | C1 resolveAnchor 未用（G3）；C2 findTarget 已彻底删除（符合）；C3 预览/提交同源由同一次 pick 保证；C4 pickSnap 签名保留（部分断言场景转 DOM 后仅调试用途） |
| §2.12 起点位置分配 | **符合** | `anchor.allocate`：front 组→占用量→cos→边序→最宽空隙→pinned；S89/V19 覆盖 |

## 4. 监督机制建议（把"抽查"变成流程，而不是我的自觉）

| # | 机制 | 具体做法（可执行） | 产出/检查点 |
|---|---|---|---|
| M1 | **每里程碑强制符合性抽查** | 每个 S 任务完成、每次用户反馈后，监督者做 15 分钟只读抽查（对照本报告模板：三路径 + 双套逻辑 + 规范逐条），产出 1 页 audit；**抽查未过 = Lead 不验收** | Lead 验收清单第 0 项「本批抽查报告存在且结论 PASS」 |
| M2 | **实现回报强制「复用点清单」** | P0/P1 交互改动完成回报必须附 3 行表：吸附判定函数（名+调用点）/ 预览渲染入口（名+调用点）/ 高亮 mark 产生处；armed、pending、hand 各填一行；缺 → 视为未完成 | 抽查直接对照该表 grep 复核（如 `.snap-mark` 只允许 1 处产生） |
| M3 | **三路径一致性矩阵进 G5** | 同一个候选点（段中点/元素框/自由端点/分区边）分别在 armed、pending、hand 触发，断言：高亮 class 相同、坐标差 ≤0.5px、目标 id 相同；S103 扩为参数化矩阵（或 S103a/b/c） | scenario-tester 复验模板新增「三路径矩阵」小节；不过不 PASS |
| M4 | **缺口跟踪表** | 我维护 `docs/guides/supervision-gap-register.md`：G 编号/状态(open/fixed/verified)/任务 id/证据；每批更新；用户反馈必须落 G 项或新场景 | Lead 每次放行前看 G 表 open 数；本报告 G1–G12 为初始内容 |
| M5 | **「未覆盖项」验收门** | 独立复验报告强制列「未覆盖/为什么未覆盖」；Lead 放行必须显式三选一：接受 / 排期（给任务）/ 阻塞；禁止用 112/112 总数掩盖 P1 缺口；**证据以 DOM/数据断言为准、截图只作补充**（用户已明确批评"看图片"这种限制） | 复验报告格式检查；本次 S4–S7 按此补一次 Lead 裁决 |
| M6 | **规范同步门** | 用户裁决（如去 8 层）→ 规范 v0.4 与实现同批完成；规范未同步前，Lead 不得放行相关批次 | S9 立即派发；G8 关闭条件=v0.4 生效 |
| M7 | **抽查随机化 + 度量** | 每批随机抽 2 条规范条款 + 1 条已关闭缺口做代码复核；报告统计：本批抽查条款数、缺口新开/关闭、闭环率、抽查发现的 P0/P1 数 | 每批给 Lead 一行数字；如实回答「监督了吗」 |

## 5. 自我评价（诚实）

- **做对的**：G2 两轮把设计缺口（M1–M11/R1–R7）压到可实施；整改计划定位了三类根因并转成 S0–S9；S91–S96 场景成为真实红线；主 bug（路径不跟随/深度/原子性）已修到 112 场景绿。
- **缺位的（事实）**：① S1「消费方统一」交付后**未做一次实现-规范抽查**，只读完成声明；② 计划把「统一」写成口号，**未定义三路径预览矩阵/复用点清单**，该验收条件不可判定；③ G5 复验模板未覆盖三路径；④ 无缺口跟踪表、无抽查节奏，导致 **pending 预览缺口在两轮评审 + 112/112 复验后仍由用户先发现**。
- **定性**：事前评审到位、事中/事后**监督缺位**——用户质疑成立，不辩解。
- **补救（立即）**：① 本报告 → 缺口表上线（M4），G1–G12 分配到任务；② task-168 验收追加 4 条：S103 去 `throw` 转真断言并入库、112→113 全绿、`.snap-mark` 仅 1 处产生（M2 表）、三路径矩阵（M3）通过；③ G7（degrade 接线）与 G8（规范 v0.4）各开任务；④ 后续每个里程碑我主动抽查并公开 M7 数字，无需用户再问「监督了吗」。

## 6. 复现命令（只读抽查口径，任何人可复核）

```powershell
git show HEAD:board-reference/connector-tool.js | Select-String "resolveAnchor|preview\.connector|preview\.snap"   # 三路径调用点
Select-String -Path board-reference/preview.js -Pattern "snap-mark|snap-halo"                                        # 标记产生处（应只剩 1 个函数）
Select-String -Path board-reference/*.js -Pattern "degradeBrokenSegRefs\("                                           # 应至少 1 个调用点
git ls-files -- board-reference/scenarios/*.json; git status --porcelain                                              # S103 是否入库
Select-String -Path board-reference/scenarios/*.json -Pattern "connectorGeometry|pickSnap|resolveAnchor|segPoint|polylinePointAt"  # 自证审计（应为 0）
```
