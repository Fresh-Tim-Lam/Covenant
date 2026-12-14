# scripts/ — 可复用开发工具

> **用途**：存放**正式可复用**的开发者工具（启动、基准、生成、验证）。一次性调试脚本一律放 `artifacts/`，不进本目录。
> **目标读者**：维护者。
> **状态**：M1 起有效（2026-11-03）。
> **关联**：[../docs/conventions/directory-organization.md](../docs/conventions/directory-organization.md)（落位规则）。

## 脚本清单

| 脚本 | 作用 | 用法 |
|------|------|------|
| `svg-to-png.mjs` | 开发期视觉核对：把渲染出的 SVG 转成 PNG（依赖 `@resvg/resvg-js`，devDependency） | `node scripts/svg-to-png.mjs dist/payments.svg dist/payments.png 1400` |
| `e2e-html-patch.mjs` | 端到端演练：jsdom 打开构建好的 HTML → 点选批注 → 状态流转 → 导出补丁到 `dist/e2e/html.patch.json` | `node scripts/e2e-html-patch.mjs` |
| `check-i3-write.mjs` | I3 写盘门禁（v0.2 P0-5）：扫描 `packages/**`、`scripts/**` 的写文件调用，对照基线；未登记文档写点 → 退出 1 | `node scripts/check-i3-write.mjs`（`--json` / `--strict`） |
| `i3-write-baseline.json` | 基线数据（非脚本）：`sites[]` 现存文档写入位置 + `whitelist[]` 产物/工具白名单 | 由 `check-i3-write.mjs` 读取；维护见下节 |
| `append-dispatch-log.mjs` | dispatch-log 原子追加（Lead 唯一写者用）：**先校验目标文件已有全部行合法**（已有损坏 → 拒绝追加、退出 1、不改文件）；末尾无换行先补 `\n`；单次 O_APPEND 写整行；写前校验单行 JSON、写后校验末行；失败非零退出且不留半条 | `node scripts/append-dispatch-log.mjs '<json>'` 或 `... --stdin`（`--file` 换目标） |
| `repair-dispatch-log.mjs` | dispatch-log 损坏行修复：字符串感知括号切分把"一行粘多条 JSON"拆回多条；拆不动的行原样保留并列出；修复后全文件校验；`--dry-run` 只报告 | `node scripts/repair-dispatch-log.mjs [--file <path>] [--dry-run]` |

> **dispatch-log 追加纪律（2026-12-14）**：禁止再用裸 `AppendAllText`/`echo >>`（文件末尾无换行时会把两条记录粘成一行，曾产生 28 行损坏）。一律走 `append-dispatch-log.mjs`；目标文件若已损坏，它会**拒绝追加**——先用 `repair-dispatch-log.mjs` 修复。
> **注意**：`team/dispatch-log.jsonl` 当前被 `.gitignore:39` 排除（本地运行记录，不随 git 分发）；修复与追加只作用于工作树，换机/CI 需重新生成。

## I3 写盘基线（v0.2 / P0-5）

> 依据：`docs/design/porting-architecture-v1.md` I3 —— `.cvn.yaml` 文档写入**唯一**走 L3 命令层 writeback（`packages/command/src/writeback/**`，随 P0-3 落地）；`packages/cli/src/edit-flow.ts` 是 **Lead 签名过渡例外**，P2 迁 L3。本基线把现存写点冻结下来，防止 I3 第一天就被绕过。

- **规则**：`sites[]` 只减不增。新增文档写点必须先经 Lead 批准、再登记；迁移到 writeback 或删除代码后删掉对应条目（扫描器会 warning 提示更新）。
- **白名单**：`whitelist[]` 只放非文档的产物/工具写点（`dist/`、evidence、`.audit/`、导出补丁 JSON、开发脚本等）；规则要尽量窄（file + callee + target 正则），新增宽规则须 Lead 评审。文档语义线索（`.cvn`、`docPath`、`.yaml` 字面量）**优先于白名单**，命中线索的写点永远要求登记。
- **维护步骤**：① 任务/PR 说明写点与处置（migrate / lead-signature / allow）；② Lead 批准后改 `i3-write-baseline.json`；③ 跑 `node scripts/check-i3-write.mjs` 确认 0；④ 建议 Lead 在 `package.json` 接线 `"check:i3": "node scripts/check-i3-write.mjs"`，并在 P0-3 后接入 `pnpm verify`。
- **自测方式**：临时新增一个写点（如 `writeFileSync(docPath, ...)`）→ 脚本必须退出 1；撤销后回到 0，勿留测试残留。
- **已知局限**：扫描是 TypeScript AST + 关键字启发式，不是数据流分析；文档路径经未知中间变量传导时可能落入白名单。靠“白名单窄化 + 人工评审 + 只减不增”兜底。

## 约定

- 脚本只做**可复用**的事；一次性诊断放 `artifacts/`。
- 新增脚本必须登记到上表，并说明依赖与用法。
- 脚本产物（PNG 等）写 `dist/` 或 `artifacts/`，不得写仓库根。
