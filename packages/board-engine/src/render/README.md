# render — SVG 渲染核心与预览

- F: 显式图层（sections/fragments/branches/connectors/nodes/overlay）与节点/连线渲染；唯一预览入口 `createPreview().mark(kind,targetId)`。
- R: 接收注入的 `SVGSVGElement`/`Document`，不使用全局 document，不 import Node。
- A: `createRenderer(root,theme)`、`createPreview(doc,parent)`、`connectorPreview`。
- S: 每次 draw 重建图层内容；预览元素统一带 `data-kind`/`data-target-id`。
