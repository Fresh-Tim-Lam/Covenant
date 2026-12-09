/** M2 窗口配色/颜色记忆（W6/W12）：8 色板、400ms 复用、10s TTL。 */
import { COLOR_MEMO_MS, COLOR_TTL_MS, WINDOW_PALETTE } from "./geometry";

export interface ColorMemo {
  color: string;
  ts: number;
}

export function takeWindowColor(
  key: string,
  usedColors: string[],
  memo: Map<string, ColorMemo>,
  now: number,
): string {
  const hit = memo.get(key);
  if (hit) {
    if (now - hit.ts <= COLOR_MEMO_MS) return hit.color;
    if (now - hit.ts > COLOR_TTL_MS) memo.delete(key);
  }
  const used = new Set(usedColors);
  const free = WINDOW_PALETTE.find((c) => !used.has(c));
  return free ?? WINDOW_PALETTE[usedColors.length % WINDOW_PALETTE.length]!;
}
