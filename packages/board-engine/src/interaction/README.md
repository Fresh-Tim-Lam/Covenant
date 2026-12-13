# interaction — 视口/选择/undo

- F: `createViewport`（缩放/平移/toWorld/toScreen/fit）、`createSelection`（选择/框选/移动/缩放/锁定级联）、`createUndoStack`（快照栈）。
- R: 只依赖自身类型与 geometry；不读写文件。
- A: ViewportController / SelectionController / UndoStack。
- S: 锁定节点及祖先锁定时 move/resize 拒绝；undo 快照不持久化。
