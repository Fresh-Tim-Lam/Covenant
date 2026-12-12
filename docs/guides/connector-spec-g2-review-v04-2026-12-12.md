# G2 定点复审意见：连线交互规范 v0.4（2026-12-12）

> **对象**：`docs/design/connector-interaction-spec-v0.md` v0.4（300 行）+ 附录（106 行，非规范，未 commit）。
> **评审人**：engineering-expert｜**门禁**：`docs/guides/engineering-process-v1.md` §1 G2 / §2；对照 `docs/guides/supervision-gap-register.md`（G1–G12）。
> **结论**：**需修订（R1–R3 必改，约 5 分钟；R4–R6 建议同轮）**。核心 G8/G12 关闭成立，修订后即批准。

## 一、Lead 指定核查项

| 项 | 结论 |
|---|---|
| **G8 去层数上限** | **实质关闭**。主文件「8 层 / 深度≤8 / 引用链深度」计数均为 **0**；成环规则 = 子线→宿主有向图、双端出边、迭代 DFS/BFS+visited、无深度上限、创建/S3/粘贴/导入统一同一函数、统一文案；源码与 toast 禁层数提示（grep 验收）。仅 §6 落地映射出现「删除所有 depth（8）条款」1 处（移除说明，非规则），见 R6 口径。 |
| **G12 u/弧长统一** | **结构自洽**：u=1e-6、唯一权威 `route.polylineLength/PointAt`、`segU` 删除或薄包装、position 缓存 0.1、跨段=弧长比例且列 S7 排期 + 三条硬约束（落点≤0.5px、clamp、不抛错）。**但 R-2.7a 公式有一处量纲错误（R1）必须改**。 |
| **R-2.7f 垂直插入** | 可实现（现代码 a5d7e21 已实现大部分：`resolveEndpoint` 返回 segDir、`build` 两垂直侧择优）；择优/换侧规则清楚。**边界未定义（R5）**：u 恰在折点/端点/宿主 stub 段时 segDir 取谁、两侧都冲突时回退。 |
| **§2.11 C1–C4** | C1（三路径真实调 resolveAnchor）/ C2（唯一 markHtml）/ C3（三路径矩阵）/ C4（禁自证+复验列未覆盖项）方向正确且与缺口表一致。**C2 有落地映射缺口（R2）、C3/V20 缺 DOM 判据（R3）**。 |
| **R-2.7e 结算点** | 列全（宿主端点拖动结束/元素拖拽与缩放结束/属性变更/undo/remove；渲染只读不写盘），可实现。 |
| **附录 V20/V21/V22/V14** | V21/V22 判据可实现（DOM `d`+数据双判据、board JSON 快照比对/渲染期不写盘）；V14 改写正确（10 层允许、真环拒绝、文案无层数、grep=0）；**V20 的"目标 id 相同"当前无 DOM 判据（R3）**。 |
| **与现实现差距（§4/§6）** | §4 差距清单诚实且与代码一致（`.snap-mark` 仍 4 处、resolveAnchor 0 调用、pending/hand 路由预览双实现、degrade 无调用点、复制文案两处）——与我的 G2/G4/G5/G6/G7/G11 一致；**§6 落地映射缺「移除 render.previewRecord / preview 同源」一行（R2）**；§4-item3「S103 调试 throw」已过期（throw 已删，仅未入库）。 |

## 二、必须修订（R1–R3）

| # | 位置 | 问题 | 修订要求（精确到句） |
|---|---|---|---|
| **R1** | §2.7 R-2.7a | 公式 `segPoint = polylinePointAt(host.points, u*L)` **量纲错误**：`route.polylinePointAt(points,u)` 入参是归一化 u（内部乘总长）。照此实现会 `u*L` 再 clamp 到 1 → **所有段锚点落到宿主末端** | 改为 `segPoint = route.polylinePointAt(host.points, u)`；并补一句"该函数入参为归一化 u∈[0,1]，禁止再乘 L" |
| **R2** | §2.11 C2 + §6 route/render 行 + S3 渲染 | C2 要求"禁止 render 私有预览分支"，但 §6 未列移除 `render.previewRecord`；且未定义 S3 期间被拖连线"主渲染 vs preview 路由"如何避免双线/旧 d 残留 | §6 route/render 行补："删除 `render.js::connectorGeometry(usePreview)`/`previewRecord` 私有预览分支；S3 期间由 preview 统一绘制该线（或主渲染按 preview 端点重绘），禁止同时绘制旧 d" |
| **R3** | §2.11 C2/C3 + 附录 V20 | V20/C3 要断言"三状态目标 id 相同"，但 `.snap-mark/.snap-halo` 当前无 data 属性；只能读内部状态=自证（违反 C4） | 在 C2 增加：`preview.markHtml` 输出的 mark 必须带 `data-kind`、`data-target-id`（元素/容器=节点 id；段=宿主 connector id；端点=所属 connector id），供 V20 直接读 DOM |

## 三、建议修订（R4–R6，非阻断）

