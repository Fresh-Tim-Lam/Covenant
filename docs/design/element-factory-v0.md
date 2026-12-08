# 元素工厂 v0（Element Factory）

> **用途**：把"图元素"系统化为**声明 → 生产 → 消费**的唯一入口：元素命名空间是模具库，工厂按模具生产元素实例，UI/agent/导入/迁移全部经工厂，形状/默认值/必填/校验只有一个来源。
> **目标读者**：profile/render/cli 实现者、agent 接口设计者；Lead 决策者。
> **状态**：概念草案（2026-12-08），**不含 schema 变更**；待用户确认后按"纯函数库 → viewer 迁移 → CLI/agent 接口"分批实现。
> **关联**：[namespace-model-v0.md](namespace-model-v0.md)（元素命名空间=元素声明）、[diagram-taxonomy.md](diagram-taxonomy.md)（图不分种类）、[format-spec-v0.md](format-spec-v0.md)（ElementDef 字段）、[cdv-v0.5.0-plan.md](cdv-v0.5.0-plan.md)（投影）。

---

## 1. 背景与触发

用户裁决（2026-12-08）：
1. **元素命名空间 = 元素声明**（一个方框、一种虚线、一种圆圈等形状/记法），不是"图种"；
2. **图不分种类**——图只是视图（哪些元素+关系+布局+层级）；
3. **投影 v0 做完整版**（`projection` 段，人-agent 接口契约）。

现状问题（代码证据）：元素的"声明/生产/消费"分散在四处——
| 职责 | 现在在哪 |
|---|---|
| 词表（允许哪些 kind） | `packages/profile` 的 11 个 `ProfileDef` |
| 形状/线型/颜色 | `packages/render` 的 `THEME.dashedKinds` / `elementPaintAttrs` / `isDashed(kind)` |
| 创建表单 kind 来源/默认值 | `packages/render/src/viewer/script-edit-elements.ts` 的 `elementKindOptions` / `templateForKind` |
| 校验 | `packages/patch/src/gate.ts` + `packages/validate` |

后果：新增元素类型要改 4 处；UI/agent/导入各自拼元素字段；创建元素缺陷（2026-12-08 用户点检）的根因之一就是"创建逻辑散落"。

## 2. 模式定义（Spec → Factory → Product）

```
元素命名空间（模具库）
  └─ ElementSpec：kind / shape / defaults / required / constraints / layer / projection 分类
        │
        ▼  ElementFactory（唯一生产入口，纯函数、无 IO、确定性）
  └─ ElementDef：id / kind / name / summary / props / links / impl_status / evidence …
        │
        ▼  消费者
  viewer 创建表单 · render 样式 · CLI brief · agent patch · 导入/迁移 · Chorus bridge
```

**核心不变量**：
1. **所有元素创建必须经工厂**（UI 双击/工具栏、agent 补丁、导入、迁移一律走 `create`）；
2. **工厂输出必须过 schema**（现有 `checkDocument`）；
3. **形状/默认值/必填的唯一来源 = 元素命名空间声明**（v0 暂由 `ProfileDef` + `THEME` 提供，v1 迁入声明）；
4. **工厂纯函数**（同输入同输出，便于测试/golden/agent 复现）。

## 3. 核心数据结构

### 3.1 ElementSpec（模具）

| 字段 | 含义 | v0 来源 |
|---|---|---|
| `kind` | 元素类型（命名空间私有词） | `ProfileDef.elements` |
| `shape` | 形状/线型/颜色（方框/虚线/圆圈/圆柱…） | `render` 的 `THEME`（v0 映射，v1 迁声明） |
| `defaults` | 默认 props（如 tech 默认值） | `ProfileDef.propEnums` / 模板元素 |
| `required` | 必填 props | `ProfileDef.requiredProps` |
| `constraints` | 可校验约束 | `ProfileDef.rules`（闭集） |
| `layer` | 默认层级（L0–L4 投影用） | `view.x-layer`（视图级，v0 继承） |
| `projection` | 该元素的字段归 intent/impl（人-agent 契约） | 命名空间 `projection` 段（待 schema） |

### 3.2 ElementDef（产品）

