# 独立核验：三件事的过程证据（编制 / 日志修复 / 版本唯一来源）

> 核验人：scenario-tester｜日期：2026-12-14｜写域：仅 `board-reference/evidence/review/`
> 约束遵守：未改代码/脚本/配置，未 commit；所有结论来自**独立重跑命令**，不引用 Lead 自检结论。

## 总论

| 事项 | 结论 | 说明 |
|---|---|---|
| 1 团队编制补全（74a5fadc） | **PASS** | 三处登记齐全、写域一致、dispatch-log 有活动、subpath/namespaces 归属正确 |
| 2 dispatch-log 修复+原子追加（3775ec93） | **PARTIAL** | 脚本行为与工作树文件内容达标；但**该文件被 .gitignore 排除、不在 commit 中**，且脚本不校验目标文件既有内容 |
| 3 版本号硬编码清零（3775ec93+052131ce） | **PASS** | A9 PASS，版本字面量仅唯一来源/测试夹具/Node 版本阈值；四门禁与 web 构建全绿 |

**不成立的声称**：
- "commit 3775ec93 修复了 dispatch-log 28 行损坏"——该路径不在该 commit（也不在任何 commit），仅工作树文件被修复；`git show 3775ec93:team/dispatch-log.jsonl` 直接报 `exists on disk, but not in '3775ec93'`。
- "1094 行 / 1087 行全合法"——独立复算当前工作树为 **1097 行全合法**（agent:audit 自报 1098 条记录，计数口径不同）；行数声称与事实不符（日志在提交后继续增长）。
- "非法 JSON→非零退出且文件不变"——对**输入记录**成立；对**目标文件已是非法 JSON** 不成立：脚本追加成功、exit 0（它会把坏行保留并追加新行）。

---

## 1 团队编制补全

### 1.1 owns.yaml 关键行（独立读取原文）
```
54:  frontend:
55:    domain: viewer
56:    owner: viewer-owner
57:    packages: [packages/web]
...
91:  subpath_ownership:
92:    packages/render/src/viewer: element-editor
93:    packages/render/src/graph-static: diagram-owner
```
namespaces 归属（owns.yaml 36–37）：
```
36:    write_scope: arch, examples/covenant-self.cvn.yaml, docs/design, namespaces
37:    note: 兼声明层内容……namespaces/ 为声明持久化目录（2026-12-14 团队编制 v1）
```
结论：`packages/web → frontend/viewer-owner` PASS；两 subpath 登记 PASS；namespaces 归 arch-owner PASS。

### 1.2 6 角色三处登记（grep 原文）
`team/README.md`：
```
13: | **viewer-owner** | frontend | viewer | web… | packages/web |
19: | **scenario-tester** | verification | interaction | 无（验收只读代码） | board-reference/evidence/review/、board-reference/scenarios/ |
20: | **connector-designer** | interaction-design | interaction | 无（设计文档） | docs/design/ |
21: | **engineering-expert** | process-engineering | interaction | 无（流程文档） | docs/guides/ |
22: | **element-editor** | legacy-viewer | viewer | 无（旧 viewer 冻结维护） | packages/render/src/viewer/（P4 删除） |
23: | **aoci-scribe** | aoci | governance | 无（认知资产） | aoci.txt、.aoci/（不 commit） |
```
`docs/conventions/module-ownership.md`：L49/L53/L55–L58 同样 6 角色，写域分别为 packages/web、aoci.txt/.aoci、board-reference/evidence/review + scenarios、docs/design、docs/guides、packages/render/src/viewer。
`team/owns.yaml`：L54–84 frontend + verification + interaction-design + process-engineering + legacy-viewer + aoci，写域与上两处逐项一致。
结论：**三处登记且写域一致 PASS**。

### 1.3 dispatch-log 中角色活动（独立统计）
```
scenario-tester actor=106
connector-designer actor=56
engineering-expert actor=30
viewer-owner actor=16
element-editor actor=5
aoci-scribe actor=4
```
6 角色均有实际活动 ⇒ 编制与实际一致 PASS。

---

## 2 dispatch-log 修复 + 原子追加

### 2.1 全文件逐行 JSON.parse（独立复算）
命令输出原文：
```
path=D:\AAA_Project\Covenant\team\dispatch-log.jsonl bytes=487257 lines=1097 valid=1097 bad=0 trailingNewline=True
```
`pnpm agent:audit` 自报：`log: 1098 条（spawn 16 / done 229）`。
结论：**工作树文件全合法、末尾带换行 PASS**；"1094/1087 行"的声称与当前事实不符（PARTIAL）。

### 2.2 是否进 commit（关键不一致）
```
$ git ls-files --error-unmatch team/dispatch-log.jsonl
fatal: path 'team/dispatch-log.jsonl' did not match any file(s) known to git  (EXIT=1)
$ git check-ignore -v team/dispatch-log.jsonl
.gitignore:39:team/dispatch-log.jsonl team/dispatch-log.jsonl
$ git show --name-only --format='' 3775ec93
arch/index.yaml / packages/core/package.json / packages/web/src/contract/viewer-data.ts /
packages/web/src/shell/project.ts / scripts/README.md / scripts/append-dispatch-log.mjs
$ git show 3775ec93:team/dispatch-log.jsonl
fatal: path 'team/dispatch-log.jsonl' exists on disk, but not in '3775ec93'
```
结论：修复只在未纳入版本控制的工作树文件中，**"commit 3775ec93 修复"不成立**；换机器/CI 从干净 checkout 不会得到修复后的日志。

