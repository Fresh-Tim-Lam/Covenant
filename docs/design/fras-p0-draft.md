# FRAS 条目草稿（P0 新增 47 文件，2026-12-13）
# 用法：粘贴到 arch/index.yaml 的 entries: 下；source_sha256 由 Lead 合并后 pnpm index --write 填充。
# 范围以 pnpm index 的 missing 清单为准：board-engine 18 + command 13 + core/graph 15 + scripts/check-i3-write.mjs 1 = 47（任务旧述 33/34 已过时）。
entries:
# packages/board-engine/src — L1 通用画板引擎（18）
  - file: packages/board-engine/src/types.ts
    f: "L1 核心类型：BoardScene 名义类型、BoardNode、SceneStore、Theme、SceneEvent"
    r: []
    a: ["packages/board-engine/src/scene/store.ts", "packages/board-engine/src/geometry/geometry.ts", "packages/board-engine/src/connector/tool.ts", "packages/board-engine/src/index.ts", "packages/command/src/types.ts", "packages/command/src/adapter/graph-scene.ts"]
    s: ["BoardScene 是独立名义类型（brand），禁止 alias GraphDoc（R1/I1）", "无 DOM/持久化；parent_id 表达几何归属", "SceneStore 每次变更 rev+1 并派发 SceneEvent"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/events.ts
    f: "极简类型化事件总线（Emitter）与 EngineEvents 契约"
    r: []
    a: ["packages/board-engine/src/index.ts"]
    s: ["不依赖 DOM；on() 返回取消订阅函数", "事件名 scene:changed/interaction:state/connector:preview/connector:commit 是跨层契约"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/engine.ts
    f: "createEngine：组装 viewport/selection/render/connector/undo 并暴露 draw/destroy"
    r: ["packages/board-engine/src/types.ts", "packages/board-engine/src/render/render-core.ts", "packages/board-engine/src/interaction/selection.ts", "packages/board-engine/src/interaction/canvas.ts", "packages/board-engine/src/connector/tool.ts", "packages/board-engine/src/interaction/undo.ts"]
    a: ["@covenant/board-engine/engine（P1 web/L4 挂载）"]
    s: ["SVGSVGElement 注入，不用全局 document", "draw 同步重建；destroy 只销毁 renderer", "不持久化、不写盘"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/index.ts
    f: "L1 包 barrel：导出 scene/geometry/render/interaction/connector/complex/io/events 公共 API 与类型"
    r: ["packages/board-engine/src/scene/store.ts", "packages/board-engine/src/render/render-core.ts", "packages/board-engine/src/interaction/canvas.ts", "packages/board-engine/src/interaction/selection.ts", "packages/board-engine/src/interaction/undo.ts", "packages/board-engine/src/connector/tool.ts", "packages/board-engine/src/render/preview.ts", "packages/board-engine/src/geometry/route.ts", "packages/board-engine/src/geometry/geometry.ts", "packages/board-engine/src/complex/payload.ts", "packages/board-engine/src/complex/table.ts", "packages/board-engine/src/complex/sequence.ts", "packages/board-engine/src/complex/mindmap.ts", "packages/board-engine/src/io/io.ts", "packages/board-engine/src/events.ts", "packages/board-engine/src/types.ts"]
    a: ["@covenant/board-engine（P1 web/L4 包入口）", "packages/command（按需 type-only）"]
    s: ["barrel 无副作用，保持 pure subpath 可 tree-shake", "L1 不 import 任何 Covenant 语义/上层包（I1）", "引擎不写 YAML/JSON 文本，序列化只在 L2"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/scene/store.ts
    f: "BoardScene Store：get/add/update/remove、worldOf 父链坐标、children/descendants、事务、快照/恢复、subscribe"
    r: ["packages/board-engine/src/types.ts"]
    a: ["packages/board-engine/src/index.ts", "P1 packages/web（createScene 挂载）"]
    s: ["normalize 时打断 parent 环；remove 级联删除后代", "transaction 内变更合并为一次 SceneEvent", "不触 DOM、不持久化"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/geometry/geometry.ts
    f: "纯函数几何原语：矩形/点线/折线长度/pointAt/锚点/边界/命中"
    r: ["packages/board-engine/src/types.ts"]
    a: ["packages/board-engine/src/geometry/route.ts", "packages/board-engine/src/interaction/canvas.ts", "packages/board-engine/src/interaction/selection.ts", "packages/board-engine/src/connector/tool.ts", "packages/board-engine/src/render/render-core.ts", "packages/board-engine/src/index.ts"]
    s: ["EPS=1e-9；纯函数、无全局状态、无 DOM", "anchorPoint 按矩形周长归一化；pointAt 用弧长（u 不是段索引）", "距离/长度稳定可测，禁止随机/时间"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/geometry/route.ts
    f: "正交/直连路由：stub、自环、避障微调、pair/layout offset、junction、path d"
    r: ["packages/board-engine/src/types.ts", "packages/board-engine/src/geometry/geometry.ts"]
    a: ["packages/board-engine/src/connector/tool.ts", "packages/board-engine/src/render/render-core.ts", "packages/board-engine/src/index.ts"]
    s: ["points/junction 是派生值，不落盘；只持久化手工 waypoints", "只支持 orthogonal/straight；bezier 由迁移降级", "polylinePointAt 接归一化 u，禁止再乘长度（v0.4 唯一弧长公式）"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/interaction/canvas.ts
    f: "Viewport 控制：pan/zoomAt/toWorld/toScreen/fit/visibleWorld，scale 限制 0.05–8"
    r: ["packages/board-engine/src/types.ts", "packages/board-engine/src/geometry/geometry.ts"]
    a: ["packages/board-engine/src/engine.ts", "packages/board-engine/src/index.ts", "P1 packages/web（视口）"]
    s: ["缩放以屏幕锚点为中心；MIN_SCALE=0.05、MAX_SCALE=8", "视口是运行时状态，不落盘（canvas.viewport 仅初始值）", "无 DOM/无外部请求"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/interaction/selection.ts
    f: "选择/框选/移动/缩放的控制器；锁定节点及祖先级联保护、世界坐标 bounds"
    r: ["packages/board-engine/src/types.ts", "packages/board-engine/src/geometry/geometry.ts"]
    a: ["packages/board-engine/src/engine.ts", "packages/board-engine/src/index.ts", "P1 packages/web（选择）"]
    s: ["locked 节点或祖先锁定时 move/resize 拒绝（isLocked 向上遍历）", "marquee 支持 contain/intersect 两种判定", "move 在事务内一次事件；不持久化"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/interaction/undo.ts
    f: "快照式 undo/redo 栈（默认上限 100），labels/clear/record"
    r: ["packages/board-engine/src/types.ts"]
    a: ["packages/board-engine/src/engine.ts", "packages/board-engine/src/index.ts"]
    s: ["快照仅内存、不持久化", "JSON.stringify 比较决定是否入栈；undo 用 store.restore", "超限丢最旧；与 L3 命令 undo 是两层（L3 负责产品撤销）"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/render/render-core.ts
    f: "SVG 渲染核心：显式图层（sections/fragments/branches/connectors/nodes/overlay）与节点/连线绘制"
    r: ["packages/board-engine/src/types.ts", "packages/board-engine/src/geometry/route.ts", "packages/board-engine/src/geometry/geometry.ts"]
    a: ["packages/board-engine/src/engine.ts", "packages/board-engine/src/index.ts"]
    s: ["使用注入 root.ownerDocument，不 import Node/不使用全局 document", "每次 draw 重建图层内容；元素带 data-node-id/data-node-type/data-edge-id", "连线 attachedPoint 是简化锚点，精确锚点由 connector/route 负责"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/render/preview.ts
    f: "唯一预览入口：createPreview().mark(kind,targetId) 与 connectorPreview，统一 data-kind/data-target-id"
    r: []
    a: ["packages/board-engine/src/index.ts", "P1/P3 交互工具"]
    s: ["所有预览元素必须带 data-kind/data-target-id（connector spec v0.4 C1）", "Document 注入，不用全局 document", "预览层不参与场景/持久化"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/connector/tool.ts
    f: "连线工具状态机 idle/armed/pending/hand：吸附、预览、commit 生成 connector 节点、cancel"
    r: ["packages/board-engine/src/types.ts", "packages/board-engine/src/geometry/geometry.ts", "packages/board-engine/src/geometry/route.ts"]
    a: ["packages/board-engine/src/engine.ts", "packages/board-engine/src/index.ts", "P1 packages/web（连线）"]
    s: ["状态迁移单向；commit 只写 SceneStore，不写盘", "默认 id 用 Date.now 生成（测试需传显式 id）", "seg_ref 为 null 占位；v0.4 端点绑定在 P1 补齐"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/io/io.ts
    f: "L1 侧 graph v0.2 接口签名（BoardGraphV02/SceneAdapter/SceneIO）与版本断言"
    r: ["packages/board-engine/src/types.ts"]
    a: ["packages/board-engine/src/index.ts", "P1 command/adapter"]
    s: ["只定义接口，不做 YAML/JSON 序列化（唯一序列化在 L2）", "实际 GraphDoc↔BoardScene adapter 在 L3，L1 不 import L2", "GRAPH_VERSION 固定 0.2"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/complex/table.ts
    f: "Table 容器骨架：TableSpec/ContainerStub、tableStub、emptyTable"
    r: []
    a: ["packages/board-engine/src/index.ts", "P3 complex/table 实现"]
    s: ["P1 只表达形状与类型，行为（T1–T8/布局/编辑）在 P3", "cells 的 row_index/col_index 与 spec 一致为 1-based", "无 DOM/无外部依赖"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/complex/sequence.ts
    f: "Sequence 容器骨架：8 种 lifeline、10 种 fragment operator、sequenceStub"
    r: []
    a: ["packages/board-engine/src/index.ts", "P3 complex/sequence 实现"]
    s: ["activation 无专属字段（node preset plain + attach container）", "枚举是格式契约，P3 行为不得擅改", "P1 不做布局/编辑"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/complex/mindmap.ts
    f: "Mindmap 容器骨架：7 布局、3 节点类型、mindmapStub（depth 由 z_index 派生）"
    r: []
    a: ["packages/board-engine/src/index.ts", "P3 complex/mindmap 实现"]
    s: ["children 派生不落盘；树边由 edges.kind=tree 表达", "7 布局枚举与 spec 一致，profile 可声明子集", "P1 只做形状，布局算法 P3"]
    source_sha256: <sha256>
  - file: packages/board-engine/src/complex/payload.ts
    f: "Image/SVG payload 骨架：URL 白名单、2MB/200KB 上限、normalizeImage/normalizeSvg/payloadStub"
    r: []
    a: ["packages/board-engine/src/index.ts", "P3 complex/payload 实现"]
    s: ["仅接受 https?:/data:image 前缀（B 网络 URL 需 profile 允许）", "MAX_IMAGE_BYTES=2MB、MAX_SVG_CODE=200KB", "P1 未实现 sanitizeSvg 安全边界，P3 前不得当作 XSS 防护"]
    source_sha256: <sha256>
# packages/command/src — L3 命令与写回（13）
  - file: packages/command/src/types.ts
    f: "L3 共享类型/错误码：Command、WriteRequest/WriteReceipt、AutoSaveState、E_* 码"
    r: ["packages/core/src/types.ts", "packages/core/src/graph/index.ts", "packages/board-engine/src/types.ts"]
    a: ["packages/command/src/bus.ts", "packages/command/src/commands.ts", "packages/command/src/index.ts", "packages/command/src/adapter/graph-scene.ts", "packages/command/src/writeback/writer.ts"]
    s: ["L3 可 import L2 与 L1 类型；本文件不碰 fs/上层", "E_* 是 UI toast/CLI 退出码/审计的共同契约", "WriteReceipt 失败必须可见，禁止静默"]
    source_sha256: <sha256>
  - file: packages/command/src/index.ts
    f: "L3 包 barrel：导出 types/bus/commands/adapter/writer/recover/fs"
    r: ["packages/command/src/bus.ts", "packages/command/src/commands.ts", "packages/command/src/types.ts", "packages/command/src/adapter/graph-scene.ts", "packages/command/src/writeback/writer.ts", "packages/command/src/writeback/recover.ts", "packages/command/src/writeback/fs.ts"]
    a: ["@covenant/command（P1 web/CLI/MCP 包入口）"]
    s: ["barrel 无副作用", "nodeFs 是 Node-only 导出，浏览器侧不得直接 import", "不直接写盘，写盘只在 writeback/*"]
    source_sha256: <sha256>
  - file: packages/command/src/bus.ts
    f: "CommandBus：dispatch/batch/undo/redo、docId/baseRev 校验、toDoc 重建文档、reset"
    r: ["packages/core/src/types.ts", "packages/core/src/graph/index.ts", "packages/board-engine/src/types.ts", "packages/command/src/adapter/graph-scene.ts", "packages/command/src/types.ts"]
    a: ["packages/command/src/index.ts", "P1 packages/web/CLI"]
    s: ["undo 用 command.invert() 走同一 apply 路径，不依赖外部历史格式", "rev 每次 dispatch/batch +1；stale docId/baseRev 返回 E_REV", "undo 历史只在内存、不持久化；toDoc 是写回唯一出口"]
    source_sha256: <sha256>
  - file: packages/command/src/commands.ts
    f: "命令工厂：add/update/remove/move/resize/connect/disconnect/label，含 invert 快照"
    r: ["packages/board-engine/src/types.ts", "packages/command/src/types.ts"]
    a: ["packages/command/src/index.ts", "P1 packages/web 命令层"]
    s: ["命令一次性：apply 捕获撤销快照，invert 依赖该捕获", "cloneScene 用 structuredClone；apply 不得修改入参", "remove 级联后代与引用它的 connector；update 的 undefined 表示删字段"]
    source_sha256: <sha256>
  - file: packages/command/src/adapter/graph-scene.ts
    f: "GraphDoc↔BoardScene 唯一适配器：载荷放 BoardNode.graph，几何/文本/父容器映射，未知字段往返保留"
    r: ["packages/core/src/graph/index.ts", "packages/board-engine/src/types.ts"]
    a: ["packages/command/src/bus.ts", "packages/command/src/writeback/writer.ts", "packages/command/src/index.ts"]
    s: ["L3 内唯一同时接触 L1/L2 的模块；L1 仅 type-only，运行时不 import", "toDoc(fromDoc(doc),doc) 必须保持数组顺序与未知字段（contract 测试）", "不做校验/序列化；容器 at 缺失时不得因 bbox 派生而写回"]
    source_sha256: <sha256>
  - file: packages/command/src/writeback/fs.ts
    f: "FsPort 默认 Node 实现 + sidecar 路径约定（lock/backups/audit/tmp/conflict）+ sha256"
    r: ["node:crypto", "node:fs", "node:path"]
    a: ["packages/command/src/writeback/lock.ts", "packages/command/src/writeback/rev-cas.ts", "packages/command/src/writeback/backup.ts", "packages/command/src/writeback/audit.ts", "packages/command/src/writeback/conflict.ts", "packages/command/src/writeback/recover.ts", "packages/command/src/writeback/writer.ts", "packages/command/src/index.ts"]
    s: ["所有 IO 经 FsPort 以便 C3 故障注入（不得绕过）", "tmp 用 wx 打开 + fsync；目录 fsync 平台不支持时静默跳过", "文档写入路径必须符合 §4 sidecar 约定；本文件是唯一 .cvn.yaml 写点"]
    source_sha256: <sha256>
  - file: packages/command/src/writeback/lock.ts
    f: "同目录 .covenant.lock 独占创建与陈旧锁（mtime 10s）回收"
    r: ["packages/command/src/writeback/fs.ts"]
    a: ["packages/command/src/writeback/writer.ts", "packages/command/src/writeback/recover.ts"]
    s: ["拿不到锁 = 只读模式（E_LOCKED），不得重试写盘", "陈旧锁可回收；活锁记录 lock-active", "P0 心跳未启用（P1 前需补）"]
    source_sha256: <sha256>
  - file: packages/command/src/writeback/rev-cas.ts
    f: "rev CAS + 外部修改检测（baseRev/baseSha vs 磁盘 rev/sha），revOf 读 meta.rev"
    r: ["packages/command/src/writeback/fs.ts"]
    a: ["packages/command/src/writeback/writer.ts"]
    s: ["rev 或 sha 不匹配 → 冲突（不自动 merge）", "baseSha 为空时跳过 sha 校验", "meta.rev 只接受非负整数，缺省 0"]
    source_sha256: <sha256>
  - file: packages/command/src/writeback/backup.ts
    f: "写回前备份 .covenant/backups/<doc>/<rev>-<ts>.cvn.yaml，保留 20 并列出备份"
    r: ["node:path", "packages/command/src/writeback/fs.ts"]
    a: ["packages/command/src/writeback/writer.ts", "packages/command/src/writeback/recover.ts"]
    s: ["backup 必须先于 rename（R2 事务顺序）", "备份失败 → E_BACKUP 并中止，原文件不变", "文件名 <rev>-<ts> 字典序≈时间序；只保留最新 20"]
    source_sha256: <sha256>
  - file: packages/command/src/writeback/audit.ts
    f: "append-only .covenant/audit.jsonl：记录/重试队列/lastAuditRev"
    r: ["packages/command/src/types.ts", "packages/command/src/writeback/fs.ts"]
    a: ["packages/command/src/writeback/writer.ts", "packages/command/src/writeback/conflict.ts", "packages/command/src/writeback/recover.ts"]
    s: ["审计 append + fsync；失败不回滚已提交文件，进重试队列且状态可见", "坏行跳过，不因单行损坏阻塞恢复", "无审计文件返回 null（外部文档不误报缺口）"]
    source_sha256: <sha256>
  - file: packages/command/src/writeback/conflict.ts
    f: "冲突稿 <base>.conflict.<ts>.cvn.yaml + 可见 finding + 审计记录（不覆盖、不 merge）"
    r: ["packages/core/src/types.ts", "packages/command/src/types.ts", "packages/command/src/writeback/fs.ts", "packages/command/src/writeback/audit.ts"]
    a: ["packages/command/src/writeback/writer.ts"]
    s: ["冲突不覆盖原文件、不自动 merge（Q10）", "冲突稿写失败也必须产生可见 finding", "审计 result=conflict；rev 用 baseRev"]
    source_sha256: <sha256>
  - file: packages/command/src/writeback/recover.ts
    f: "启动崩溃恢复：陈旧锁/tmp 残留/主文件非法用备份恢复/审计缺口/rev 单调异常"
    r: ["node:path", "packages/core/src/graph/index.ts", "packages/command/src/writeback/fs.ts", "packages/command/src/writeback/lock.ts", "packages/command/src/writeback/audit.ts"]
    a: ["packages/command/src/writeback/writer.ts", "packages/command/src/index.ts"]
    s: ["检测到活锁时跳过后面的破坏性清理", "tmp 清理只在无活锁时执行；主文件损坏用最新有效备份恢复", "审计缺口补 recovery 记录；rev 异常只报告不回滚"]
    source_sha256: <sha256>
  - file: packages/command/src/writeback/writer.ts
    f: "AutoSaver：400ms 去抖 → 锁 → rev/sha CAS → backup → tmp+fsync → rename → audit，含重试/冲突/恢复"
    r: ["node:path", "packages/core/src/graph/index.ts", "packages/core/src/types.ts", "packages/command/src/types.ts", "packages/command/src/writeback/fs.ts", "packages/command/src/writeback/lock.ts", "packages/command/src/writeback/rev-cas.ts", "packages/command/src/writeback/backup.ts", "packages/command/src/writeback/audit.ts", "packages/command/src/writeback/conflict.ts", "packages/command/src/writeback/recover.ts"]
    a: ["packages/command/src/index.ts", "P1 packages/web sidecar/CLI/MCP"]
    s: ["固定顺序 backup→tmp/fsync→rename（提交点）→audit；audit 失败不回滚但进 retry-queued 且可见", "冲突写冲突稿不覆盖；锁失败直接只读，不重试写盘", "所有 IO 经 FsPort；失败状态必须出现在 WriteReceipt"]
    source_sha256: <sha256>
# packages/core/src/graph — L2 纯数据层（15）
  - file: packages/core/src/graph/index.ts
    f: "graph v0.2 L2 barrel：model/parse/serialize/validate-fast/migrate 统一导出"
    r: ["packages/core/src/graph/model-common.ts", "packages/core/src/graph/model-containers.ts", "packages/core/src/graph/model.ts", "packages/core/src/graph/parse.ts", "packages/core/src/graph/serialize.ts", "packages/core/src/graph/validate-fast.ts", "packages/core/src/graph/migrate/index.ts"]
    a: ["packages/command/src/adapter/graph-scene.ts", "packages/command/src/bus.ts", "packages/command/src/writeback/writer.ts", "packages/command/src/writeback/recover.ts", "CLI/MCP/web（P2）"]
    s: ["纯 re-export，无副作用/无 IO（I2）", "L2 不 import engine/render/layout/profile（I2）", "package.json 的 @covenant/core/graph subpath 由 Lead/P2 接线"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/model-common.ts
    f: "graph 公共原语类型：At/Style/Semantic/Viewport/Selector/Annotation/Thread"
    r: ["@covenant/core"]
    a: ["packages/core/src/graph/model.ts", "packages/core/src/graph/model-containers.ts", "packages/core/src/graph/index.ts"]
    s: ["纯类型、无 DOM/无 IO", "semantic 保留设计精神（name/summary/impl_status/evidence/links/constraints）", "AnnotationTarget 含 node/edge/container/label/view/document/region 与 u/segment"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/model-containers.ts
    f: "容器/复杂节点类型：ContainerPreset/TableDef/SequenceDef/TreeDef/ContainerDef"
    r: ["@covenant/core", "packages/core/src/graph/model-common.ts"]
    a: ["packages/core/src/graph/model.ts", "packages/core/src/graph/index.ts"]
    s: ["R9：kind（语义）≠ preset（结构）；容器 preset 六类", "table cells 1-based；activation 无专属字段（node attach）", "tree children 派生不落盘；members 关系由容器承载"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/model.ts
    f: "GraphDoc/NodeDef/EdgeDef/LabelDef/CanvasDef/ViewDef/Endpoint 文档主体模型"
    r: ["@covenant/core", "packages/core/src/graph/model-common.ts", "packages/core/src/graph/model-containers.ts"]
    a: ["packages/core/src/graph/parse.ts", "packages/core/src/graph/serialize.ts", "packages/core/src/graph/validate-fields.ts", "packages/core/src/graph/validate-fast.ts", "packages/core/src/graph/migrate/v01.ts", "packages/core/src/graph/index.ts", "packages/command/src/adapter/graph-scene.ts"]
    s: ["covenant 固定 \"0.2\"；world 坐标在 node.at/container.at", "kind 是语义词表，结构能力由 preset；未知字段拒绝（x-* 例外）", "派生值（points/junction/crossing/children/行列数）不写入"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/parse.ts
    f: "graph YAML→GraphDoc：CORE_SCHEMA/禁锚点 + v0.2 禁注释 graph/comment-not-allowed + 版本检查"
    r: ["@covenant/core", "packages/core/src/parse.ts", "packages/core/src/graph/model.ts"]
    a: ["packages/core/src/graph/index.ts", "packages/command/src/writeback/writer.ts", "packages/command/src/writeback/recover.ts", "packages/core/src/graph/migrate/v01.ts"]
    s: ["复用内核 parseDocument（CORE_SCHEMA，禁锚点/别名）", "注释扫描是文本启发式（引号内 # 有已知误判）", "有注释错误时仍返回 doc 供诊断；结构校验在 validate-fast"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/serialize.ts
    f: "GraphDoc→确定性 YAML：sortKeys/noRefs/去 undefined/无注释，parse→serialize→parse 幂等"
    r: ["js-yaml", "packages/core/src/graph/model.ts"]
    a: ["packages/core/src/graph/index.ts", "packages/command/src/writeback/writer.ts"]
    s: ["js-yaml 不保留注释（C1 裁决；不引入 yaml@2）", "键排序、数组保持作者序、无时间戳/随机；结尾单换行", "lineWidth 默认 -1 便于 diff"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/validate-common.ts
    f: "fast 校验共享常量/工具/Ctx：ID_RE、U_TOL=1e-6、preset/字段集合、quantized"
    r: ["@covenant/core", "packages/core/src/graph/model.ts"]
    a: ["packages/core/src/graph/validate-fields.ts", "packages/core/src/graph/validate-structure.ts", "packages/core/src/graph/validate-fast.ts"]
    s: ["u 量化容差 U_TOL=1e-6（spec §2.2）", "ID 前缀 n/ed/c/l/i/em/v/k/a 固定；字段白名单允许 x-*", "纯数据、无 IO"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/validate-fields.ts
    f: "L1 字段校验：根/meta/nodes/edges 的类型、必填、枚举、pattern、未知字段"
    r: ["packages/core/src/graph/model.ts", "packages/core/src/graph/validate-common.ts"]
    a: ["packages/core/src/graph/validate-fast.ts"]
    s: ["根/graph 未知字段拒绝（x-* 例外）", "node id 必须 n.*、edge id 必须 ed.*；semantic.name/summary 必填", "segmentTexts 的 u 需 0≤u<1、升序唯一、1e-6 量化"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/validate-structure.ts
    f: "L1 结构校验：containers（preset/table/sequence/tree）、labels、canvas、views、annotations"
    r: ["packages/core/src/graph/model.ts", "packages/core/src/graph/validate-common.ts"]
    a: ["packages/core/src/graph/validate-fast.ts"]
    s: ["preset=table/fragment 必须带 table；lifeline 必须带 sequence；tree 必须带 tree", "table cells 1-based 越界/重复/跨格非法；行列和≠at.w/h 只 warning", "geometryOverrides 新文档 warning（迁移 allow 选项可关）"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/validate-fast.ts
    f: "fast 校验入口：L1+L2（id 唯一/端点引用/u 容差/容器归属与环/seg_ref 环/annotation 引用）"
    r: ["@covenant/core", "packages/core/src/graph/model.ts", "packages/core/src/graph/validate-fields.ts", "packages/core/src/graph/validate-structure.ts", "packages/core/src/graph/validate-common.ts"]
    a: ["packages/core/src/graph/index.ts", "packages/command/src/writeback/writer.ts", "packages/command/src/writeback/recover.ts", "CLI（P2）"]
    s: ["只做 L1/L2；profile 词表/关系矩阵/requiredProps 等 L3 不在此", "自由端点 warning；u 必须 1e-6 量化；contact 端点仅 node/container", "seg_ref 用 DFS 检环；容器嵌套深度 ≤5；不做 IO"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/migrate/index.ts
    f: "迁移 barrel：导出 migrateV01 与报告类型"
    r: ["packages/core/src/graph/migrate/v01.ts", "packages/core/src/graph/migrate/report.ts"]
    a: ["packages/core/src/graph/index.ts", "CLI graph migrate（P2）"]
    s: ["仅 type/函数 re-export，无副作用", "migrateV01 只接受 covenant 0.1"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/migrate/report.ts
    f: "MigrationReport 结构：applied/skipped/comments/conflicts/warnings/remaps/lossless"
    r: []
    a: ["packages/core/src/graph/migrate/v01.ts", "packages/core/src/graph/migrate/views.ts", "packages/core/src/graph/migrate/index.ts"]
    s: ["旧 id 只进 report.remaps，不写回文档/不保留别名", "comments[] 含 file/line/text（注释归档，C1）", "lossless=无 skipped/comments/conflicts"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/migrate/geometry.ts
    f: "迁移几何辅助：pins 优先/确定性网格回退、容器 bbox、id/pattern remap、selector 映射"
    r: ["@covenant/core", "packages/core/src/graph/model.ts"]
    a: ["packages/core/src/graph/migrate/v01.ts", "packages/core/src/graph/migrate/views.ts"]
    s: ["L2 不能 import layout 包；无 pins 用网格并在 warning 标注", "remap e./r./f. → n./ed./c.；l./v./a./k. 保留", "tag: 选择器归入 tags；纯函数无 IO"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/migrate/views.ts
    f: "视图/批注/约束映射：selector/present/canvas、逐视图几何差异写 geometryOverrides+conflicts"
    r: ["@covenant/core", "packages/core/src/graph/model.ts", "packages/core/src/graph/migrate/geometry.ts", "packages/core/src/graph/migrate/report.ts"]
    a: ["packages/core/src/graph/migrate/v01.ts"]
    s: ["首视图坐标写 at；后续视图差异 >0.5 写 geometryOverrides 且逐条 conflicts（多视图 fixture）", "旧 segment 保留兼容并记 conflict，推荐改 u", "layout engine/direction/spacing 不落盘，进 skipped"]
    source_sha256: <sha256>
  - file: packages/core/src/graph/migrate/v01.ts
    f: "v0.1→v0.2 主迁移：四原子映射/ID remap/视图/批注/约束/注释归档/报告"
    r: ["@covenant/core", "packages/core/src/parse.ts", "packages/core/src/graph/model.ts", "packages/core/src/graph/parse.ts", "packages/core/src/graph/migrate/geometry.ts", "packages/core/src/graph/migrate/report.ts", "packages/core/src/graph/migrate/views.ts"]
    a: ["packages/core/src/graph/migrate/index.ts", "packages/core/src/graph/index.ts", "CLI graph migrate（P2）"]
    s: ["只接受 covenant 0.1；旧 id 只进 remaps", "注释扫描归档 report.comments[]；bezier→straight+warning", "纯函数无 IO、不 import layout；lossless 反映 skipped/comments/conflicts"]
    source_sha256: <sha256>
# scripts — I3 门禁（1）
  - file: scripts/check-i3-write.mjs
    f: "I3 写盘扫描器：AST 扫描 packages/scripts 的写文件调用，对照 i3-write-baseline.json 的 sites/whitelist"
    r: ["node:fs", "node:path", "node:url", "typescript", "scripts/i3-write-baseline.json"]
    a: ["CI/package.json 门禁（Lead 接线）", "scripts/README.md"]
    s: ["扫描是 AST+关键字启发式，不是数据流分析；文档语义线索优先于白名单", "sites 只减不增；未登记写点退出 1；--strict 下陈旧条目也失败", "必须保持 0 退出才能进 pnpm verify"]
    source_sha256: <sha256>
