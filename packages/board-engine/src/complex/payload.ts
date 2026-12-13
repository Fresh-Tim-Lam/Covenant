/** Payload 容器骨架：图片/SVG 的归一化与安全清洗签名，完整 CSP 行为 P3。 */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const MAX_SVG_CODE = 200 * 1024;
export type PayloadKind = "image" | "svg";
export interface ImagePayload { url: string; fit: "contain" | "cover" | "fill" | "none"; alt?: string; natural?: { w: number; h: number } }
export interface SvgPayload { svg_code: string; fit: "contain" | "cover" | "fill" | "none" }
export interface PayloadStub { kind: PayloadKind; state: "empty" | "loading" | "ok" | "error" | "token"; bytes: number }
const IMAGE_URL = /^(https?:|data:image\/)/i;
export function normalizeImage(input: Partial<ImagePayload> | null | undefined): ImagePayload {
  const url = typeof input?.url === "string" && IMAGE_URL.test(input.url) ? input.url : "";
  const fit = ["contain", "cover", "fill", "none"].includes(input?.fit ?? "") ? input!.fit! : "contain";
  return { url, fit, alt: input?.alt ?? "", natural: input?.natural };
}
export function normalizeSvg(input: Partial<SvgPayload> | null | undefined): SvgPayload {
  const fit = ["contain", "cover", "fill", "none"].includes(input?.fit ?? "") ? input!.fit! : "contain";
  return { svg_code: (input?.svg_code ?? "").slice(0, MAX_SVG_CODE), fit };
}
export function payloadStub(kind: PayloadKind, value: Partial<ImagePayload & SvgPayload> = {}): PayloadStub {
  const bytes = kind === "image" ? (value.url ?? "").length : (value.svg_code ?? "").length;
  return { kind, state: bytes ? "ok" : "empty", bytes };
}
