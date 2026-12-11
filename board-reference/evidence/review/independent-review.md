# 独立评审报告：G5 连线重构终验（98 场景）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md` 与 `docs/design/connector-interaction-spec-v0.md` v0.3
> 历史：G5 首轮 88/88（有自证残留与缺口）→ **终验 98/98，自证残留清零、缺口补齐**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS，可以放行**（V1–V19 缺口已补齐，三个用户重点真实交互复验通过）

- 独立取证（两次）：`board-reference/evidence/review/retake26-2026-12-11/report.json`、`retake26-2026-12-11-b/report.json`（各含 `S1..S88` 与 `V1/V6/V14/V15/V16/V18/V18b/V19/V19a/V19b`）。
- 两次均 **98/98 passed / 1292 步**，`pageErrors=0`，无 `-failure.png`；S1–S86 无回归（重点 S83-S86、S77/S79/S80、S54-56、S64）。

## 二、自证残留检查：**清零**

grep `scenarios/*.json` 中 `pickSnap|resolveAnchor|segPoint|findTarget` → **0 处命中**。上一轮违规的 `77/79/80` 已改为真实拖拽后读 `attached_object`/DOM 高亮；本轮 Runner 名称也标注"（真实拖拽）"。

## 三、用户重点三项复验（`probe-batch23.mjs` / `probe-batch23-result.json`）

真实鼠标、自写折线取点，不调被测内部函数作判据：

| 项 | 实测 | 结论 |
|---|---|---|
| S87 段绑定 | `seg_ref={c2,u=0.375}`；端点与宿主线最近点误差 **0px**；宿主 `turning_point` 0→0；移动宿主后误差 **0px**、u 不变；拖走解绑为自由 (500,620)；导出无 seg_ref | **通过** |
| S88 乱线 | 24 帧×3 轮=75 帧：节点数恒 3、正式线 path 恒 1、临时 path 峰值 0；每轮松手 temp=0 | **通过** |
| S22/V1 连续画线 | 状态 armed→pending→armed→pending→armed；V1 场景另验 3 连 | **通过** |

## 四、补齐的 V 场景真实交互（`probe-batch24.mjs` / `probe-batch24-result.json`）

| 项 | 实测 | 结论 |
|---|---|---|
| V14 链深/成环 | 真实拖拽：第 8 层绑到 c8 成功；第 9 层拒绝且 c10 端点 JSON 完全不变；A→B→A 成环拒绝且 A 端点 JSON 不变 | **通过** |
| V15 导出回灌 | `exportJSON` 无 seg_ref，回灌 `setBoard` 后端点 (400,300)→(400,300)、误差 **0px** | **通过** |
| V16 含绑定端 junction | 真实拖 junction 标记到 (550,550) 后三条线端点 JSON 完全不变（整组拖被禁止） | **通过** |
| V18/V18b 复制/粘贴拒绝 | Ctrl+D 复制含 seg_ref 线节点数不变；旧剪贴板自由端点记录粘贴后节点数不变 | **通过** |
| V19a 四方向起点 | setup 摆按钮后真实点击，预览起点分别落在 top(390,300)/bottom(390,400)/left(300,350)/right(480,350)，与 A 的四边一致 | **通过** |
| V19b 拥挤分配 | Runner 真实点击连续创建场景通过（同边不重叠、position 0.04–0.96） | **通过** |

## 五、剩余提示（非阻塞）

1. V19a 从预览 path 的 `M` 坐标读起点；未逐一量化 position 的 0.04–0.96 边界值（V19b 场景覆盖）。
2. V14 只验了链深 8/9 与一个成环；更长链与多环组合未穷举。
3. OPEN-QUESTIONS 六问未裁决；本批 PASS 不替代用户 L6 手感点检。

## 六、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake26-2026-12-11
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake26-2026-12-11-b
node board-reference/evidence/review/probe-batch23.mjs
node board-reference/evidence/review/probe-batch24.mjs
```

- 探针输出：`probe-batch23-result.json`、`probe-batch24-result.json`
- 新增 V 场景：`board-reference/scenarios/v1-continuous-3.json`、`v6-host-delete-degrade.json`、`v14-depth-cycle.json`、`v15-export-lossy.json`、`v16-junction-seg.json`、`v18-copy-seg-ref.json`、`v18b-paste-reject.json`、`v19-start-allocation.json`、`v19a-four-directions.json`、`v19b-crowded.json`

**放行建议：可以放行本批**（连线交互重构终验通过）。
