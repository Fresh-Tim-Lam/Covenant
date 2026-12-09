# M5 新前端真实浏览器剧本 + 快照回放（F12 / web-m5）

> **日期**：2026-12-09　**执行者**：interaction-owner　**状态**：自动化部分完成；**用户 L6 人验由用户做（Agent 不替代）**。
> **页面**：`dist/covenant-web.html`（`covenant build examples arch --web --out dist/covenant-web.html`；27 图，1,085 KB，app bundle 内联；dist sha256 `7efe0756…`；commit `6000178`）。
> **浏览器**：本机 Edge 158.0.4370.61（headless，1280×720，真实鼠标事件）；逐步截图 105 张。
> **产物**：剧本 `scripts/interaction/feature12-web.json`、运行报告 `docs/audits/interaction/feature12-web/report.json`、快照 `docs/audits/snapshots/web-m5/`。

## 1. 结果（验收两项）

| 项 | 结果 |
|---|---|
| L5.5 剧本 F12（真实 Edge，逐步截图） | **105/105 通过**（`failed 0`，页面 consoleErrors 0） |
| 快照回放 | `--snapshot web-m5` 沉淀 105 步 → `--replay web-m5` = **identical**（退出码 **0**；本轮截图哈希变化 0，仍只记录不判失败） |

- 运行命令：
  ```bash
  node scripts/interaction/run.mjs scripts/interaction/feature12-web.json                 # L5.5
  node scripts/interaction/run.mjs scripts/interaction/feature12-web.json --snapshot web-m5  # 沉淀
  node scripts/interaction/run.mjs scripts/interaction/feature12-web.json --replay web-m5    # 回放（exit 0）
  ```
- 快照内容：`snapshot.json`（commit/dist sha/浏览器/105 步 105 通过）、`steps.json`、`results.json`（含每步断言值/截图哈希）、`screenshots/`（105 张）、`summary.md`；约 10.5 MB（105 张逐步截图）。

## 2. 剧本覆盖（对照任务 ①–⑨，每步均带断言）

| # | 覆盖点 | 关键断言（节选） |
|---|---|---|
| ① | 打开页面 / 27 图 / 侧栏 27 按钮 | `#app-status` 含 "27 张图"；`#views .views-doc`=27；`section.doc`=27 且仅 1 可见；首图高亮唯一；内嵌 27 docs |
| ② | 切换文档 / 高亮 | 切 `orders/dfd#v.main`：可见 section、按钮 `.on` + `aria-current=true` 同步 |
| ③ | 悬停弹窗 / 无外部请求 / 引导线 | 真实鼠标悬停 `e.gateway` → `.cvn-win[data-state=hover]` 锚定正确 + `#cvn-guides line` 有限坐标且颜色=窗口色；移开 120ms 后自动关闭；全程 `performance` 无 http(s) 资源、DOM 无 `script[src]/link[href]/img[src]`、CSP `default-src 'none'` |
| ④ | 点击开窗 / 钉住 / 多窗 / 区域窗 | clicked 窗 + 单引导线；📌 `data-pinned/aria-pressed/.on` 两态；点第二节点两窗并存（颜色/引导线各自独立）；Esc 只关未钉住窗、钉住保留；区域边界打开 frame 窗，标题"区域 · 可信区"、含"被穿越：2 条关系" |
| ⑤ | 图例（右下角 / 折叠） | `#cvn-legend` fixed、right/bottom≈14px；条目数=当前 doc.legend 且含形状/线型图标；折叠/展开类名与箭头两态 |
| ⑥ | 编辑模式（新建→表单→撤销→导出） | 编辑模式高亮；新建元素表单（id/name）保存后 `pending 1`；撤销 `pending 0`；重做 `pending 1`；导出 JSON `covenant=0.1 / doc=orders/dfd / ops[add /elements/-]` 含新元素 id；退出编辑 |
| ⑦ | 批注角标（可见/点击开窗/新增） | `covenant/self#v.main`：`#cvn-badges` 1 个角标（e.html×3 聚合）；点角标弹窗 3 张 `.cvn-ann-card`；新增批注保存后弹窗关闭且 pending=1 |
| ⑧ | 双区（设计意图/实现投影） | `example/impl-status-demo` 元素窗：`.cdv-intent`/`.cdv-impl` 两区存在、均有行数据（fallback 路径，见 3.5） |
| ⑨ | 切图后面板刷新无残留 | 切 `payments/components#v.main`：窗口 0、引导线 0、旧文档角标 0、区域热区 0、contact 标记 0、pending 0；图例按新文档刷新；隐藏文档无残留角标 |

另覆盖：多段边段热区/段窗（点边路径中点 → `关系段 · bidir-flow · 段 2/5`）、frame 窗 crossings 行、`#cvn-guides` 与 `.cvn-win` 关闭零残留、全流程结束仍无任何 http(s) 请求。

## 3. 发现的缺陷（只记录，未改 `packages/*` 源码）

