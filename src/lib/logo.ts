/**
 * Logo upload rules: PNG or JPEG, up to 300 KB, checked by magic bytes (not by file name or MIME header).
 * Shared by the server and the browser, so no Node APIs here.
 */
export const MAX_LOGO_BYTES = 300 * 1024;
export const LOGO_TOO_BIG = "A logo pode ter no máximo 300 KB.";

const SIGNATURES: { mime: "image/png" | "image/jpeg"; bytes: number[] }[] = [
  { mime: "image/png", bytes: [0x89, 0x50, 0x4e, 0x47] },
  { mime: "image/jpeg", bytes: [0xff, 0xd8, 0xff] },
];

export type LogoResult = { ok: true; dataUrl: string } | { ok: false; error: string };

export function logoToDataUrl(bytes: Uint8Array): LogoResult {
  if (bytes.length > MAX_LOGO_BYTES) return { ok: false, error: LOGO_TOO_BIG };
  const match = SIGNATURES.find((s) => bytes.length >= s.bytes.length && s.bytes.every((b, i) => bytes[i] === b));
  if (!match) return { ok: false, error: "Use uma imagem PNG ou JPEG." };
  return { ok: true, dataUrl: `data:${match.mime};base64,${btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""))}` };
}

/**
 * What is wrong with a file just chosen in the browser, or null. Asking before the upload matters:
 * a request over 1 MB is refused by Next before the action can answer.
 */
export async function logoFileError(file: File): Promise<string | null> {
  if (file.size > MAX_LOGO_BYTES) return LOGO_TOO_BIG;
  const result = logoToDataUrl(new Uint8Array(await file.arrayBuffer()));
  if (!result.ok) return result.error;
  try {
    (await createImageBitmap(file)).close();
    return null;
  } catch {
    return "Não foi possível abrir esta imagem. Escolha outra.";
  }
}
