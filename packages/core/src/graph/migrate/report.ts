/**
 * v0.1 → v0.2 迁移报告结构（PoC；`report` 与文档分离，旧 id 只出现在这里）。
 * 依据：graph-v0.2-spec §4/§5（迁移行）与 porting-architecture L2。
 */

export type ConflictKind = "node" | "container" | "annotation";

export interface MigrationConflict {
  /** 视图 id（几何冲突必有；其它冲突可为 "-"） */
  view: string;
  /** 文档 id（新 id 优先；无映射时用旧 id） */
  id: string;
  kind: ConflictKind;
  reason: string;
}

export interface MigrationSkipped {
  /** 旧文档路径（YAML 点路径，如 views[0].layout.engine） */
  path: string;
  reason: string;
}

export interface MigrationComment {
  file: string;
  /** 1-based 行号 */
  line: number;
  text: string;
}

export interface MigrationWarning {
  code: "migrate/layout-fallback" | "migrate/layout-partial" | "migrate/routing" | "migrate/legacy-field" | "migrate/pin-missing";
  message: string;
  id?: string;
}

export interface MigrationReport {
  from: "0.1";
  to: "0.2";
  /** 无注释/跳过/冲突时为 true（有恒 true 的语义守恒项单独用 counts 表达） */
  lossless: boolean;
  applied: string[];
  skipped: MigrationSkipped[];
  comments: MigrationComment[];
  conflicts: MigrationConflict[];
  warnings: MigrationWarning[];
  /** 旧 id → 新 id（旧 id 只进报告，不保留别名） */
  remaps: Record<string, string>;
}
