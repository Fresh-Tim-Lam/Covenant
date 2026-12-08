/**
 * 依赖/调用图：代码级影响面与分层违规。
 * 权威定义见 docs/design/profiles-catalog-v0.md §10。
 */
import type { ProfileDef, ProfileRuleFinding } from "./types";
import { findCycle } from "./cycle";

export const GRAPH: ProfileDef = {
  ref: "graph@1",
  elements: ["module", "package", "file", "function", "external"],
  relations: {
    imports: {
      from: ["module", "package", "file", "function"],
      to: ["module", "package", "file", "function", "external"],
    },
    calls: {
      from: ["module", "package", "file", "function"],
      to: ["module", "package", "file", "function", "external"],
    },
    "depends-on": {
      from: ["module", "package", "file", "function"],
      to: ["module", "package", "file", "function", "external"],
    },
  },
  requiredProps: {
    module: ["path"],
    package: ["path"],
    file: ["path"],
    function: ["path"],
    external: ["name"],
  },
  propEnums: {},
  rules: [
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      if ((ctx.doc as unknown as Record<string, unknown>)["x-allow-cycles"] === true) return out;
      const cycle = findCycle(
        ctx.relations
          .filter((r) => r.kind === "imports")
          .map((r) => ({ from: r.from.split(":")[0] ?? r.from, to: r.to.split(":")[0] ?? r.to })),
      );
      if (cycle) {
        out.push({
          code: "graph/cycle",
          severity: "warning",
          message: `imports 存在环：${cycle.join(" → ")}`,
          fixHint: "拆环，或在文档根部声明 x-allow-cycles: true",
        });
      }
      return out;
    },
  ],
};
