# 独立评审报告：飞书画板参照实现（第二十二批复验：横平竖直/元素吸附范围/吸附重叠规则）

> 评审人：scenario-tester｜依据 `docs/audits/interaction/scenario-testing-standard.md`
> 历史：初评 FAIL → … → 二十批 PASS(75/75) → 二十一批 PASS(77/77) → **本批 PASS(80/80)**。
> 本轮写域仅 `board-reference/evidence/review/`；未改代码、剧本、其它证据；未 commit/push。开发者已停手，无并发写。

## 一、结论：**PASS**（三项用自写几何与真实拖拽验证通过，S1–S77 无回归）

- 独立取证（两次）：`board-reference/evidence/review/retake22-2026-12-11/report.json`、`retake22-2026-12-11-b/report.json`（各含 `S1..S80/`）。
- 两次均 **80/80 passed / 1127 步**，`pageErrors=0`，无 `-failure.png`。S1–S77 全过（重点 S77 吸附覆盖、S60 左右键平移、S69-S76 复制、S42 避障、S24/S44 线规则）。

## 二、三项独立验证（探针 `probe-batch21.mjs`，结果 `probe-batch21-result.json`）

### A. S78 横平竖直
自写逐段解析所有连线 path：普通路由、手动 `turning_point`（斜向输入）、junction 吸附、自环、预览路径的相邻点中，**同时 `dx≥1` 且 `dy≥1` 的斜段数 = 0**；c1 的 7 个点中含插入的正交拐点 (500,250)。预览路径斜段数 0。

### B. S79 元素吸附范围（真实拖拽，屏幕像素）
| 落点 | 实测 | 结论 |
|---|---|---|
| 元素 C 左边界外 **8px**（世界 292,550，1x） | 出现单高亮，松手 start.attached_object.id = **C** | 吸附 |
| 元素 C 左边界外 **20px**（世界 280,550，1x） | 无高亮，自由坐标 (280,550) | 不吸附 |
| 元素 C 框内（310,550） | 单高亮，吸附 **C** | 吸附 |
| **2x** 落点距 C 左边界 4 世界 px = **8 屏幕 px** | 单高亮，吸附 **C** | 屏幕像素阈值生效 |

### C. S80 重叠规则（真实拖拽）
- 两元素范围重叠（E1 z=1 / E2 z=9）：拖到 (470,460) 时**单个** `.snap-mark` + 单个 halo，吸附 **E2**（高 z 优先）。
- 元素与连线线段范围重叠：拖到 (405,505) 时仍单高亮，吸附 **E1**（元素优先于线段）。

## 三、剧本与回归核对

- S78/S79/S80 目标与步骤一致，断言覆盖正交段、bbox 外扩阈值与 2x、最近/优先级/单高亮。
- S1–S77 两轮全过；重点 S77、S60、S69-S76、S42、S24/S44 均未回归。
- 探针过程中 3 处构造问题（far 用 10px 而非 20px、2x 视口平移导致手柄在画布外、断言里旧坐标）已修正后重跑通过；不是产品缺陷。

## 四、剩余提示（非阻塞）

1. 吸附范围只测了 8px/20px 与框内；恰好 10px 边界未穷举。
2. 重叠规则只测了元素 vs 元素、元素 vs 线段；"连线端点 vs 线段"同优先级未单独构造。
3. OPEN-QUESTIONS 六问未裁决影响下一批；本批 PASS 不替代用户 L6 手感点检。

## 五、复现命令与证据路径

```
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake22-2026-12-11
node board-reference/run-scenarios.mjs --out board-reference/evidence/review/retake22-2026-12-11-b
node board-reference/evidence/review/probe-batch21.mjs
```

- 探针输出：`board-reference/evidence/review/probe-batch21-result.json`
- 新剧本：`board-reference/scenarios/78-orthogonal.json`、`79-element-snap-range.json`、`80-snap-overlap.json`

**放行建议：可以放行本批**（无阻塞缺陷）。
