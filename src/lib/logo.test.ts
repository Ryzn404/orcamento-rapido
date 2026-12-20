import { describe, expect, it } from "vitest";
import { MAX_LOGO_BYTES, logoToDataUrl } from "./logo";

const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
const JPEG = [0xff, 0xd8, 0xff, 0xe0];
const bytes = (head: number[], total = 32) => Uint8Array.from({ length: total }, (_, i) => head[i] ?? 0);

describe("logoToDataUrl", () => {
  it("accepts a PNG and builds a data URL", () => {
    const result = logoToDataUrl(bytes(PNG));
    expect(result).toEqual({ ok: true, dataUrl: expect.stringMatching(/^data:image\/png;base64,/) });
  });

  it("accepts a JPEG", () => {
    const result = logoToDataUrl(bytes(JPEG));
    expect(result.ok && result.dataUrl.startsWith("data:image/jpeg;base64,")).toBe(true);
  });

  it("round-trips the bytes", () => {
    const input = bytes(PNG, 100);
    const result = logoToDataUrl(input);
    if (!result.ok) throw new Error("expected ok");
    const decoded = Buffer.from(result.dataUrl.split(",")[1], "base64");
    expect([...decoded]).toEqual([...input]);
  });

  it("rejects a file over 300 KB", () => {
    const result = logoToDataUrl(bytes(PNG, MAX_LOGO_BYTES + 1));
    expect(result).toEqual({ ok: false, error: "A logo pode ter no máximo 300 KB." });
  });

  it("accepts exactly 300 KB", () => {
    expect(logoToDataUrl(bytes(PNG, MAX_LOGO_BYTES)).ok).toBe(true);
  });

  it("rejects wrong magic bytes even if the name says png", () => {
    const result = logoToDataUrl(Uint8Array.from([0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0, 0]));
    expect(result).toEqual({ ok: false, error: "Use uma imagem PNG ou JPEG." });
  });

  it("rejects an empty file and a truncated header", () => {
    expect(logoToDataUrl(new Uint8Array()).ok).toBe(false);
    expect(logoToDataUrl(Uint8Array.from([0x89, 0x50])).ok).toBe(false);
  });
});
