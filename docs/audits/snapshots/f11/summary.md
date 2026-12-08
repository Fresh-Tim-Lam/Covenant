# 交互快照：f11

> 由 scripts/interaction/snapshot.mjs 生成；除人工 `--accept` 外不可变。

- 场景：`feature11-legend`（scripts/interaction/feature11-legend.json）
- 创建时间：2026-12-08T16:13:22.072Z
- commit：f4146c8
- dist sha256：791acdd23a07fbd84b1d135d104656c9d6c22990d37a9f8c6cc507fef36620b4
- 通过率：**11/11**（failed 0）
- 浏览器：158.0.4370.61

## 步骤结果

| # | action | desc | 结果 | 断言值/错误 |
|---|---|---|---|---|
| 1 | goto | 打开看板（需先 pnpm build:html） | pass |  |
| 2 | waitFor | 图例容器可见 | pass |  |
| 3 | assertEval | 图例条目含形状图标与关系线型 | pass | true |
| 4 | assertEval | 条目数与 DATA.docs[*].legend 一致 | pass | true |
| 5 | click | 折叠图例 | pass |  |
| 6 | assertEval | 折叠状态生效 | pass | true |
| 7 | click | 展开图例 | pass |  |
| 8 | assertEval | 展开状态生效 | pass | true |
| 9 | click | 切文档后图例按新 kind 刷新 | pass |  |
| 10 | assertEval | 新文档图例仍可见且非空 | pass | true |
| 11 | screenshot | G4 图例截图 | pass |  |

## 已知差异

- 无（快照创建时剧本全绿）

## 截图

- `screenshots/01-goto.png`（b6e7ca4ca3c4）
- `screenshots/02-waitFor.png`（b6e7ca4ca3c4）
- `screenshots/03-assertEval.png`（b6e7ca4ca3c4）
- `screenshots/04-assertEval.png`（b6e7ca4ca3c4）
- `screenshots/05-click.png`（3dbc24eedfd4）
- `screenshots/06-assertEval.png`（3dbc24eedfd4）
- `screenshots/07-click.png`（b6e7ca4ca3c4）
- `screenshots/08-assertEval.png`（b6e7ca4ca3c4）
- `screenshots/09-click.png`（8102a160fd20）
- `screenshots/10-assertEval.png`（8102a160fd20）
- `screenshots/11-legend.png`（8102a160fd20）
