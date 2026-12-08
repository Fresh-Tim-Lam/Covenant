/**
 * review findings → gate 镜像码（原子模型 A 批字段补丁校验专用）。
 *
 * validate 的 L2/L3 finding 语义已对齐，gate 只需换 `gate/` 前缀镜像（同码同义）：
 *   label/position → gate/label-position；kernel/dangling-ref → gate/dangling-ref …
 * 例外：relation/contact-routing 在 validate 里对旧文档只是 warning，但补丁新引入时必须拒绝。
 */
import type { Finding } from "@covenant/core";

export const GATE_FILE = "patch.json";

/** validate 错误码 → gate 镜像码（未列出的按 gate/<code 连字符化> 兜底） */
const MIRROR: Record<string, string> = {
  "kernel/dangling-ref": "gate/dangling-ref",
  "kernel/duplicate-id": "gate/duplicate-id",
  "label/anchor-invalid": "gate/label-anchor-invalid",
  "label/position": "gate/label-position",
  "label/offset": "gate/label-offset",
  "frame/parent-cycle": "gate/frame-parent-cycle",
  "frame/overlap-self": "gate/frame-overlap-self",
  "frame/axis-kind": "gate/frame-axis-kind",
  "frame/order-members": "gate/frame-order-members",
  "frame/order-duplicate": "gate/frame-order-duplicate",
  "frame/order-axis": "gate/frame-order-axis",
  "relation/contact-endpoint": "gate/relation-contact-endpoint",
  "relation/contact-routing": "gate/relation-contact-routing",
};

export function atomFinding(
  code: string,
  message: string,
  fixHint?: string,
  severity: "error" | "warning" = "error",
): Finding {
  return { code, level: "L4", severity, message, fixHint };
}

export const keyOf = (f: Finding): string =>
  [f.code, f.severity, f.elementId ?? "", f.message].join("\u0000");

/** validate finding → gate 镜像 finding（contact-routing 一律升级为 error） */
export function mirrored(f: Finding): Finding {
  const code = MIRROR[f.code] ?? `gate/${f.code.replace(/\//g, "-")}`;
  const severity = f.code === "relation/contact-routing" ? "error" : f.severity;
  return {
    code,
    level: "L4",
    severity,
    message: `补丁将导致 ${f.message}`,
    elementId: f.elementId,
    path: GATE_FILE,
    fixHint: f.fixHint,
  };
}
