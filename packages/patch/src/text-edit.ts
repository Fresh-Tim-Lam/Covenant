/**
 * 补丁扩展 op 的文本级编辑（task-54）：元素 props / frame 新建·成员 / label 增删改·字段。
 *
 * 只做局部行编辑，保留块外注释与其他字节；不做合法性判断（gate 与 apply 复验负责）。
 * 返回 null = 当前文本形态不支持局部编辑（如块状 props），调用方必须拒绝补丁而不是静默跳过。
 * 复用 text.ts 的段落插入 helper；本文件不读写文件。
 */
import { insertUnderSection } from "./text";

const ITEM_ID = /^  - id:\s*"?([^"\s]+)"?\s*$/;
const SECTION_HEAD = /^[A-Za-z_]/;
const NESTED_INDENT = /^\s{6,}\S/;

interface Block {
  /** `  - id:` 行 */
  start: number;
  /** 插入位置（块尾，跳过尾部空行） */
  insertAt: number;
  /** 块结束（下一个条目/顶层键的行号，不含） */
  end: number;
}

/** 在 `section:` 段内定位某 id 的条目块；找不到返回 null */
function findItemBlock(lines: string[], section: string, id: string): Block | null {
  const secIdx = lines.findIndex((l) => new RegExp("^" + section + ":\\s*$").test(l));
  if (secIdx < 0) return null;
  let start = -1;
  for (let i = secIdx + 1; i < lines.length; i++) {
    const line = lines[i]!;
    if (SECTION_HEAD.test(line)) break;
    const m = ITEM_ID.exec(line);
    if (m?.[1] === id) {
      start = i;
      break;
    }
  }
  if (start < 0) return null;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    if (SECTION_HEAD.test(lines[i]!) || ITEM_ID.test(lines[i]!)) {
      end = i;
      break;
    }
  }
  let insertAt = end;
  while (insertAt > start + 1 && (lines[insertAt - 1] ?? "").trim() === "") insertAt--;
  return { start, insertAt, end };
}

/** 在块内找字段行；块内字段都是 4 空格缩进的 `field:` 行 */
function findFieldLine(lines: string[], block: Block, field: RegExp): number {
  for (let i = block.start + 1; i < block.end; i++) {
    if (field.test(lines[i]!)) return i;
  }
  return -1;
}

/** 判断字段是否为块状（下一行缩进 6+），块状暂不支持局部编辑（避免留下孤立子行） */
function isBlockStyle(lines: string[], index: number): boolean {
  return index + 1 < lines.length && NESTED_INDENT.test(lines[index + 1]!);
}

/** 把 `key: value` 追加或替换进块内某一层字段；返回 null 表示形态不支持 */
function setBlockLine(
  lines: string[],
  block: Block,
  field: RegExp,
  line: string,
): string | null {
  const idx = findFieldLine(lines, block, field);
  if (idx < 0) {
    lines.splice(block.insertAt, 0, line);
    return lines.join("\n");
  }
  if (isBlockStyle(lines, idx)) return null;
  lines[idx] = line;
  return lines.join("\n");
}

/** 顶层 flow map 的顶层逗号切分（尊重引号与嵌套括号） */
function splitTopLevel(inner: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let current = "";
  for (let i = 0; i < inner.length; i++) {
    const ch = inner[i]!;
    if (quote) {
      current += ch;
      if (ch === quote && inner[i - 1] !== "\\") quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      current += ch;
      continue;
    }
    if (ch === "{" || ch === "[") depth++;
    else if (ch === "}" || ch === "]") depth--;
    if (ch === "," && depth === 0) {
      parts.push(current);
      current = "";
      continue;
    }
    current += ch;
  }
  if (current.trim() !== "") parts.push(current);
  return parts.map((p) => p.trim()).filter((p) => p.length > 0);
}

/** 取 flow map entry 的 key（去掉引号） */
function entryKey(entry: string): string | null {
  const m = /^(?:"([^"]*)"|'([^']*)'|([^:\s]+))\s*:/.exec(entry);
  if (!m) return null;
  return m[1] ?? m[2] ?? m[3] ?? null;
}

