# 独立评审报告：P0-3 image/svg 内容负载复验（167 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：上批 157/157（P0-2 group）→ 新增 P0-3 image/svg S157–S166 → **本轮 167/167，payload DOM/SVG 独立复验通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake47-2026-12-13/report.json`、`retake47-2026-12-13-b/report.json`。
- 两次均 **167/167 passed / 2600 步**，`pageErrors=0`，无 failure 截图；S157–S166、S111/S112 旧 image/svg 兼容与全部历史回归通过。
- 自证检查：grep `connectorGeometry|pickSnap|resolveAnchor|segPoint|findTarget|polylinePointAt` 于 `scenarios/*.json` → **0 命中**。

## 二、payload DOM/SVG 验证（探针 `probe-batch45.mjs` / `-result.json`）

| 项 | 实测 | 结论 |
|---|---|---|
| S157 URL 渲染 | 属性窗填 data:image PNG→确定：`<image class=node-payload data-payload-kind=image data-payload-state=ok>` 可见，href 与数据一致，`preserveAspectRatio=xMidYMid meet`，clipPath 存在，natural 1×1 写盘 | 通过 |
| S158 失败占位/恢复 | 坏 data URL + alt「坏图说明」→ `.payload-placeholder[data-payload-state=error]`、state 文案含"失败"、alt 正确；改回有效 URL→恢复 ok/href 一致 | 通过 |
| S159 fit 四模式 | contain=`xMidYMid meet`、cover=`xMidYMid slice`、fill/none 各有独立 `data-payload-fit`，四模式 fit 值互不相同 | 通过 |
| S162 SVG 清洗 | 输入含 `onload`/`<script>`/`@import`/外链 `http://x` 的 SVG→保存后数据仅剩 `<svg …><rect fill=blue/></svg>`，四类危险内容全清除，渲染为 `data-payload-kind=svg` ok 且 href 解码含 `<svg` | 通过 |
| S163 导出保留 | 导出 JSON 的 `svg.svg_code` 保留清洗后 SVG 与 fit | 通过 |

S160 上传暂存/确定/取消零写/natural、S161 拖入创建/替换/非法拒绝、S164 复制/undo、S165 缩放/连线/锁定、S166 空占位/清除/双击聚焦由两次全量 S160–S166 覆盖，均通过。

探针三次构造偏差（S158 占位选择器应为 `.payload-placeholder`、S159 还需读 `data-payload-fit`、S162 应使用 `svg` 节点与 `#prop-svg-code`）已修正，均非产品缺陷。

## 三、未覆盖项（G10 关闭条件）

| 项 | 内容 | 裁决 |
|---|---|---|
| 剪贴板粘贴 | 图片/SVG 从系统剪贴板直接粘贴未做 | **已知未做，排期（P1）** |
| token 远端解析 | 远端 token URL 解析（仅占位保留） | **已知未做，排期（P1）** |
| SVG 动画 | 含 SMIL/CSS 动画的 SVG 行为未测 | **已知未做，排期（P1）** |
| 跨域说明 | 跨域图片加载/CORS 说明未做 | **已知未做，排期（P1）** |
| G6 / G7 | 排期项 | **排期**，不阻塞本批 |
| S4–S7 | 数据结算 / junction 同源 / 性能 memo / u 语义 | **排期**，不阻塞本批 |

以上为已知未覆盖、不阻塞本批放行。

## 四、复现命令

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake47-2026-12-13{,-b}
node board-reference/evidence/review/probe-batch45.mjs
```

**放行建议：可以放行本批**（payload DOM 验证通过、全量稳定 167/167、自证 0）；未覆盖项按上表排期。
