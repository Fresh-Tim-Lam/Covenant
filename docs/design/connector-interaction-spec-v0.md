# 连线交互规范 v0.3（connector-interaction-spec-v0）

> **状态/依据**：**v0.3 已生效（2026-12-11，G2 最终复核批准；Lead 追认两文件：主文件 300 行 + 附录 80 行，附录非规范）**。engineering-expert 已核实 M1–M11 全过、R1–R7 落文；G3 实现据此开工。依据：用户 2026-12-11 原话与追加裁决（逐字见附录 D）；Q1–Q8 见 §5，**M1–M11 对照见附录 A、R1–R7 对照见附录 A.2**。
> **范围**：`board-reference/` 的连线创建、端点重定位、锚点判定、段绑定及其数据/复制/junction 语义；不含路由形状、样式、交点绘制算法（S23/S51/S66/S78 另行锁定）。**关系**：细化 interaction-usecases-v0.md §UC-3。
> **基线/用语/结构**：读码基线 connector-tool/anchor/route/render/canvas/ui/context/preview/data/app（2026-12-11）；必须/禁止=可测硬约束；建议=非验收项；待裁决=Qn。本文件=规范正文（自洽可实施）；附录 [connector-interaction-spec-v0.2-appendix.md](connector-interaction-spec-v0.2-appendix.md)：A G2 对照 / B 验收场景 V1–V19 / C 场景回归矩阵 / D 用户原话与裁决；附录非规范，冲突以本文件为准。

## 0. 术语与常量

| 符号 | 值 | 定义 |
|---|---|---|
| P | 世界坐标 | 指针位置 = `view.unproject(clientX−rect.left, clientY−rect.top)` |
| R / T / H | **10 / 2 / 3 屏幕 px** | 吸附半径 / 并列容差 / 切换滞后；世界阈值 = 除以 scale |
| M / scale / u | **12 世界px / 0.2–4 / 0–1** | 同边锚点最小间距（与 spread gap 同源）/ 画布缩放 / 段绑定归一化弧长（量化 1e-4） |
| 命中 | — | 内部命中 = P 在目标形状/bbox 内（**闭区间，边界算内**）；范围命中 = 非内部但 d ≤ R/scale |
| 换算律 | — | 所有阈值"屏幕 px ÷ scale"，**不随元素尺寸变化**；禁止世界常数硬编码 |

## 1. 状态机

### 1.1 状态枚举

| 状态 | 语义 | `state.mode` | 光标 | 进入方式 | 预览 |
|---|---|---|---|---|---|
| **S0 idle** | 未进入连线 | `select` | default | 默认 / 任何退出 | 无 |
| **S1 armed** | 待第一端点（连续画线态） | `connector` | crosshair | 左栏连线工具（E1）；连续完成一条后回到此处 | 候选高亮，无路由 |
| **S2 pending** | 第一端点已定 | `connector` | crosshair | S1 点中第一端点（entry=tool）；元素工具栏连线（entry=element） | 候选高亮 + 实时路由 |
| **S3 hand** | 重定位已有连线端点 | `select` | crosshair | S0 拖 `.conn-handle`（E12） | 候选高亮 + 实时路由 |

R-1.1a 第三态只能是 S3（端点重定位），不能从工具栏进入，只能从 S0 经端点手柄进入。R-1.1b **单一状态源**：`state()` 返回 `idle|armed|pending|hand` 是唯一判据；`mode==='connector'` ⟺ `state()∈{armed,pending}`；禁止 `state.connectorTool` 与内部 `pending` 各自为政。状态内记录 `entry∈{tool,element}`（E1→tool；E2→element），完成/失败/取消按 entry 分流，禁止用"是否选中元素"反推入口。

### 1.2 迁移表（状态 × 事件）

事件：E1 左栏连线工具；E2 元素工具栏连线；E3 切其它工具；E4 左键命中候选；E5 左键空白；E6 pointermove；E7 右键点击（按下到松开位移 ≤4 屏幕px）；E8 右键拖拽（>4）；E9 Esc；E10 pointercancel/失焦；E11 提交；E12 拖端点手柄；E13 S3 内 pointerup。

