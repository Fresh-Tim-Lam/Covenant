# complex — 复杂容器骨架

- F: table/sequence/mindmap/payload 的类型与容器 stub；行为在 P3 移植。
- R: 纯 TS，无 DOM/无外部包。
- A: `tableStub/emptyTable`、`sequenceStub/LIFELINE_TYPES/FRAGMENT_OPERATORS`、`mindmapStub/MINDMAP_LAYOUTS`、`normalizeImage/normalizeSvg/payloadStub`。
- S: 只表达形状与枚举，不实现布局/编辑/清洗行为。
