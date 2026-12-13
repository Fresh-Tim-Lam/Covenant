/** Table 容器骨架：P1 只暴露类型与渲染占位，M1 行为在 P3 移植。 */
export interface TableSpec {
  title: string;
  row_sizes: number[];
  col_sizes: number[];
  cells: Array<{ row_index: number; col_index: number; text: { text: string }; row_span?: number; col_span?: number }>;
}
export interface ContainerStub {
  kind: "table";
  rows: number;
  cols: number;
  title: string;
  rowsWithSpan: number[];
  cells: number;
}
export function tableStub(table: TableSpec): ContainerStub {
  return {
    kind: "table",
    rows: table.row_sizes.length,
    cols: table.col_sizes.length,
    title: table.title || "table",
    rowsWithSpan: table.cells.filter((c) => (c.row_span ?? 1) > 1).map((c) => c.row_index),
    cells: table.cells.length,
  };
}
export function emptyTable(rows = 2, cols = 2): TableSpec {
  return { title: "", row_sizes: Array.from({ length: rows }, () => 40), col_sizes: Array.from({ length: cols }, () => 100), cells: [] };
}