### P0-1 画布空白点击不关闭悬浮窗（W4 回归）
- 证据（剧本诊断值）：点节点开窗后点画布空白，`afterCanvasBlankClick: 2`（期望 1）；连点两次仍不关。
- 影响：用户无法用"点空白"关掉未钉住的悬浮窗，只能点 × 或按 Esc。
- 推断根因：`packages/web/src/app/main.ts` 的 `installCanvas` 在 `pointerdown` 时对任何未排除目标（含 `#app-main` 空白）进入 panning；`pointerup` 调用 `manager.setPanning(false)` 无条件写入 260ms 抑制窗口；随后 document `click` 被 `WindowManager.onDocClick` 的 `suppressed()` 提前 return → 空白点击永远被自己的 pointerup 封印吞掉。

### P1-1 点"区域边界"只出 hover 窗，点击被封印吞掉
- 证据：`frame-hit` 真实点击后窗口 `state: "hover"`（期望 `clicked`）；随后 260ms 内其它点选也被吞。
- 影响：区域窗口无法通过点击保持/钉住（需先在 hover 窗里点 📌）；与节点/连线的点击语义不一致。
- 根因同上：`.frame-hit` 未加入 `installCanvas` 的排除列表。

### P1-2 侧栏分组丢失（27 按钮全部落入"其他"）
- 证据：诊断值 `{"groups":["其他"],"buttons":27}`；`docs/audits/snapshots/web-m5/results.json` 第 9 步同样记录。
- 影响：M1b-2 交付的"侧栏分组"在 `covenant build --web` 路径失效；旧版按"自身架构/系统契约/示例演示"分组。
- 推断根因：`packages/cli/src/build.ts` 用 `DocView` 调 `buildWebHtml`，未传 `group/source`；`projectShellData` 的 `input.group` 为 `undefined` → `renderShell` 回退 "其他"。

### P1-3 点连线一律进"段窗"，关系整边窗与"穿边界"行不可达
- 证据：点 `r.order-psp` 路径中点 → `{"kind":"segment","segment":"2","crossingRows":0}`。
- 影响：与旧版差异（旧版 2 点边=整边窗，多段边可 Alt+点出整边窗）；新前端 `.seg-hit` 覆盖整条边，关系窗（以及关系窗里的"穿边界：…"行）无入口——跨边界提示仅在 frame 窗可见。
- 建议：提供 Alt/双击等"整边窗"入口，或段窗追加整边信息区（属 M4d 交互补全）。

### P2-1 示例数据无 `projection` 声明 → 声明驱动双区未被浏览器覆盖
- 诊断：`docsWithProjection: 0 / 27`；本次双区验证走的是 fallback 双区（name/summary/tech + impl_status/evidence），声明分区路径未实测。建议补一个 `projection.intent/impl` 示例并加剧本断言。

### P2-2 示例数据无 `labels` → 标签迁移无浏览器覆盖
- 诊断：`docsWithLabels: 0 / 27`；M4 标签（attach/anchor/offset）在页面无实例可验。建议补 labels 示例（可复用旧 `arch/` 标签用例）。

### P2-3 快照体积偏大（≈10.5 MB / 105 张截图）
- 设计 v0 未做配额管理；若每个里程碑都沉淀全量截图，仓库增长较快。建议只对关键步骤 `screenshot`（断言步可跳过截图）或后续加裁剪。

## 4. 用户 L6 点检建议（新页面；Agent 不替代）

打开 `D:\AAA_Project\Covenant\dist\covenant-web.html`（双击 Edge），逐项 1 分钟：
1. 左侧 27 个图按钮切换，右侧图随点切换、当前项高亮；滚动侧栏流畅。
2. 悬停任意节点/连线：出现预览窗 + 同色引导线 + 锚点色点；移开约 0.1s 后消失；悬停到窗上不闪不掉。
3. 点节点开窗、点 📌 钉住、再点其它节点应两窗并存；点空白/按 Esc 的关闭行为（**点空白当前不关，见 P0-1，请确认是否可接受**）。
4. 右下角图例：折叠/展开；切图后图例条目随文档变化。
5. 右上角"编辑模式 → 新建"：填 id/name 保存后 pending 1，撤销/重做/导出 JSON 是否正确；退出编辑。
6. 左下"新增批注"：填标题保存后 pending 增加；`covenant/self` 图左上角红色角标(3)点开是否列出 3 条批注。
7. 双区：`impl-status-demo` 图点元素，窗口是否分"设计意图 / 实现投影"两段。
8. 切图多次后：旧图的窗口/角标/图例是否残留；页面是否仍无任何网络请求（离线可用）。

## 5. 边界与未做

- **未做 L6 用户人验**（本任务只做自动化 L5.5 + 快照）。
- **未改 `packages/*`**；未跑 `pnpm build:html`，根 `dist/covenant.html` 保持 12-08 23:51:51 未变；未 commit/push。`dist/covenant-web.html` 为本次任务要求生成的新前端产物（gitignore）。
- 缺陷 P0-1/P1-1/P1-2/P1-3 已随本报告上报 Lead，修复需回到 `packages/web`（M2/M4d）与 `packages/cli`（M1b-3）写域，不在本任务写域内。
