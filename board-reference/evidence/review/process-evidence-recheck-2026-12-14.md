# 独立复核：append/repair 脚本修复（b0ec6f66）

> 复核人：scenario-tester｜日期：2026-12-14｜写域：仅 `board-reference/evidence/review/`
> 约束遵守：未改代码/配置，未 commit；所有结果来自独立重跑，临时文件均在 `evidence/review/tmp-recheck-2026-12-14/`。

## 总论：**PASS（6/6）**

task-221 指出的脚本缺口已修：损坏目标拒绝追加、repair 后追加、正常路径回归、repair 边界、门禁、README 描述均通过。唯一**仍未解决的治理问题**不在本轮脚本范围：`team/dispatch-log.jsonl` 仍被 `.gitignore:39` 排除、不在任何 commit（commit message 自己也列为"待甲方裁决"）——本轮结论只说明脚本行为正确，不等于日志已进入版本控制。

---

## 1 损坏目标拒绝追加 — PASS

造一行粘连 JSON 的临时文件 `stuck.jsonl`，`append` 合法记录：
```
T1 append-on-corrupt exit=1 unchanged=True
append-dispatch-log: 目标文件已有 1 行非法 JSON（行号 1），拒绝追加：不得向已损坏文件继续追加。请先修复（如 scripts/repair-dispatch-log.mjs）后重试：D:\AAA_Project\Covenant\board-reference\evidence\review\tmp-recheck-2026-12-14\stuck.jsonl
```
断言：exit=1、SHA256 不变、stderr 含**行号 1**与 **repair-dispatch-log.mjs 指引** —— 全部成立。

## 2 repair 后追加 — PASS

```
T2 repair:
repair-dispatch-log: …\stuck.jsonl
  原非空行 1 | 修复粘连行 1（拆出 2 条）
  修复后合法 2 | 仍损坏 0
  末尾换行 true | 不可安全拆分 0
已写入修复结果
T2 repair exit=0
T2 lines=2 valid=2
T2 append exit=0 stdout=appended ok: …\stuck.jsonl
T2 after-append lines=3 valid=3
```
粘连行成功拆成 2 条；再追加 1 条后 3 行全合法。

## 3 正常路径回归 — PASS

```
T3 no-newline exit=0 lines=2 stdout=appended ok: …\nonl.jsonl
T4 bad-input exit=1 unchanged=True stderr=append-dispatch-log: 输入不是合法 JSON: Unexpected end of JSON input
```
（此前 task-221 已验证的 `--file` 目标路径在本轮 T1/T2/T3/T4 全程使用，可用。）
末尾无换行→补换行成 2 行合法：PASS；合法文件追加成功：PASS（T2）；非法输入 exit=1 且文件不变：PASS。

## 4 repair 边界 — PASS

截断 JSON 行：
```
B1 dry-run:
  原非空行 1 | 修复粘连行 0（拆出 0 条）
  修复后合法 0 | 仍损坏 1（行号 1）
  末尾换行 true | 不可安全拆分 1
dry-run：未写入
B1 dry-run exit=0 unchanged=True
B2 real:
  修复后合法 0 | 仍损坏 1（行号 1） | 不可安全拆分 1
需人工处理的行（前 60 字符）:
  {"ts":"2026-12-14T05:00:00.000Z","actor":
repair-dispatch-log: 存在无法自动修复的行，未写入；请人工处理后重跑
B2 exit=1 unchanged=True
B3 dry-run-on-repairable exit=0 unchanged=True
```
拆不动行被列出且拒绝写入（exit=1、文件不变）；`--dry-run` 对可修复行也只报告不写：PASS。

## 5 门禁 — PASS

`pnpm typecheck`：无输出，`EXIT=0`。
`node scripts/check-i3-write.mjs`：
```
I3 写盘扫描 — scripts/i3-write-baseline.json
扫描：182 文件 / 45 写点（登记 8 + 白名单 37）
✅ PASS：45 写点全部登记/白名单内
EXIT=0
```
`pnpm verify`（原文关键行）：
```
covenant check v0.5.0
result: 0 errors, 0 warnings
index: PASS（I1–I3 全部通过）
adr: PASS（5 条）
modules: PASS（16 个模块均有五段元语料）
✅ PASS：无增长、无超大新文件、文件夹语义齐全
 Test Files  78 passed (78)
      Tests  875 passed (875)
EXIT=0
```

## 6 README 准确性 — PASS

```
16: | `append-dispatch-log.mjs` | …**先校验目标文件已有全部行合法**（已有损坏 → 拒绝追加、退出 1、不改文件）；末尾无换行先补 `\n`；单次 O_APPEND 写整行… |
17: | `repair-dispatch-log.mjs` | dispatch-log 损坏行修复：字符串感知括号切分把"一行粘多条 JSON"拆回多条；拆不动的行原样保留并列出；修复后全文件校验；`--dry-run` 只报告 | …
19: > **dispatch-log 追加纪律（2026-12-14）**…目标文件若已损坏，它会**拒绝追加**——先用 `repair-dispatch-log.mjs` 修复。
20: > **注意**：`team/dispatch-log.jsonl` 当前被 `.gitignore:39` 排除（本地运行记录，不随 git 分发）；修复与追加只作用于工作树，换机/CI 需重新生成。
```
两脚本描述与实际行为一致，且明确写出"拒绝向已损坏文件追加"与 `.gitignore` 说明：PASS。

---

## 7 仍未解决（非本轮脚本范围）

`git show --stat --oneline b0ec6f66` 显示本轮只改 `scripts/{append-dispatch-log.mjs,repair-dispatch-log.mjs,README.md}`、`arch/index.yaml` 与 evidence；`team/dispatch-log.jsonl` 仍未被纳入版本控制。其 commit message 也写明"待甲方裁决：dispatch-log 是否纳入版本控制（当前 .gitignore:39 排除；AGENTS.md §1 却声明其为派发记录唯一事实源，二者矛盾）"。因此 task-221 的第 2 项"commit 修复日志"的治理缺口**仍未收口**，本轮只收口脚本行为缺口。
