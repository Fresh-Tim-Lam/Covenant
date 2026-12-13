# writeback/ — 自动写回（唯一 `.cvn.yaml` 写盘口）

## F 职责
把命令层场景变更以原子事务写回 `.cvn.yaml`：400ms 去抖、文件锁、rev/sha CAS、备份（保留 20）、tmp+fsync+rename、审计 jsonl、冲突稿、启动崩溃恢复。I3 的唯一合法文档写点（架构 §4 / R2 / R4）。

## R 关系
- 依赖：`fs.ts`（`FsPort` 端口 + sidecar 路径约定）、`lock.ts`、`rev-cas.ts`、`backup.ts`、`audit.ts`、`conflict.ts`、`recover.ts`；L2 `parseGraph/serializeGraph`。
- 被依赖：`bus` 使用方（web sidecar / CLI / MCP）与 `index.ts` barrel。
- 禁止：其它包直接写 `.cvn.yaml`；本目录外不得出现文档写入（`scripts/check-i3-write.mjs` 门禁）。

## A 动作
`AutoSaver.open()` 做恢复并建立 base rev/sha；`submit()` 去抖排期；`flush()` 立即执行管线；`retryNow()` 重试挂起文档/补写审计；`dispose()` 清定时器。

## S 约束
- 事务顺序固定：backup（rename 前必须成功）→ tmp+fsync → rename（提交点）→ audit；audit 失败不得回滚已提交文件，必须 `retry-queued` 可见。
- 冲突（rev/sha 不匹配）不覆盖、不 merge：写 `<base>.conflict.<ts>.cvn.yaml` 并回调。
- 失败状态必须出现在 `WriteReceipt`（`code` = `E_*` + `state`），禁止静默；所有 IO 经 `FsPort` 以便 C3 故障注入。
- 锁拿不到 = 只读模式（E_LOCKED），不得重试写盘。
