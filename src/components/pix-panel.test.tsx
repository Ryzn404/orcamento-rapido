// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { PixPanel } from "./pix-panel";

afterEach(cleanup);

describe("PixPanel", () => {
  it("shows amount, QR code with alt text, payload and copy button", () => {
    render(<PixPanel payload="000201PAYLOAD" amountCents={4590} qrSrc="data:image/svg+xml;base64,AAA" businessName="Elétrica Duarte" />);
    expect(screen.getByRole("heading", { name: "Pague o sinal com Pix" })).toBeTruthy();
    const img = screen.getByRole("img");
    expect(img.getAttribute("alt")).toMatch(/^QR Code Pix para pagar o sinal de R\$\s*45,90 a Elétrica Duarte$/);
    expect(img.getAttribute("src")).toBe("data:image/svg+xml;base64,AAA");
    expect(screen.getByText("000201PAYLOAD")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Copiar código Pix" })).toBeTruthy();
  });
});
