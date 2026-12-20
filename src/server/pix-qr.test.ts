import { describe, expect, it } from "vitest";
import { buildStaticPixPayload } from "@/domain/pix/br-code";
import { pixQrSvg } from "./pix-qr";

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
