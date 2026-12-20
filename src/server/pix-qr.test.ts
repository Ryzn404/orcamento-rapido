import { describe, expect, it } from "vitest";
import { buildStaticPixPayload } from "@/domain/pix/br-code";
import { pixQrDataUrl, pixQrSvg } from "./pix-qr";

describe("pixQrSvg", () => {
  it("renders the payload as a standalone SVG", async () => {
    const payload = buildStaticPixPayload({
      key: "123e4567-e12b-12d1-a456-426655440000",
      merchantName: "Elétrica Duarte",
      merchantCity: "São Paulo",
      amountCents: 4590,
      txid: "ORC000042",
    });
    const svg = await pixQrSvg(payload);
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg).toContain('viewBox="0 0 ');
    expect(svg).not.toContain("<script");
  });
});

describe("pixQrDataUrl", () => {
  it("wraps the SVG in a base64 data URL for an <img>", async () => {
    const url = await pixQrDataUrl("00020126");
    expect(url.startsWith("data:image/svg+xml;base64,")).toBe(true);
    const svg = Buffer.from(url.slice("data:image/svg+xml;base64,".length), "base64").toString("utf8");
    expect(svg).toBe(await pixQrSvg("00020126"));
  });
});
