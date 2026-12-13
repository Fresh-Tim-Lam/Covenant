# scene — BoardScene Store

- F: 持有 L1 `BoardScene`（节点数组、白板元数据），提供 get/add/update/remove、worldOf 父链相对坐标、children/descendants、事务、快照/恢复与 subscribe。
- R: 只依赖 `../types.ts`；不触 DOM、不持久化。
- A: `createScene(initial?)` / `normalizeScene(data)` / `worldPoint(store,id)`。
- S: parent 环在 normalize 中断链；remove 级联删除后代；transaction 内合并为一次事件。