| # | 位置 | 建议 |
|---|---|---|
| R4 | 附录 A.3 | G 编号与 `supervision-gap-register.md` **不一致**（A.3 的 G4=路由预览双实现、G5=三路径一致性；登记表 G4=在途重复、G5=路由预览双实现；G9 级别 P1 vs 登记表 P0）→ 以登记表为准改 A.3，避免 S10 任务引用歧义 |
| R5 | §2.7 R-2.7f | 补边界：①u 恰在宿主折点/端点/宿主 stub 段时 `segDir` 取值（建议：取目标点所在段；恰在折点取相邻较长段；stub 段按宿主 attached 法线处理）；②择优侧与另一侧都冲突时回退（建议：取折点数少者；仍冲突允许穿障并记诊断，不回退自由端） |
| R6 | §4 item3 / G8 验收口径 | §4 "S103 调试 throw" → 改为"已去 throw、待入库"；G8 的 grep 验收口径限定**源码与 toast**（规范正文允许"删除 depth（8）条款"等移除说明；当前主文件三个目标短语计数=0 已符合）；附录 A.2 划线历史留 1 处「8 层」，保留但标"历史记录" |

## 四、批准条件与后续

- R1–R3 落文后，本评审人 5 分钟复核 diff，通过即给「**批准**」；Lead 随后改状态行「生效」并派 **S10**。
- **S10 任务描述必须包含**（否则 G1/G2/G4/G5 无法关闭）：① 抽唯一 `preview.mark(pick)` / `markHtml`，snap/snapPoint/connector 复用，grep 产生处=1；② mark 带 `data-kind/data-target-id`；③ 删除 `render.previewRecord` 私有预览分支，pending/hand 路由预览同源；④ 三路径真实调 `resolveAnchor`；⑤ S103 扩 V20 四类候选×三状态矩阵（DOM+数据双判据）。
- G8/G12 关闭结论在 R1 落文后生效（G12 现仅 R1 一处公式问题）。

## 五、附：本次独立复核侧记（非规范评审结论）

对本批交付做了一次独立全量运行（`run-scenarios --out %TEMP%\seg-ref-review-113`）：**111/113**，失败 **V19a**（`#node-toolbar button[data-action=connect]` 不可见→click 超时）与 **V19b**（"第 2 次避开 .5，与已有 top 锚点间距≥12px" 断言失败）；**S103 passed**，其余含 S101/S102/S87–S90 通过。与开发者自报「113/113」不一致，可能是元素工具栏 hover 时序 flake，但按 C4/M5 未复现不得宣称 113/113：建议 scenario-tester 两次独立重跑并记录（含失败步/截图），若是 flake 需修或登记；当前交付仍为工作区未提交（G1/G9 待验证）。

## 六、R1–R6 diff 复核与最终结论（2026-12-12 20:2x）

| 项 | 核实结果 |
|---|---|
| **R1** | ✅ §2.7 R-2.7a 已改为 `segPoint = polylinePointAt(host.points, u)`；显式注「入参归一化 u、内部乘 L、禁止再乘 L（否则 clamp 到 1）」。全文 `u*L` 仅出现在该禁止性说明中；`1e-4` 计数=0。 |
| **R2** | ✅ C2 明确「移除 `render.previewRecord` 私有预览分支」；R-2.7c 新增「S3 渲染规则」（被拖线只由统一 preview route-preview 代表，主渲染剔除或改用同一 geometry，禁止双线/旧 d）；§6 route/render 行同步列入。 |
| **R3** | ✅ C2 要求 mark 输出 `data-kind`+`data-target-id`（元素/容器带 `data-side`/`data-position`，段可带 `data-u`）；C3 与 V20 改为只读 DOM `data-target-id`，禁止读内部状态/调 pickSnap。 |
| **R4** | ✅ 附录 A.3 与 `supervision-gap-register.md` 对齐：G2 P0 / G4 P1 / G5 P2 / G8 P1 / G9 P0 / G11 P3 / G12 P3；语义对应正确。 |
| **R5** | ✅ R-2.7f 补边界：折点取沿路径后一段、u=0/1 取首末段、落点在宿主 stub 段时改取垂直主段方向、双冲突回退序①另一垂直侧→②宿主最长段垂直侧→③强制 stub≥8 不抛错、禁止沿宿主段方向。 |
| **R6** | ✅ §4 改「已去 throw、待入库」；A.3-G8 注明 grep 限源码/toast；A.2 划线条款标注「历史条款，已作废」；附录 D 变更历史补 v0.4 R1–R6。 |

- **结论：批准（G2 PASS，v0.4）。** 生效条件按状态行：Lead 把状态行改「生效」。R1–R6 全部落文，无新增矛盾；缺口表同步：G8 → verified；G12 规范侧关闭、**代码侧仍待**（`connector-tool.js::segU` 仍是独立弧长实现，需删除/薄包装后才能 verified）。
- **非阻断建议（不要求再修订）**：R-2.7f「落点在宿主 stub 段」句前半写"segDir 取该 stub 方向"、后半写"改取与 stub 垂直的主段方向"，读起来自相矛盾；建议直接写成"忽略 stub 段、按其所连主段方向确定 segDir"。
- **给 S10 的追加要求**：除既定 5 项外，把「删除 `segU` 或改为 `route.polylinePointAt` 薄包装、grep 证明仅一套弧长数学」列入，以关闭 G12 代码侧。
