# geometry — 几何与路由

- F: 纯函数几何（矩形/点线/折线/锚点/边界）+ 正交路由（stub、避障、自环、pair/layout offset、junction）。
- R: 只依赖 `../types.ts`，不 import DOM。
- A: `buildPath/buildPathD/polylineLength/pointAt/nearestOnPolyline/anchorPoint/boundaryPoint/...`。
- S: 距离与长度稳定可测；无全局状态。