沿用现有 `packages/core/src/types.ts` 的 `ElementDef`（13 字段），工厂只负责**填充/校验**，不新增字段。

## 4. 工厂接口（v0 纯函数库，建议 `packages/profile/src/factory.ts` 或新包）

```ts
// —— 只读：给 UI/agent 读词表（E3 的解法）——
list(namespace?: string): ElementSpec[];          // UI 下拉、HTML 命名空间面板
describe(kind: string): ElementSpec | null;       // agent 读"这个 kind 长什么样、必填什么"

// —— 生产：唯一创建入口 ——
create(
  kind: string,
  name: string,
  overrides?: Partial<ElementDef>,
  ctx?: { namespace?: string; seed?: string },
): { element?: ElementDef; findings: Finding[] };  // 缺必填/未知 kind → findings（不抛异常）

// —— 校验：patch gate / 导入复用 ——
validate(element: ElementDef): Finding[];          // 复用现有 schema/L2/L3 逻辑

// —— 补丁通道：agent 写 add op 前预检 ——
fromPatchOp(op: { path: string; value: unknown }): { element?: ElementDef; findings: Finding[] };
```

**返回 `findings` 而非抛异常**：与现有 `parseDocument`/`checkDocument` 风格一致；UI 显示、agent 读取、CLI 退出码都基于 findings。

## 5. 消费者与迁移

| 消费者 | 现状 | v0 改法 |
|---|---|---|
| **viewer 创建表单** | 硬编码 `elementKindOptions`/默认值/手写字段 | `list()` 出下拉；`create()` 出元素；`findings` 显示校验 |
| **render 形状映射** | `THEME.dashedKinds` 硬编码 | v0 保留（工厂读同一 THEME，不重复）；v1 迁入命名空间声明 |
| **CLI** | `covenant check` 只校验 | 新增/复用 `covenant brief --json` 输出词表投影（E3）；`covenant new`（v1） |
| **agent patch** | 手写 add op | 写前调 `create()`/`fromPatchOp()`，findings 非空则拒绝 |
| **导入/迁移** | 无 | 旧文档 kind 映射经 `describe()` 校验 |
| **Chorus bridge** | 只带 kind/id | 记录带命名空间身份 + projection 分类（E2） |

**迁移路径（不破坏现有）**：工厂是**新增**纯函数库，先被 viewer 表单调用；render 与 gate 暂不改；`covenant check` 不变。等工厂稳定后再逐步收编 render 样式与 gate 校验。

## 6. 与"图不分种类"的关系

- 工厂**不感知图的种类**：`create(kind)` 在任何图里产出的元素形状一致（同一命名空间）；
- 图（view）只决定"显示哪些元素 + 布局 + 层级"；视图级样式覆盖（如高亮）不进工厂；
- 因此新增"一种图" = 不加命名空间、不改工厂，只加一个 view（这正是"图不分种类"的收益）。

## 7. v0 范围

**做**：`list/describe/create/validate/fromPatchOp` 纯函数库；viewer 创建表单迁移到工厂；CLI `brief` 词表投影；正反例测试（未知 kind、缺必填、默认值填充、词表一致、agent 可读）。

**不做**（v1）：schema 扩展（`shape`/`projection` 字段进命名空间文件）；render 样式收编；命名空间加载器/分发；图样式模板。

## 8. 验收

| # | 判据 |
|---|---|
| F1 | `create("服务","订单服务")` 返回带默认 tech/形状的合法 ElementDef |
| F2 | 未知 kind / 缺必填 → 返回 findings 且不产出元素 |
| F3 | viewer 创建表单下拉 == `list()`（同一来源） |
| F4 | `covenant brief --json` 含 kinds + required + shape，agent 可直接读（E3） |
| F5 | 同输入同输出（确定性；可进 golden/剧本） |
| F6 | 现有 `pnpm test` / golden / check 全绿（新增库不改现有行为） |

## 9. 待用户确认

1. 工厂库落点：扩展 `packages/profile`（推荐，语义最近）还是新包 `packages/factory`？
2. v0 是否先只接 viewer 创建表单（最小闭环），CLI/agent 接口下一批？
3. `shape` 在 v0 由 render `THEME` 提供（不改 schema）——是否接受这个过渡？
