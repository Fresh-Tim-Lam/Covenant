# io — scene ↔ graph v0.2 接口

- F: 只定义 `BoardGraphV02`、`SceneAdapter`、`SceneIO` 与版本断言。
- R: 不 import packages/core 或任何 L2 实现；adapter 在 L3。
- A: `GRAPH_VERSION`、`assertGraphVersion`、`emptyGraph`。
- S: 不做 YAML/JSON 文本序列化，避免与 L2 双份逻辑。
