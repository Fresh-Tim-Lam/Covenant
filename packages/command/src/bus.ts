/**
 * 命令总线（架构 §4）：dispatch(command) / undo / redo / batch（内存栈，不持久化）。
 *
 * 命令只改 L1 场景；undo 用命令自身 `invert()` 走同一应用路径（不依赖外部历史格式）。
 * 批量事务 = 复合命令：一次 dispatch、一个 rev、一条撤销记录（架构 §4 批量行）。
 */
import type { Finding } from "../../core/src/types.js";
import type { GraphDoc } from "../../core/src/graph/index.js";
import type { BoardSceneData } from "../../board-engine/src/types.js";
import { fromDoc, toDoc } from "./adapter/graph-scene.js";
import { commandFinding, ERROR_CODES } from "./types.js";
import type { Actor, Command, CommandResult } from "./types.js";

export interface CommandBusOptions {
  baseDoc: GraphDoc;
  actor?: Actor;
  /** 初始场景（缺省由 baseDoc 适配得到） */
  scene?: BoardSceneData;
  maxHistory?: number;
}

interface HistoryEntry {
  label: string;
  command: Command;
}

function changedIds(before: BoardSceneData, after: BoardSceneData): string[] {
  const beforeJson = new Map(before.nodes.map((node) => [node.id, JSON.stringify(node)]));
  const afterJson = new Map(after.nodes.map((node) => [node.id, JSON.stringify(node)]));
  const changed = new Set<string>();
  for (const [id, json] of afterJson) if (beforeJson.get(id) !== json) changed.add(id);
  for (const id of beforeJson.keys()) if (!afterJson.has(id)) changed.add(id);
  const ordered = after.nodes.map((node) => node.id).filter((id) => changed.has(id));
  for (const id of changed) if (!afterJson.has(id)) ordered.push(id);
  return ordered;
}

export class CommandBus {
  readonly baseDoc: GraphDoc;
  private sceneData: BoardSceneData;
  private revData = 0;
  private undoStack: HistoryEntry[] = [];
  private redoStack: HistoryEntry[] = [];
  private readonly maxHistory: number;
  private readonly actor: Actor;
  private batchSeq = 0;

  constructor(options: CommandBusOptions) {
    this.baseDoc = options.baseDoc;
    this.sceneData = options.scene ?? fromDoc(options.baseDoc);
    this.actor = options.actor ?? "ui";
    this.maxHistory = options.maxHistory ?? 100;
  }

  get scene(): BoardSceneData {
    return this.sceneData;
  }
  get rev(): number {
    return this.revData;
  }
  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }
  get canRedo(): boolean {
    return this.redoStack.length > 0;
  }

  /** 派发单条命令：校验 docId/baseRev，应用、入撤销栈、rev+1 */
  dispatch(command: Command): CommandResult {
    return this.dispatchMany([command], command.summary);
  }

  /** 批量事务：一次 rev、一条撤销记录 */
  batch(commands: Command[], label = "batch"): CommandResult {
    if (commands.length === 0) {
      return { ok: true, rev: this.revData, scene: this.sceneData, findings: [], changed: [] };
    }
    return this.dispatchMany(commands, label);
  }

  undo(): CommandResult {
    const entry = this.undoStack.pop();
    if (!entry) return this.fail(ERROR_CODES.io, "没有可撤销的命令");
    const current = this.sceneData;
    let next: BoardSceneData;
    try {
      next = entry.command.invert().apply(current);
    } catch (error) {
      this.undoStack.push(entry);
      return this.fail(ERROR_CODES.io, `撤销失败：${(error as Error).message}`);
    }
    this.redoStack.push(entry);
    const changed = changedIds(current, next);
    this.sceneData = next;
    this.revData += 1;
    return { ok: true, rev: this.revData, scene: next, findings: [], changed };
  }

  redo(): CommandResult {
    const entry = this.redoStack.pop();
    if (!entry) return this.fail(ERROR_CODES.io, "没有可重做的命令");
    const current = this.sceneData;
    let next: BoardSceneData;
    try {
      next = entry.command.apply(current);
    } catch (error) {
      this.redoStack.push(entry);
      return this.fail(ERROR_CODES.io, `重做失败：${(error as Error).message}`);
    }
    this.pushUndo(entry);
    const changed = changedIds(current, next);
    this.revData += 1;
    this.sceneData = next;
    return { ok: true, rev: this.revData, scene: next, findings: [], changed };
  }

  /** 用当前场景 + base 文档重建 graph v0.2 文档（写回入口） */
  toDoc(): GraphDoc {
    return toDoc(this.sceneData, this.baseDoc);
  }

  /** 替换场景（写回成功 reload 后重置 rev 基准） */
  reset(scene: BoardSceneData, rev = 0): void {
    this.sceneData = scene;
    this.revData = rev;
    this.undoStack = [];
    this.redoStack = [];
  }

  private dispatchMany(commands: Command[], label: string): CommandResult {
    const badDoc = commands.find((command) => command.docId !== this.baseDoc.id);
    if (badDoc) return this.fail(ERROR_CODES.rev, `命令 docId ${badDoc.docId} 与总线文档 ${this.baseDoc.id} 不一致`);
    const stale = commands.find((command) => command.baseRev !== this.revData);
    if (stale) {
      return this.fail(ERROR_CODES.rev, `命令基于 rev ${stale.baseRev}，总线已是 rev ${this.revData}（先 reload）`);
    }
    const before = this.sceneData;
    let next = before;
    try {
      for (const command of commands) next = command.apply(next);
    } catch (error) {
      return this.fail(ERROR_CODES.io, `命令应用失败：${(error as Error).message}`);
    }
    const command = commands.length === 1 ? commands[0]! : this.composite(commands, label);
    this.pushUndo({ label, command });
    this.redoStack = [];
    const changed = changedIds(before, next);
    this.sceneData = next;
    this.revData += 1;
    return { ok: true, rev: this.revData, scene: next, findings: [], changed };
  }

  private pushUndo(entry: HistoryEntry): void {
    this.undoStack.push(entry);
    if (this.undoStack.length > this.maxHistory) this.undoStack.shift();
  }

  private composite(commands: Command[], label: string): Command {
    const first = commands[0]!;
    const ctx = { docId: first.docId, baseRev: first.baseRev, actor: this.actor };
    const applyAll = (scene: BoardSceneData): BoardSceneData =>
      commands.reduce((current, command) => command.apply(current), scene);
    const inverse: Command = {
      id: `cmd-batch-inverse-${(this.batchSeq += 1)}`,
      kind: "batch-inverse",
      ...ctx,
      summary: `undo ${label}`,
      apply: (scene) =>
        [...commands].reverse().reduce((current, command) => command.invert().apply(current), scene),
      invert: () => composite,
    };
    const composite: Command = {
      id: `cmd-batch-${this.batchSeq}`,
      kind: "batch",
      ...ctx,
      summary: label,
      apply: applyAll,
      invert: () => inverse,
    };
    return composite;
  }

  private fail(code: (typeof ERROR_CODES)[keyof typeof ERROR_CODES], message: string): CommandResult {
    const finding: Finding = commandFinding(code, message);
    return { ok: false, rev: this.revData, scene: this.sceneData, findings: [finding], changed: [] };
  }
}
