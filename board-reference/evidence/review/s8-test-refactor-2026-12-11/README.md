# S8 测试改造证据（2026-12-11）

> 任务：task-160｜只写 `scenarios/` 与 `evidence/review/`，未改源码，未 commit/push。

## 1. 自证判据清零

- 一次性改造脚本：`board-reference/evidence/review/transform-selfcert.mjs`，在每个含命中的剧本 `goto` 后插入 setup 助手 `window.__geo(id)` / `window.__atU(pts,u)`：
  - `__geo` 只读 `#layer-connectors g[data-node-id=...] path.connector-line` 的 `d`，自写 `[ML]` 折线解析，返回 `{d,points,s,e}`；
  - `__atU` 自写按折线长度取点，替代 `BR.route.polylinePointAt`。
- 替换：`BR.render.connectorGeometry(x,BR.data.board)` → `__geo(x)`；`BR.route.polylinePointAt(` → `__atU(`。
- **grep 证据**：改造后对 `scenarios/*.json` 执行 `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` → **0 处命中**（setup 与断言上下文均为 0）。
- 改造文件（28 份）：16、19、20、21、23、24、25、26、42、44、45、46、53、64、65、68、69、70、75、76、78、82、83、87、89、90、v15、v18。
- 重点：`87-seg-ref-binding.json` 第 13/15 行、`90-seg-follow-large-move.json` 第 14/17/19 行的 `connectorGeometry().e + polylinePointAt` 已全部替换为读 DOM `d` 的 `__geo(...).e` / `__atU(...)`。

## 2. S93 差异调查结论：**产品 bug（非 Runner 构造问题的主因）**

### 复现（真实 pointer，DOM-only 判据）
1. setup：两条自由连线 A(y=300)、B(y=500)。
2. 真实拖 A 端点手柄到 (400,500)，A 写入 `seg_ref={connector_id:'B',u:0.5}`，A 可见 d=`M100,300 L250,300 L250,500 L400,500`。
3. 记录 B 可见 d=`M100,500 L400,500 L700,500` 与端点 JSON。
4. 真实拖 B 端点手柄到 A 可见段中点 (250,400)（另测 (100,400)、(175,300)、(325,500) 均同）。
5. **实测**：拖拽中 `#cvn-temp .snap-mark` 计数 **0**、无 toast；松手后 B 可见 d 变为 `M100,500 L175,500 L175,400 L250,400`，端点变成自由 `position=(250,400)`。

证据：`probe-batch27.mjs`/`-result.json`（四个落点）与 `probe-batch28.mjs`/`-result.json`（高亮/toast）。

### 判定
- 期望"成环必须拒绝且 B 的 d 字节级不变"未实现：产品没有拒绝，也没有回滚，端点被自由移到目标点。记为**产品 bug**（成环/链内目标未进入候选或被误排除，导致自由落点写盘）。最小复现即上述 5 步。
- Runner 原 `dragPath` 用自定义点重复移动，未真正抓住 B 的端点手柄，因此 B 未移动、断言假绿；这是**次要的构造缺陷**。已将 `93-cycle-reject-visible.json` 第 14 步改为 `dragSampled`（真实 fromSelector 手柄），现在 S93 稳定转红，暴露产品 bug。

## 3. 全量复验（两次）

- `retake30-s8-a/report.json`、`retake30-s8-b/report.json`：均 **105/106 passed**，唯一失败为 S93（产品 bug），S91/S92/S94/S95/S96 全绿。
- 改造未引入回归：原 105 个场景两次全过。

## 4. 结论与遗留

- 自证判据：**已清零**（grep 0）。
- S93：**产品 bug + Runner 假绿已修正**，剧本保持红灯，不放行。
- P1 缺口（S4–S7：数据结算 / junction 同源 / 性能 memo / u 语义）仍未做，见 `independent-review.md`。
