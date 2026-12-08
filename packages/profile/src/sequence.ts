/**
 * 序列图：一次交互中谁调谁、顺序、同步/异步。
 * 权威定义见 docs/design/profiles-catalog-v0.md §7。
 */
import type { ProfileDef, ProfileRuleFinding } from "./types";

export const SEQUENCE: ProfileDef = {
  ref: "sequence@1",
  elements: ["actor", "participant"],
  relations: {
    message: {
      from: ["actor", "participant"],
      to: ["actor", "participant"],
    },
    return: {
      from: ["actor", "participant"],
      to: ["actor", "participant"],
    },
  },
  requiredProps: {},
  propEnums: {},
  rules: [
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const partIds = new Set(
        ctx.elements.filter((e) => e.kind === "actor" || e.kind === "participant").map((e) => e.id),
      );
      for (const r of ctx.relations) {
        const from = r.from.split(":")[0] ?? r.from;
        const to = r.to.split(":")[0] ?? r.to;
        if (!partIds.has(from) || !partIds.has(to)) {
          out.push({
            code: "seq/endpoint",
            severity: "error",
            message: `${r.id} 的端点必须是 actor/participant（${from} → ${to}）`,
            elementId: r.id,
            fixHint: "补上参与者元素，或修正端点 id",
          });
        }
      }
      return out;
    },
    (ctx) => {
      const out: ProfileRuleFinding[] = [];
      const msgIndex = new Map<string, number>();
      ctx.relations.forEach((r, i) => {
        if (r.kind === "message") msgIndex.set(r.id, i);
      });
      const paired = new Set<string>();
      ctx.relations.forEach((r, i) => {
        if (r.kind !== "return") return;
        const replyTo = typeof r.props?.reply_to === "string" ? r.props.reply_to : "";
        if (!replyTo) {
          out.push({
            code: "seq/order",
            severity: "error",
            message: `${r.id}：return 必须用 props.reply_to 指向配对的消息`,
            elementId: r.id,
            fixHint: "加 props: { reply_to: r.<sync 消息 id> }",
          });
          return;
        }
        const idx = msgIndex.get(replyTo);
        if (idx === undefined) {
          out.push({
            code: "seq/order",
            severity: "error",
            message: `${r.id}：reply_to "${replyTo}" 不是本图的 message`,
            elementId: r.id,
          });
          return;
        }
        if (idx > i) {
          out.push({
            code: "seq/order",
            severity: "error",
            message: `${r.id}：return 出现在配对消息之前（顺序不一致）`,
            elementId: r.id,
          });
        }
        const sync = ctx.relations.find((x) => x.id === replyTo);
        const syncKind = typeof sync?.props?.kind === "string" ? sync.props.kind : "sync";
        if (syncKind === "sync") paired.add(replyTo);
        // 反向校验：reply 方向应是 sync 的反向
        if (sync && syncKind === "sync") {
          const sFrom = sync.from.split(":")[0] ?? sync.from;
          const sTo = sync.to.split(":")[0] ?? sync.to;
          const rFrom = r.from.split(":")[0] ?? r.from;
          const rTo = r.to.split(":")[0] ?? r.to;
          if (rFrom !== sTo || rTo !== sFrom) {
            out.push({
              code: "seq/reverse-return",
              severity: "error",
              message: `${r.id}：return 方向应与 ${replyTo} 相反（${sTo} → ${sFrom}）`,
              elementId: r.id,
            });
          }
        }
      });
      for (const r of ctx.relations) {
        if (r.kind !== "message") continue;
        const k = typeof r.props?.kind === "string" ? r.props.kind : "sync";
        if (k === "sync" && !paired.has(r.id)) {
          out.push({
            code: "seq/reply-pairing",
            severity: "warning",
            message: `${r.id} 是同步消息，但没有配对的 return`,
            elementId: r.id,
            fixHint: "补一条 return，或把 props.kind 改成 async",
          });
        }
      }
      return out;
    },
  ],
};