### 2.3 append 脚本独立实测（临时文件均写在 evidence/review/tmp-append-test/）
测试1（末尾无换行 → 追加）：
```
TEST1 exit=0 stdout=appended ok: …\no-newline2.jsonl lineCount=2
line actor=lead desc=seed
line actor=lead desc=appended
```
测试2（**输入记录**非法）：
```
BAD_INPUT exit=1 stderr=append-dispatch-log: 输入不是合法 JSON: Unexpected end of JSON input unchanged=True lines=1
MULTILINE exit=1
```
测试3（`--file` 目标）：
```
TEST3 exit=0 stdout=appended ok: …\target2.jsonl lines=2
```
补充测试（**目标文件**本身非法 JSON，输入合法）：
```
TEST2 exit=0 stderr=appended ok: …\invalid2.jsonl unchanged=False
```
结论：脚本对"末尾无换行补 \n / 输入非法拒绝且不写 / --file 可用"PASS；对"目标文件已有损坏内容也能拒绝"**FAIL**（脚本只 `JSON.parse` 输入与写后末行，不校验全文件）。

### 2.4 scripts/README.md 登记
```
16: | `append-dispatch-log.mjs` | dispatch-log 原子追加（Lead 唯一写者用）：末尾无换行先补 `\n`，单次 O_APPEND 写整行；写前校验单行 JSON、写后校验末行，失败非零退出且不留半条 | `node scripts/append-dispatch-log.mjs '<json>'` 或 `... --stdin`（`--file` 换目标） |
18: > **dispatch-log 追加纪律（2026-12-14）**：禁止再用裸 `AppendAllText`/`echo >>`……一律走 `append-dispatch-log.mjs`……
```
登记 PASS。

---

## 3 版本号硬编码清零

### 3.1 唯一来源与引用行（独立读取）
```
packages/core/src/version.ts:13: export const COVENANT_VERSION = "0.5.0";
packages/core/src/index.ts:5:  export { COVENANT_VERSION } from "./version";
packages/web/src/contract/viewer-data.ts:6:  * 版本号唯一事实源：@covenant/core 的 COVENANT_VERSION（A9 禁硬编码）。
packages/web/src/contract/viewer-data.ts:10: import { COVENANT_VERSION } from "@covenant/core/version";
packages/web/src/contract/viewer-data.ts:260: generator: { name: "covenant", version: COVENANT_VERSION },
packages/web/src/shell/project.ts:7: import { COVENANT_VERSION, type CovenantDoc } from "@covenant/core";
packages/web/src/shell/project.ts:275: generator: { name: "covenant", version: COVENANT_VERSION },
packages/web/src/contract/contract.test.ts:2: import { COVENANT_VERSION } from "@covenant/core/version";
packages/web/src/contract/contract.test.ts:30: generator: { name: "covenant", version: COVENANT_VERSION },
```
结论：声称的"两文件 import 唯一来源"PASS（实际含测试共三处）。

### 3.2 packages/** 版本字面量清单（grep 原文）
```
packages\profile\src\namespace.test.ts:98: expect(namespace!.version).toBe("1.2.3");
packages\core\src\version.ts:13: export const COVENANT_VERSION = "0.5.0";
packages\cli\src\doctor.ts:52: const ok = compareVersions(version, "22.0.0") >= 0;
packages\cli\src\doctor.ts:76: const ok = compareVersions(version, "11.0.0") >= 0;
packages\cli\src\doctor.test.ts:16–24,77–78: 测试夹具/Node 版本阈值
```
分类：唯一来源定义 1 处；测试夹具/断言 9 处；Node 运行时版本阈值 2 处（doctor.ts，非产品版本硬编码）；**真实产品版本硬编码 0 处**。

### 3.3 四门禁与构建（独立重跑，EXIT 均 0）
`pnpm agent:audit` 原文摘要：
```
✅ A9 版本单一事实源（COVENANT_VERSION = package.json，且无硬编码）  [L4]
     全部来自 packages/core/src/version.ts = 0.5.0
合计：PASS 6 / WARN 3 / FAIL 0
结论：无 FAIL。WARN 属存量债务，按 L6 如实保留，不回填。
```
`pnpm typecheck`：无输出，EXIT=0。
`pnpm test`：`Test Files 78 passed (78) / Tests 875 passed (875) / Duration 12.54s`，EXIT=0。
`pnpm verify`：`check … result: 0 errors, 0 warnings` / `index: PASS（I1–I3 全部通过）` / `adr: PASS（5 条）` / `modules: PASS（16 个模块均有五段元语料）` / `文件粒度棘轮 … ✅ PASS` / `Test Files 78 passed / Tests 875 passed`，EXIT=0。
`node packages/web/scripts/build-app.mjs`：`web app built: …\packages\web\dist\app.js + app.css`，EXIT=0。
浏览器 bundle node 模块检查：
```
app.js bytes=133355 nodeImports=0
covenant-web.html bytes=1225601 nodeImports=0
covenant.html bytes=801338 nodeImports=0
```
结论：**PASS**。

---

## 4 结论与建议

1. 编制补全：PASS，无需返工。
2. dispatch-log：PARTIAL——建议把 `team/dispatch-log.jsonl` 从 `.gitignore` 移出并提交修复后版本（或改提交 `team/board-snapshot.json` 中的等价记录并声明日志为可再生）；同时给 append 脚本增加"目标文件全行 JSON.parse"前置校验，避免向已损坏文件继续追加。
3. 版本唯一来源：PASS，无需返工。
