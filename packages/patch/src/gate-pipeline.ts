/**
 * gate 的统一"合成 doc + validate 差集"管线（task-34 / task-54 共用）。
 *
 * 流程：
 *   1. 先把补丁里的上下文结构 op（元素/关系增删）应用到 working doc ——
 *      避免"同一补丁里新建元素/关系、再被 frame.members / label.attach 引用"被误报悬空；
 *   2. 按顺序把原子字段 op 与编辑 op 应用到同一份 working doc（多 op 累积，axis+order 不误报）；
 *   3. 对 working doc 跑 validateL2/validateL3，与补丁前 findings 做差集，
 *      只报新引入且 elementId 属于"被本补丁改动的对象"的项，并镜像为 gate/* 错误码。
 *
 * 这样跨对象规则完全复用 validate，不在 patch 侧复制。
 */
import type { CovenantDoc, Finding } from "@covenant/core";
import { validateL2, validateL3 } from "@covenant/validate";
import { applyAtomOp, isAtomOp } from "./gate-atoms";
import { applyEditOp, isEditOp } from "./gate-edit";
import { GATE_FILE, keyOf, mirrored } from "./gate-mirror";
import { ELEMENT_PATH, RELATION_PATH } from "./parse";
import type { PatchOp } from "./parse";

/** 该 op 是否由原子/编辑校验分支负责（gate.ts 的兜底 gate/op 分支据此放行） */
export function isGateOp(op: PatchOp): boolean {
  return isAtomOp(op) || isEditOp(op);
}

/** 上下文 op：只改 working doc，供同一补丁内后续 op 的引用校验使用（本身 findings 由 gate.ts 通用分支负责） */
function applyContextOp(working: CovenantDoc, op: PatchOp): void {
  const path = op.path ?? "";
  if (op.op === "add" && path === "/elements/-") {
    const value = op.value as Record<string, unknown> | null;
    if (value && typeof value === "object" && typeof value.id === "string") {
      working.elements = [...(working.elements ?? []), value as never];
    }
    return;
  }
  if (op.op === "add" && path === "/relations/-") {
    const value = op.value as Record<string, unknown> | null;
    if (value && typeof value === "object" && typeof value.id === "string") {
      working.relations = [...(working.relations ?? []), value as never];
    }
    return;
  }
  const elementMatch = ELEMENT_PATH.exec(path);
  if (op.op === "remove" && elementMatch) {
    working.elements = (working.elements ?? []).filter((e) => e.id !== elementMatch[1]);
    return;
  }
  const relationMatch = RELATION_PATH.exec(path);
  if (op.op === "remove" && relationMatch) {
    working.relations = (working.relations ?? []).filter((r) => r.id !== relationMatch[1]);
  }
}

/**
 * 原子/编辑字段 op 的统一校验入口。返回 gate findings（空数组 = 放行）；
 * 非原子/编辑 op 不在此处理（由 gate.ts 的通用分支负责）。
 */
export function gateOps(doc: CovenantDoc, ops: PatchOp[]): Finding[] {
  const candidates = (ops ?? []).filter(isGateOp);
  if (candidates.length === 0) return [];

  const working = structuredClone(doc);
  const touched = new Set<string>();
  const out: Finding[] = [];

  for (const op of ops ?? []) applyContextOp(working, op);
  for (const op of candidates) {
    if (isAtomOp(op)) applyAtomOp(working, op, touched, out);
    else applyEditOp(working, op, touched, out);
  }

  const baseline = new Set(
    [...validateL2(doc, GATE_FILE), ...validateL3(doc, GATE_FILE)].map(keyOf),
  );
  const after = [...validateL2(working, GATE_FILE), ...validateL3(working, GATE_FILE)];
  const seen = new Set(out.map(keyOf));
  for (const f of after) {
    if (!f.elementId || !touched.has(f.elementId)) continue;
    if (baseline.has(keyOf(f))) continue;
    const mapped = mirrored(f);
    const key = keyOf(mapped);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(mapped);
  }
  return out;
}
