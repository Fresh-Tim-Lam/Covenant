# connector — 连线工具

- F: idle/armed/pending/hand 状态机，`resolveAnchor/pickSnap` 吸附、预览、commit 生成 connector 节点、cancel。
- R: 依赖 scene 类型与 geometry/route；不触 DOM。
- A: `createConnectorTool()` + 纯函数 `pickSnap/resolveAnchor`。
- S: 状态迁移单向；commit 只写 SceneStore。