| 当前 | 事件 | 新状态 | 动作 | 副作用 |
|---|---|---|---|---|
| S0 | E1 | S1 | 激活工具，`entry=tool`，清空候选 | 工具行高亮；状态栏"连线：点击第一端点…"；保留选中但不参与起点 |
| S0 | E2 | S2 | `entry=element`；第一端点按 §2.12 分配 | 隐藏选中框/端口/手柄；显示路由预览 |
| S1 | E4 | S2 | 第一端点=命中候选（§2），`entry=tool` | 锁定第一端点；清空选中；**不写任何节点数据** |
| S1 | E5 / E6 | S1 | E5 忽略；E6 重算候选 | 至多 1 个高亮；无候选→清空 |
| S1 | E3 / E7 / E9 | S0 | `exit()` | 不弹右键菜单 |
| S1 / S2 | E8 | 同态 | 平移画布 | 不退出、不弹菜单 |
| S2 | E4 | tool→**S1**；element→**S0** | 提交（E11） | 写记录 + spread(pin) + save；element 选中新连线，tool 不选中；tool 状态栏"已创建连线，可继续点击第一端点" |
| S2 | E5 / E7 / E9 | S0 | 取消 | 丢弃 pending、清预览、零写入；E7/E9 不弹菜单 |
| S3 | E6 / E8 | S3 | 重算候选 + 该端点实时路由；E8 不平移、继续端点拖拽 | 禁止写盘 |
| S3 | E13 | S0 | 按 §2.7 四分支提交 | 写记录 + spread(pin) + save |
| S3 | E7 / E9 / E10 | S0 | 回滚到拖拽前快照并退出 | 不弹菜单 |