function flowKey(key: string): string {
  return /^[A-Za-z_][A-Za-z0-9_.-]*$/.test(key) ? key : JSON.stringify(key);
}

/** 在 `{ k: v, ... }` flow map 中增/改一个 key；形态不支持返回 null */
function updateFlowMap(current: string, key: string, value: unknown): string | null {
  const trimmed = current.trim();
  const nextEntry = `${flowKey(key)}: ${JSON.stringify(value)}`;
  if (trimmed === "") return `{ ${nextEntry} }`;
  if (!trimmed.startsWith("{") || !trimmed.endsWith("}")) return null;
  const inner = trimmed.slice(1, -1).trim();
  const entries = inner === "" ? [] : splitTopLevel(inner);
  let found = false;
  const next = entries.map((entry) => {
    if (entryKey(entry) === key) {
      found = true;
      return nextEntry;
    }
    return entry;
  });
  if (!found) next.push(nextEntry);
  return `{ ${next.join(", ")} }`;
}

/** `replace /elements/<id>/props/<key>`：只在段内改 props，不动其他字段/注释 */
/** 元素顶层字段（name/summary/tech/kind）的局部文本编辑；块状写法明确拒绝。 */
/** 视图 pins 的局部文本编辑：view 块内 layout.pins flow-map 改/插；块状明确拒绝。 */
export function setViewPin(text: string, viewId: string, id: string, value: unknown): string | null {
  const lines = text.split(/\r?\n/);
  const block = findItemBlock(lines, "views", viewId);
  if (!block) return null;
  const layoutIdx = findFieldLine(lines, block, /^    layout:/);
  if (layoutIdx < 0) {
    lines.splice(block.insertAt, 0, `    layout: { pins: { ${id}: ${JSON.stringify(value)} } }`);
    return lines.join("\n");
  }
  if (isBlockStyle(lines, layoutIdx)) return null;
  const current = (lines[layoutIdx]!.match(/^    layout:\s*(.*)$/) ?? [])[1] ?? "";
  const pinsMatch = current.match(/pins:\s*\{[^}]*\}/);
  const pinsFlow = pinsMatch?.[0].replace(/^pins:\s*/, "") ?? "{ }";
  const updated = updateFlowMap(pinsFlow, id, value);
  if (updated === null) return null;
  const next = pinsMatch
    ? current.replace(/pins:\s*\{[^}]*\}/, `pins: ${updated}`)
    : `${current}, pins: { ${id}: ${JSON.stringify(value)} }`.replace(/^,\s*/, "");
  lines[layoutIdx] = `    layout: ${next}`;
  return lines.join("\n");
}
export function setElementField(text: string, id: string, field: string, value: unknown): string | null {
  const lines = text.split(/\r?\n/);
  const block = findItemBlock(lines, "elements", id);
  if (!block) return null;
  const fieldIdx = findFieldLine(lines, block, new RegExp(`^    ${field}:`));
  if (fieldIdx < 0) return null;
  if (isBlockStyle(lines, fieldIdx)) return null;
  lines[fieldIdx] = `    ${field}: ${JSON.stringify(value ?? "")}`;
  return lines.join("\n");
}
export function setElementProp(text: string, id: string, key: string, value: unknown): string | null {
  const lines = text.split(/\r?\n/);
  const block = findItemBlock(lines, "elements", id);
  if (!block) return null;
  const propsIdx = findFieldLine(lines, block, /^    props:/);
  if (propsIdx < 0) {
    lines.splice(block.insertAt, 0, `    props: ${JSON.stringify({ [key]: value })}`);
    return lines.join("\n");
  }
  if (isBlockStyle(lines, propsIdx)) return null;
  const current = (lines[propsIdx]!.match(/^    props:\s*(.*)$/) ?? [])[1] ?? "";
  const mapped = updateFlowMap(current, key, value);
  if (mapped === null) return null;
  lines[propsIdx] = `    props: ${mapped}`;
  return lines.join("\n");
}

