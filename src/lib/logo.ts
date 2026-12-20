/** Logo upload rules: PNG or JPEG, up to 300 KB, checked by magic bytes (not by file name or MIME header). */
export const MAX_LOGO_BYTES = 300 * 1024;

const SIGNATURES: { mime: "image/png" | "image/jpeg"; bytes: number[] }[] = [
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47] },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
];

export type LogoResult = { ok: true; dataUrl: string } | { ok: false; error: string };

export function logoToDataUrl(bytes: Uint8Array): LogoResult {
  if (bytes.length > MAX_LOGO_BYTES) return { ok: false, error: "A logo pode ter no máximo 300 KB." };
  const match = SIGNATURES.find((s) => bytes.length >= s.bytes.length && s.bytes.every((b, i) => bytes[i] === b));
  if (!match) return { ok: false, error: "Use uma imagem PNG ou JPEG." };
  return { ok: true, dataUrl: `data:${match.mime};base64,${Buffer.from(bytes).toString("base64")}` };
}
