# 独立评审报告：分区框锚定 / 段绑定不断裂复验（100 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md` 与 `docs/design/connector-interaction-spec-v0.md` v0.3
> 历史：G5 终验 98/98 → **本批 100/100，两个用户重点 bug 真实交互复验通过**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS，可以放行**

- 独立取证（两次）：`board-reference/evidence/review/retake27-2026-12-11/report.json`、`retake27-2026-12-11-b/report.json`。
- 两次均 **100/100 passed / 1328 步**，`pageErrors=0`，无 `-failure.png`；S1–S86 无回归（重点 S83-S86、S77/S79/S80、S54-56）。
- 自证检查：grep `scenarios/*.json` 中 `pickSnap|resolveAnchor|segPoint|findTarget` → **0 处命中**。

## 二、S89 分区框锚定（探针 `probe-batch25.mjs` / `probe-batch25-result.json`）

真实鼠标拖连线端点到分区 S(bbox 300,200–600,450) 四边：

| 边 | 落点 | `attached_object.id` | 与边框误差 | 路径正交 |
|---|---|---|---|---|
| 上 | (450,200) | **S** | 0px | 是 |
| 右 | (600,325) | **S** | 0px | 是 |
| 下 | (450,450) | **S** | 0px | 是 |
| 左 | (300,325) | **S** | 0px | 是 |

- 拖动分区（从标题区拖到 230,265，位移 -70/+65）后四个端点跟随误差均 **0px**。
- 把 c0 端点拖到 (100,600) 后 `attached_object` 消失、写自由 `position`。
- 路径全程正交（dx≈0 或 dy≈0），首末段垂直插入分区边框。

## 三、S90 段绑定后宿主大距离移动（同一探针）

- 先真实拖拽把 s 的端点绑到宿主线 h：`seg_ref={connector_id:"h",u:0.375}`。
- 真实拖动宿主线端点元素 **B**(700,200→900,420) 与 **A**(100,200→150,550)：共 **32 帧**采样，子线端点到宿主线最近距离 **≥2px 的帧数 = 0**（即全部 <2px），`seg_ref` 全程未丢、u 始终 0.375。
- 松手后 uload 仍 0.375、距离 **0px**；拖动无关元素 C 后子线端点位置保持不变（不误伤）。

## 四、回归抽查

- `probe-batch23.mjs`（最终构建重跑）：S87 段绑定、S88 蛇形 75 帧无乱线、S22 连续画线 **全通过**。
- `probe-batch24.mjs`（最终构建重跑）：V14 链深/成环、V15 导出回灌、V16 绑定端 junction 禁拖、V18/V18b 复制粘贴拒绝、V19a 四方向起点 **全通过**。
- Runner 中 V1/V6/V14/V15/V16/V18/V18b/V19/V19a/V19b 均通过。

## 五、剩余提示（非阻塞）

1. S89 只测了一个分区与四边中点附近；角落/多分区重叠未穷举。
2. S90 逐帧采样 32 帧；极端跨画布拖拽与缩放中拖动未覆盖。
3. OPEN-QUESTIONS 六问未裁决；本批 PASS 不替代用户 L6 手感点检。

## 六、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake27-2026-12-11
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake27-2026-12-11-b
node board-reference/evidence/review/probe-batch25.mjs
```

- 探针输出：`probe-batch25-result.json`（另有 `probe-batch23/24-result.json` 回归）
- 新剧本：`board-reference/scenarios/89-section-border-snap.json`、`90-seg-follow-large-move.json`

**放行建议：可以放行本批**（两个用户重点 bug 已真实复现通过）。
