# contract（viewer-data/v2 契约）

- 职责：定义 `covenant/viewer-data/v2` 类型、版本常量与最小守卫；不依赖 DOM/Node。
- 依赖：仅 TypeScript 类型；无运行时第三方依赖。
- 公共接口：`VIEWER_DATA_VERSION`、`ViewerData`/`ViewerDoc`/`ViewerGeometry` 等类型、`isViewerData`、`emptyViewerData`。
- 设计取舍：字段全部可选兼容旧数据；文档/几何/语义分层，几何只读。
- 约束：不 import `node:fs`/`@covenant/layout`/`@covenant/patch`；契约变更需设计稿同步。