R-1.2a **提交失败可见**：目标已删除/记录非法/成环/**引用链深度超限** → 保持 S2/S3、不写盘、toast（S3 改绑前的检测失败同此）；所有退出走同一 `exit({rollback})`；S1/S2/S3 的失焦与 pointercancel 一律 exit（S3 先回滚）；S2 期间再点 E1 丢弃 pending 回 S1（状态栏复位）。

### 1.3 入口规则

| 入口 | 目标状态 | 第一端点来源 | 禁止 |
|---|---|---|---|
| 左栏"连线"工具（E1） | **S1 第一态** | 无，等待点击；连续画线 | 用当前选中元素自动进 S2（现行 ui.js `chooseTool` 违反） |
| 元素工具栏"连线"（E2） | **S2 第二态** | 该元素，按 §2.12 分配 | 写死"右中 0.5"；先落地 S1 再等点击 |
| 选中连线拖端点手柄（E12） | S3 | 所拖的那一端 | S1/S2 期间出现可拖手柄 |

R-1.3a S1 期间元素工具栏不存在（进入 S1 即关闭悬浮/钉住工具栏），E2 在 S1 不可达；S1 再点 E1 为幂等重置。S0 拖手柄进 S3 时快照原记录并禁右键菜单。

### 1.4 退出 / 完成规则

| 触发 | 语义 | 必须 | 禁止 |
|---|---|---|---|
| 右键点击（≤4 屏幕px）/ Esc | 退出连线交互 | S1/S2/S3 均退出到 S0；S3 先回滚；工具行回"选取" | 弹右键菜单、平移、改数据 |
| 右键拖拽（>4 屏幕px） | S1/S2 平移画布并保持状态；S3 **不平移**、继续端点拖拽、不退出 | — | 退出、弹菜单、改记录 |
| 切其它工具（E3） | 先 `exit()` 再切 | 清 pending 与预览 | 带 pending 切走（现状 bug） |
| 完成·entry=tool / element | tool→**回 S1 连续画线**（不选中新连线、保持 armed 指纹、可立即点下一根第一端点）；element→**回 S0 选中新连线**（一次性意图已达成，R-1.4c） | — | 退出工具/弹工具栏（tool）；回 armed（element） |
| S2 点空白（E5） | 取消 | 回 S0、连线数不变 | 保留 S1 |

R-1.4a 右键判定：`pointerdown(button=2)` 记起点，`pointerup` 位移 ≤4 屏幕px 判点击、>4 判拖拽；与 canvas.js rightPan 阈值同源；S0 右键行为完全不变（S35/S60/S59）。R-1.4c 元素工具栏入口完成后退出依据：一次性意图 + 第一端点为工具栏分配而非点选；连续画线只保留给左栏工具。

### 1.5 事件通道 × 状态（M1）

S1/S2/S3 期间以下**全局监听**必须按下表处理；表未列出的事件 = 按 S0 现状执行，且不得改变 `state()`/`pending`/记录。

| 通道（现监听位置） | S1 / S2 | S3 | 说明 |
|---|---|---|---|
| wheel 缩放（canvas.js stage） | **允许** | **允许** | 缩放后同帧按当前 P 重算候选与预览；不退出、不改记录 |
| 中键 / 空格+左键 / 左右键 chord / 右键拖拽（E8）平移 | S1/S2 **允许**；S3 右键拖拽**不平移**、继续端点拖拽 | S3 中键/空格/chord 禁止（端点拖拽占用指针） | S1/S2 平移后同帧重算一次；光标临时 grab、松开恢复 crosshair；任何情况下都不退出（§1.4） |
| Ctrl+Z / Ctrl+Shift+Z / Ctrl+Y / Ctrl+D | **禁止** | **禁止** | 吞掉 + toast「连线操作中不能撤销/复制」；防 undo 换 board 使 pending/绑定悬空；S0 复制按 §2.9 |
| Delete / Backspace；双击；右键菜单（含 Arrow/Enter/Esc 键盘导航） | **禁止** | **禁止** | 不删除、不开属性窗、不弹菜单；进入 S1/S2/S3 时若菜单已开 → 先 `close()` |
| 空格键光标 grab；框选 / 拖元素 / 缩放手柄 / 元素 hover 工具栏 | 空格允许按下但**光标保持 crosshair**；其余**禁止** | 除 S3 端点手柄外禁止 | 见 I1 |
| Esc；pointercancel / 失焦（E10） | exit（§1.4） | 回滚 + exit | — |

### 1.6 状态与预览

| 状态 | 候选高亮（至多 1 个） | 路由预览 | 写盘 |
|---|---|---|---|
| S1 | 第一端点候选 | 无 | 否 |
| S2 / S3 | 第二端点候选 / 该端点候选 | 锁定第一端点（S2）或另一端（S3）→（候选落点，无候选则 P） | 否 |

R-1.6a 高亮三档：内部命中元素 = 元素框虚线 + 锚点圆；端点/段落点 = 落点圆（建议加目标细高亮）；只高亮 1 个；S0 无预览；候选与预览必须同帧同值（预览终点 = 该帧候选落点）。

### 1.7 封装不变量

I1 **互斥**：S1/S2/S3 期间禁止框选、拖元素、缩放元素、元素悬停工具栏、右键菜单、双击编辑、Delete 删除、撤销/重做、复制；隐藏选中框/端口/手柄。任一入口被触发必须先 `exit()` 或直接拒绝；与 §1.5 冲突时以 §1.5 为准。
I2 **只读预览**：hover 只读；数据写入只允许发生在 E11/E13/`exit(rollback)`；**禁止渲染/预览修改任何节点或宿主折点**。
I3 **幂等退出**：`exit()` 可重复；退出后 `state()==='idle'`、`mode==='select'`、`#cvn-temp` 空、光标 default、`pending===null`、候选清空、右键菜单关闭。
I4 **状态可测**：S0=`idle+select+无 route-preview`；S1=`armed+connector+!isPending()+无 route-preview`；S2=`pending+connector+有 route-preview`；S3=`hand+select+有 route-preview`；entry 可断言（tool 提交后 `armed`；element 提交后 `idle`）。

## 2. 锚点判定完整规则

### 2.1 可锚定目标

| 类 | 目标 | 判定几何 | 落点 | 存盘记录 |
|---|---|---|---|---|
| **A/B 元素框与环** | composite_shape / text_shape / sticky_note | 形状边界（anchor.boundary），**不是 bbox**；环 = 到边界距离 ≤ R/scale | 最近边 0.04–0.96 位置（3 位小数） | `attached_object:{id,snap_to,position}` |
| **C 连线段** | 任意 connector 折线段（当前路由恒正交） | 到线段最短距离 ≤ R/scale | 段上最近点（0.1 精度） | `{seg_ref:{connector_id,u}, position}`（§2.7） |
| **D 连线端点** | **自由端点**（有 position 且无 attached_object/seg_ref） | 点距离 ≤ R/scale | 端点坐标原样 | `position`（坐标重合 → junction） |
| **E 容器** | section | 同 A/B（矩形） | 同 A | 同 A；类别最低 |

R-2.1a 已附着端点不单列候选（位置已由 A/B 同一规则生成）；D 只收自由端点（S54/S55/S56）。paint 不可锚；connector 不作元素候选。

### 2.2 判定范围

| 目标 | 距离 d | 入选 |
|---|---|---|
| A/B | 内部→0；否则到形状边界欧氏距离 | d=0 或 0<d≤R/scale |
| C / D | 垂足在段内取垂距否则取到段端点；点距 | d≤R/scale |
| E | 内部→0；否则边界距离 | d=0 或 d≤R/scale |

R-2.2a 阈值一律屏幕px换算：0.5x/1x/2x 同一屏幕距离行为一致（S79/S73）；半径与元素尺寸无关、不裁剪。R-2.2b 路由恒正交（S23/S78），本表按通用线段定义，放开斜段无需改规则。

### 2.3 分层判定（嵌套 / 重叠；M2 修正）

**按序执行，前一步给出结果即停。**
1. **候选集 D**：按 §2.2 收集全部合法候选（含 §2.10 排除）。
2. **内部命中层 Tier-A**：`I={普通元素候选 | P 在其形状内部}`（不含 section）。I 非空 → 只保留"不被其他 I 成员严格包含"的极大内层，**C/D/E 全部淘汰**（元素绘制在连线之上，内部看不到线）。
3. **范围命中层 Tier-B（M2）**：Tier-A 为空时保留 B/C/D/E；**包含优先剔除只作用于 A/B/E 之间**——若元素候选 x 的 bbox 被元素/容器候选 y 的 bbox 严格包含（x⊂y）且 y∈D，则剔除 y、只留最内层；**C 段与 D 端点不参与包含剔除**，只走距离+§2.4。包含判定：bbox 四边不内缩；两框全等不算包含；退化 bbox（宽或高为 0：D 点、C 段）不参与"严格包含"比较。
4. **选择 P**：`dmin=min d(M)`；`W={c∈M|d(c)≤dmin+T/scale}`；W 内按 §2.4；再按 §2.5 防抖、§2.6 算落点。

| 场景 | 判定 | 依据 |
|---|---|---|
| A⊃B⊃C 三层，P 在 C 内 | **C** | 第 2 步极大内层（S84） |
| P 在 B 内（即使距 A 边 2px）/ P 在 B 环内但不在 B 内（B⊂A） | **B / B** | 第 2 步距离不参与；第 3 步判定范围嵌套、内层优先 |
| P 在 A 内、B 环外 | **A** | 第 3 步：B 不在 D |
| A、B bbox 相交无包含或仅环交叠 | 距离近者；d 相等→§2.4 | 第 4 步（S80/S85） |
| section S 包元素 E：P 在 E 内 / E 环内 | **E / E** | 第 2 步 + 第 3 步剔 S |
| P 在 S 内、半径内无元素 | **S** | 第 4 步唯一候选（S43） |
| P 在 E 内、连线穿过 E | **E** | 第 2 步淘汰线段 |
| 反例（M2）：元素 E 距 1px，段 S 距 9px 且 S bbox 在 E bbox 内；或自由端点 D 距 9px 在 E bbox 内 | **E** | C/D 不参与包含剔除、退化 bbox 不参与严格包含；9−1>T → 只比距离 |
| 全无候选 | 无吸附 → 自由端点 | M 为空 |

R-2.3a 结论：**嵌套 = 内层绝对优先**（外层更近/更高 z/更大面积都不得抢占，Q7）；**重叠 = 距离优先，并列窗内按 §2.4 确定性裁决**。R-2.3b 副作用：内层判定范围完全覆盖外层可点区域时外层不可锚（内层优先的直接结果）。

### 2.4 并列裁决（仅当 |d1−d2| ≤ T/scale）

| 序 | 键 | 规则 |
|---|---|---|
| 1 | 类别 | D 端点(0) < C 段(1) < A/B 元素(2) < E 容器(3) |
| 2 / 3 | z_index / 面积·id·距离 | z 高者优先（所见即所点）；面积小者 → id 字典序 → 距离兜底 |

R-2.4a 类型序理由：端点比段精确；段是显式细对象，优先于背后元素框；容器最后。**距离差>T 时只看距离**（M2 同源）。R-2.4b 裁决确定性：同一 P + 同一 board ⇒ 同一结果。

### 2.5 防抖 / 切换滞后

| 条件（C=当前候选，P=本帧选择结果） | 动作 |
|---|---|
| C 为空 / P===C | C:=P / 保持 |
| C 不在本帧 M（超半径/被剔除/被排除）或 Tier(P)<Tier(C) | **立即** C:=P |
| `d(P)===d(C)`（差≤1e-6 世界px） | **立即** C:=P（并列裁决确定性，不抖动） |
| `0<d(C)−d(P)≤H/scale` | **保持 C**（防抖） |
| `d(C)−d(P)>H/scale` | C:=P |

R-2.5a 只允许 `pointermove` 与"数据/缩放/平移变化"触发重算；render.draw/定时器/hover 回调不得改 C；禁止 setTimeout 实现吸附。R-2.5b 缩放/平移后立即重算一次；状态切换（进 S1/S2/S3、提交、退出）清空 C 与 stableKey。

### 2.6 落点 / 量化

| 目标 | 落点规则 |
|---|---|
| A/B/E | `anchor.nearest(形状边界,P)` → side+position；clamp 0.04–0.96、3 位小数；点=`anchor.point`（非矩形落在图形边界，S19） |
| C 段 | 水平段 y=段y、x=clamp(P.x,段范围)；垂直段对称；落点 0.1 精度 |
| D 端点 / 无候选 | 端点坐标原样 / `Math.round(P.x),Math.round(P.y)`（S67/S73） |

R-2.6a **第一端点锁定**：S1 点击或 E2 进入后第一端点记录即固定；S2 期间第二端点移动只改路由，禁止每帧按 end 重算（现行 `move()` 每帧 `anchor.nearest` 违反）。唯一例外：自环替换 R-2.7d。

### 2.7 记录映射 + 段绑定 + S3 提交（M5）

| 来源 | 记录 | 额外副作用（仅提交时） |
|---|---|---|
| A/B/E | `{attached_object:{id,snap_to,position}}` | `spread(id,{pinned:[本次锚点]})` |
| C 段 | `{seg_ref:{connector_id,u}, position:{x,y}}` | 无（**禁止修改宿主 turning_point**）；落点按语义顶点渲染实心 T |
| D 自由端点 | `{position:{x,y}}`=端点坐标 | 无（坐标重合→junction count≥2） |
| 无候选 | `{position:{x,y}}`=量化坐标 | 无 |

R-2.7a **段绑定结构**：`seg_ref={connector_id,u}`，u=沿宿主 `connectorGeometry(host).points` 折线归一化弧长∈[0,1]（量化 1e-4）；`position` 是最后已知坐标缓存（导出降级/解析失败用）。解析纯函数 `segPoint(hostId,u)=polylinePointAt(host.points,u*L)`，宿主 points 与渲染同源（route.build）；渲染期只读、不写盘、不刷新缓存。

| 生命周期事件 | 行为 |
|---|---|
| 创建（提交） | 点击落点投影到宿主路径 → u=弧长/L → 写 seg_ref+position；不写宿主折点；落点为语义顶点（实心 T） |
| 宿主端点移动 / 整拖 / 改属性 / 宿主重路由 | 解析纯函数逐帧重算 → 子线端点自动跟随；u 不变；长度变化按 u 等比映射 |
| 宿主几何退化（points<2 或 L<0.5 世界px）/ 宿主被删除 | 降级：删 seg_ref、position 作自由端点 + toast；宿主删除为**级联降级**（§3 remove）：引用子线端点转 position + 删 seg_ref + toast；**不**删子线 |
| 子线端点被拖走 / 子线被删除 | 拖走：按下方 S3 决策表改绑/解除；删除子线：无副作用 |
| 成环 / 引用链深度超限 | 创建与改绑时 DFS 同时校验**成环**与**引用链深度 ≤8**（宿主自身计 1；新链深 = 1 + maxDepth(宿主)）；成环或超限 → 拒绝吸附（toast，降级自由端）；运行期解析 visited+深度上限 8 仅防御旧数据，超限按退化 |
| undo / redo / 导入导出 | 快照含 seg_ref+position 恢复即一致（无影子状态）；导入导出见 §3 数据层 |

R-2.7b **禁止宿主折点写入**：现行 endDrag hover 写宿主 turning_point、`turns.concat` 末尾追加整体作废；segment 锚定只写子线记录。R-2.7c **提交原子性**：hover/预览零写入，记录在 E11/E13 一次写入，取消/右键退出不留绑定或折点。R-2.7d **自环与 pin**：同元素同 side 且 |Δposition|<0.16 → 终点改对边 0.5（预览=提交）；提交锚点一律 pinned，spread 只调同边其它锚点。
R-2.7e **退化降级写点（R1）**：退化/级联降级是**数据写操作**，由数据变更后的**结算步骤**执行——`data.js::degradeBrokenSegRefs()`，在宿主端点移动/整拖/属性改动/undo/remove 后调用；**渲染与解析期只返回降级落点（不抛错）、不写盘**（受 I2 约束）；V6 的降级断言必须在结算步骤执行后检查。

**S3 提交四分支（M5）**：S3 开始时快照原记录；拖拽期间不解除绑定（预览=指针/候选）。**改绑前必须执行与创建相同的成环/深度检测（R3）**：失败 → 保持 S3 + toast + 不写盘（并入 R-1.2a）。提交按下表。

| 提交落点 | 记录变更 | 断言点 |
|---|---|---|
| 命中 C 段（含原宿主段） | 新 `seg_ref`（新宿主/u）；替换旧绑定 | `end.seg_ref.connector_id/u` 匹配新宿主；旧宿主 turning_point 不变 |
| 命中 A/B 元素 | 写 `attached_object`，删 seg_ref | `end.attached_object.id` 正确；`end.seg_ref===undefined` |
| 命中 D 自由端点 | `position`=端点坐标，删 seg_ref | `end.position`==端点；junction count≥2 |
| 无候选（自由坐标） | `position`=量化坐标，删 seg_ref | `end.position` 量化值；无 seg_ref |
| 拖回原解析点（候选=原点） | 保持原记录不变 | `end` 记录字节级不变 |

### 2.8 junction × seg_ref（M3）

| 项 | 规则 |
|---|---|
| 语义顶点集合 | 自由端点（position 且无 attached_object 且**无 seg_ref**）、显式 turning_point、**seg_ref 解析落点**；junction 计数按坐标重合 ≤1.5px（自动路由折点不计，S66 保持） |
| 拖汇聚点（canvas.junctionDrag） | 若该点集合**含 seg_ref 端点** → **禁止整组拖动** + toast「含段锚定端点的汇聚点不能整体拖动，请先拖开自由端点」；只含自由端点 → 现状（S55） |
| 端点拖拽联动（connector-tool.moveShared） | 只移动自由端点（无 attached_object 且无 seg_ref）；**禁止**移动 seg_ref 端点与 attached 端点（S56 count 下降保持） |
| 拖 seg_ref 子线端点 / 渲染 | 走 §2.7 S3 决策表，禁止单独拖其坐标绕过绑定；seg_ref 落点=实心、偶然穿越=空心（S51/S53/S66 不变） |

### 2.9 复制 / 粘贴（M4）

| 项 | 规则 |
|---|---|
| 复制入口与判定（选 A：拒绝） | `canvas.duplicateSelection`（Ctrl+D）与 `context.copy`（右键复制）共用判定：任一端为「自由端点 或 seg_ref 绑定端」→ **拒绝整批复制**，toast「含自由端点/段锚定端点的连线不能复制，请先把两端连接到元素」；**不做静默降级** |
| 粘贴；理由与影响 | 只接受两端皆 attached_object 的连线记录；剪贴板含 seg_ref/自由端（旧数据）→ 拒绝该条 + toast，其余对象照常粘贴。理由：绑定语义不可克隆（新宿主/新 u 语义不明），拒绝优于静默降级（避免"复制后线动不跟"隐性 bug）；S71 文案更新，S64/S69/S70/S76 保持（两端 attached），S54–S56 不经复制 |

### 2.10 排除规则

| 场景 | 排除集合 | 理由 |
|---|---|---|
| S1 armed / S2 pending | ∅（S2 不排除起点元素，允许自环，S17） | 起点可锚任意目标 |
| S3 hand（拖 X 端点） | X 自身（段与端点）+ X 两端 attached_object 所在元素 | 防自吸附/回吸（S86） |
| 任意 / 提交时 | paint 与 connector 不作元素候选；目标已删/非法/成环 → 拒绝提交+toast | 非元素；可见失败（AGENTS L6） |

### 2.11 三处一致（硬约束）

| 编号 | 约束 |
|---|---|
| C1 | **唯一判定入口** `resolveAnchor(P,ctx)→{kind,id,point,record,side,position,d}`；hover 高亮/点击提交/存盘记录全部取同一返回值（ctx 只含状态、排除集合、当前候选） |
| C2 | **禁止第二套命中**：禁止用 `elementFromPoint`/`closest("[data-node-id]")` 做连线目标判定（现行 `findTarget` DOM 0px 与 `pickSnap` 几何 10 屏幕px 并存，导致 S1 hover 有高亮、S2 点击落空/反向）；findTarget 连线用途删除 |
| C3 | 预览与提交同值：最后一帧预览落点===提交落点===存盘记录（含 seg_ref 解析落点）；hover 高亮 `(kind,id,snap_to,position/point/u)`===随后点击记录 |
| C4 | 测试钩子 `pickSnap(P,excludeId,excludeIds,stableKey[,opts])` 保持 4+1 签名，返回 `{kind,id,dist,x,y,snap?,u?}`（S77/S79/S80/S81/S84–S86 依赖）；类型优先级按 §2.4 修正（现实现相反，见 §4-G12） |

### 2.12 起点位置分配（E2，M7）

输入：E 四边锚点占用 `occ[side]=[{position…}]`；元素工具栏按钮中心 S；E 中心与边长 `len(side)`。

| 步 | 规则 |
|---|---|
| 1 取 S | 点击按钮瞬间把按钮中心屏幕坐标换算为世界坐标并**冻结**（工具栏隐藏/移动后不再变） |
| 2 方向分组 | `d=normalize(S−E.center)`。若 `\|S−E.center\|<1 世界px`：**四边同权**（cos 全部相等），直接进第 3 步且只用 occ→边序。否则 `cos=n(side)·d`，`cos≥0.25` 为正面组、其余背面组；**组优先于一切** |
| 3 组内选边（严格序） | **组 → occ 升序 → cos 降序 → 边序 `top>right>bottom>left`**；近中心时 cos 视为相等，退化为 occ→边序 |
| 4 同边选位 | `occ=0`→position=0.5；`occ≥1`→以 0.04、0.96 与已占 position 升序构成空隙，取**最宽空隙中点**；量化 3 位小数并 clamp 0.04–0.96 |
| 5 拥挤 / 钉住 | 最宽空隙×len(side)<M → 仍取该空隙中点（允许临时拥挤）、不依赖 spread 重排；提交后 pinned（R-2.7d），记录形态 `{attached_object:{id,snap_to,position}}` 与 A/B 同构 |
| 6 冲突优先 / 确定性 | E2 不参与 §2 吸附（末指针在段/端点候选附近也固定元素框；段/端点锚定只由 S1 与 S2/S3 产生）；同一 E+board+S ⇒ 同一结果（禁随机/时间/DOM 顺序）。R-2.12a：S1 点击元素时按 §2 判定（点哪锚哪），不套用本规则；本规则只服务"工具栏发起、无点击位置" |

## 3. 数据层与持久化（M6）

| 文件/函数 | 规则 |
|---|---|
| `data.js::normalize` / `save` / `boot` | **保留 seg_ref**（现状 Object.assign 已保留，不改语义）；校验 `connector_id` 存在且为 connector、`u∈[0,1]` 且宿主路径长度>0；失败 → 删 seg_ref、position 作自由端点；旧 turning_point 原样保留、不迁移；localStorage 保留 seg_ref（内部格式），boot→normalize 校验同上 |
| `data.js::exportJSON` / `BoardReference.exportJSON` | 导出**降级版**：seg_ref → 当前解析坐标写 `position`、删 seg_ref；toast「导出已把 N 条段锚定降级为自由端点」。seg_ref 为内部扩展字段，**不写入 board-v1 对外格式**（Q8 默认 A），降级即持久边界。**R5**：`app.js::getBoard()` 必须走**无损快照**（不经 exportJSON 降级，undo/redo 与快照链不丢 seg_ref）；API.md 需同步标注（不归本文件维护） |
| `data.js::remove` | attached 级联保持；新增 **seg_ref 级联降级**：宿主被删 → 引用子线端点转 `position` 自由端 + 删 seg_ref + toast；不级联删子线 |
| `app.js::undo/redo` | 快照 JSON 含 seg_ref；restore→load→normalize 必须保留绑定（仅校验失败降级）；undo 后断言 `end.seg_ref` 仍在 |
| 旧数据 | 历史 turning_point 不迁移、新写不再产生（删除插折点代码）；旧数据照旧渲染 |

## 4. 现状差距（M9；读码结论，必须修）

1. **G1 双套判定 + G3**：`findTarget`（DOM 0px）与 `pickSnap`（几何 10 屏幕px）并存；S2 点击其它连线段/端点被静默吞掉（`clickNode` 对 connector 无有效分支）——违反 C1/C2/§2。**G2 + G11**：`pickSnap` 把 section 当普通元素、inside=0、并列按 z 抢占元素；裁定只删 `nearestFreeSnap` 死代码、不扩 D 候选（与 R-2.1a 一致）。
2. **G4 + G5 + G10**：左栏工具用选中元素自动进 S2；连线态右键=平移+弹菜单不退出；`state()` 无 hand/entry、切工具后 pending 残留并吞 pointermove。
3. **G6～G9 + G12**：S2 每帧按 end 重算起点 side；endDrag hover 写宿主 turning_point + append 顺序错（改 seg_ref 后整体删除）；`spread` 无 pin 挪走锚点；`pickSnap` 现 pri=元素(0)<端点(1)<段(2) 与 §2.4 **相反** → 必改，S77/S80 跨类并列断言同步。
4. **G13 + G14 + G15**：`junctionMarks`/`junctionDrag`/`moveShared` 把"有 position 且无 attached"当 junction，seg_ref 的 position 缓存被误当自由端并写坏绑定（按 §2.8 加排除）；`duplicateSelection`/`context.copy` 对非 attached 端点一律拒绝且文案错（按 §2.9 改）；`remove` 不级联降级 seg_ref 子线、`exportJSON` 原样导出（应降级）、`normalize` 未校验（按 §3 改）。

## 5. 裁决记录

| # | 问题 | 裁决 |
|---|---|---|
| Q1/Q5–Q7 | 右键拖拽 / 空白取消 / 吸附半径 / 内层优先 | 按 v0 默认：连线态右键拖拽保持平移不退出（S35/S60）；点空白→S0；R 固定 10 屏幕px；内层绝对优先 |
| Q2 / Q3 / Q4 | 段锚定 / 起点位置 / 完成后状态 | 段引用绑定（§2.7）；§2.12 分配规则（组→occ→cos→边序→最宽空隙→pinned），禁止写死中点；tool→S1 连续画线、element→S0 选中新线（R-1.4c） |
| **Q8** | seg_ref 是否进 board-v1 格式 / 导出是否 lossy | **A（默认）：运行期扩展字段，导出降级 position+toast 计数；B：扩展格式保留 seg_ref（跨端一致但偏离 board-v1）** |

R-5a **M8 场景回归**：S82/S67/S73 改为断言 `seg_ref`+宿主 `turning_point` 不变；S51/52/53/66/68 保持（语义顶点新增 seg_ref 落点）；S54–56 junction、S64/69/70/71/76 复制按 §2.8/§2.9 复核；完整矩阵见附录 C。

## 6. 落地映射（实现者清单）

| 文件 | 必改点 |
|---|---|
| `connector-tool.js` | 四值 `state()`+`entry`；`resolveAnchor()`；第一端点锁定；§2.12 起点分配；提交按 entry 分流；seg_ref 写入/解除；§2.7 S3 四分支；§2.8 junction/moveShared 排除；`exit({rollback})` |
| `route.js` + `render.js` | 纯函数 `polylinePointAt(points,u)`；seg_ref 端点解析（visited+深度 8+退化降级）；junction 语义顶点集合加入 seg_ref 落点（实心 T）；禁止渲染期写宿主折点 |
| `canvas.js` + `context.js` | `onDown/onMove/onUp` 只认 `state()`；§1.5 事件通道（禁 undo/redo/复制/双击/右键菜单，允许 wheel/平移）；右键点击 vs 拖拽分流；切工具前 `exit()`；junctionDrag 排除 seg_ref；复制判定（§2.9） |
| `ui.js` + `anchor.js` + `preview.js` | 左栏只进 S1（删自动 start）、元素工具栏进 S2 调 §2.12、S1/S2/S3 禁 hover 工具栏；`spread(id,{pinned})`、间距 M=12 供 §2.12；端点/段落点统一 `snapPoint`、只画 1 个候选；`pickSnap` 签名保持、类型优先级按 §2.4 修正 |
| **`data.js`（M6）** | normalize 保留+校验；exportJSON 降级 lossy+toast；remove 级联降级 seg_ref 子线+toast；save/boot 保留内部格式 |
| **`app.js`（M6）** | undo/redo 经 normalize 保留 seg_ref 的验证点；快照含 position 缓存；`getBoard()` 无损快照（R5）；无影子状态 |

## 7. 非目标 / 回退 / 变更记录（M10）

| 类别 | 内容 |
|---|---|
| 非目标 | N1 端点-端点锚定不跟随（只有段绑定跟随）；N2 seg_ref 不落 board-v1 持久格式（Q8 默认 A，导出降级）；N3 历史 turning_point 不迁移、新写不再产生（旧数据照旧渲染）；N4 斜段绑定不做（当前路由恒正交）；N5 不做多选批量连线 |
| 回退方案 | 本批改动集中在 `board-reference/` 8 个文件；回退 = revert 本批提交 + 旧场景（S22/S17/S23/S25/S43 等）恢复旧版；数据层无迁移（旧 turning_point 原样保留、seg_ref 仅新写产生），无数据迁移回退；导出降级只影响导出文本、不写盘 |
| 变更记录 | v0（2026-12-11 初版，7 项待裁决）→ v0.1（Q1–Q7 裁决：seg_ref / §2.12 起点分配 / 连续画线）→ **v0.2（G2 M1–M11 修订：事件通道、包含剔除收窄、junction、复制、数据层、S3 四分支、§2.12 定序、冲突/差距补齐、模板补齐）** |