const q = (v: unknown): string => JSON.stringify(v ?? "");

/** label 条目 YAML 块（与 text.ts 的 annotationYaml 同风格：保注释的文本插入） */
function labelYaml(value: Record<string, unknown>): string {
  const lines: string[] = [];
  lines.push(`  - id: ${String(value.id)}`);
  lines.push(`    text: ${q(value.text)}`);
  lines.push(`    attach: ${value.attach === null ? "null" : JSON.stringify(value.attach ?? null)}`);
  if (value.anchor !== undefined) lines.push(`    anchor: ${q(value.anchor)}`);
  if (value.offset !== undefined) lines.push(`    offset: ${JSON.stringify(value.offset)}`);
  if (value.x !== undefined) lines.push(`    x: ${String(value.x)}`);
  if (value.y !== undefined) lines.push(`    y: ${String(value.y)}`);
  return lines.join("\n");
}

/** `add /labels/-`：追加到 labels 段（段缺失/空数组时新建） */
export function appendLabels(text: string, values: Record<string, unknown>[]): string {
  if (values.length === 0) return text;
  return insertUnderSection(text, "labels", values.map(labelYaml).join("\n"));
}

/** `replace /labels/<id>`（整块）：替换目标 label 块，保留块外字节 */
export function replaceLabelBlock(text: string, id: string, value: Record<string, unknown>): string | null {
  const lines = text.split(/\r?\n/);
  const block = findItemBlock(lines, "labels", id);
  if (!block) return null;
  lines.splice(block.start, block.end - block.start, ...labelYaml(value).split("\n"));
  return lines.join("\n");
}

/** frame 条目 YAML 块：id/kind/name 必填，members/overlap/order 用 flow 数组 */
function frameYaml(value: Record<string, unknown>): string {
  const lines: string[] = [];
  lines.push(`  - id: ${String(value.id)}`);
  lines.push(`    kind: ${String(value.kind)}`);
  lines.push(`    name: ${q(value.name)}`);
  const members = Array.isArray(value.members) ? (value.members as string[]) : [];
  lines.push(`    members: [${members.join(", ")}]`);
  if (value.parent !== undefined) lines.push(`    parent: ${String(value.parent)}`);
  if (Array.isArray(value.overlap)) lines.push(`    overlap: [${(value.overlap as string[]).join(", ")}]`);
  if (value.axis !== undefined) lines.push(`    axis: ${String(value.axis)}`);
  if (Array.isArray(value.order)) lines.push(`    order: [${(value.order as string[]).join(", ")}]`);
  return lines.join("\n");
}

/** `add /frames/-`：追加到 frames 段（段缺失/空数组时新建） */
export function appendFrames(text: string, values: Record<string, unknown>[]): string {
  if (values.length === 0) return text;
  return insertUnderSection(text, "frames", values.map(frameYaml).join("\n"));
}

/** `replace /frames/<id>/members`：只改 members 一行 */
export function setFrameMembers(text: string, id: string, members: string[]): string | null {
  const lines = text.split(/\r?\n/);
  const block = findItemBlock(lines, "frames", id);
  if (!block) return null;
  return setBlockLine(lines, block, /^    members:/, `    members: [${members.join(", ")}]`);
}

function labelFieldValue(field: string, value: unknown): string {
  if (field === "text") return q(value);
  if (field === "attach") return value === null ? "null" : JSON.stringify(value);
  if (field === "anchor") return q(value);
  if (field === "offset") return JSON.stringify(value);
  return String(value);
}

/** `replace /labels/<id>/<field>`：只改字段一行（块状 attach/offset 暂不支持） */
export function setLabelField(text: string, id: string, field: string, value: unknown): string | null {
  const lines = text.split(/\r?\n/);
  const block = findItemBlock(lines, "labels", id);
  if (!block) return null;
  return setBlockLine(
    lines,
    block,
    new RegExp("^    " + field + ":"),
    `    ${field}: ${labelFieldValue(field, value)}`,
  );
}
