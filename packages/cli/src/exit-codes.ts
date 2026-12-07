/** CLI 退出码与 serve 哨兵（从 index.ts 移出，供命令子模块共享）。 */
export const EXIT_SERVE = -1;

export const EXIT = {
  OK: 0,
  ERROR: 1,
  WARNING_STRICT: 2,
  TOOL_FAILURE: 3,
  GATE_FAILURE: 4,
} as const;
