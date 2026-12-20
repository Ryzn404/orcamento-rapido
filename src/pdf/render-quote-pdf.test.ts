import { describe, expect, it } from "vitest";
import { buildQuoteView } from "@/server/quote-view";
import { quoteFixture } from "@/test/quote-fixture";
import { pdfResponse, quotePdfFilename, renderQuotePdf } from "./render-quote-pdf";

const NOW = new Date("2026-12-19T15:00:00Z");
const APP = "https://app.example";
// 1×1 transparent PNG
const LOGO =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=";

function isPdf(buffer: Buffer): boolean {
  return buffer.subarray(0, 5).toString("latin1") === "%PDF-";
}

describe("renderQuotePdf", () => {
  it("renders a sent quote as a PDF of more than 1 KB", async () => {
    const pdf = await renderQuotePdf(buildQuoteView(quoteFixture(), NOW, APP));
    expect(Buffer.isBuffer(pdf)).toBe(true);
    expect(isPdf(pdf)).toBe(true);
    expect(pdf.length).toBeGreaterThan(1024);
  });

  it("renders a draft without discount and an approved quote with the provider logo", async () => {
    const draft = quoteFixture({ status: "draft", sentAt: null, expiresAt: null, discountType: null, discountValue: 0, discountCents: 0 });
    expect(isPdf(await renderQuotePdf(buildQuoteView(draft, NOW, APP)))).toBe(true);

    const base = quoteFixture();
    const approved = quoteFixture({
      status: "approved",
      approvedAt: NOW,
      approvedByName: "Ana Souza",
      profile: { ...base.profile, logoDataUrl: LOGO },
    });
    expect(isPdf(await renderQuotePdf(buildQuoteView(approved, NOW, APP)))).toBe(true);
  });
});

describe("quotePdfFilename", () => {
  it("names the file after the padded quote number", () => {
    expect(quotePdfFilename("0042")).toBe("orcamento-0042.pdf");
  });
});

describe("pdfResponse", () => {
  it("sends the PDF as a private, non-indexed attachment", async () => {
    const response = pdfResponse(Buffer.from("%PDF-1.3 test"), "orcamento-0042.pdf");
    expect(response.headers.get("content-type")).toBe("application/pdf");
    expect(response.headers.get("content-disposition")).toBe('attachment; filename="orcamento-0042.pdf"');
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    expect(Buffer.from(await response.arrayBuffer()).toString("latin1")).toBe("%PDF-1.3 test");
  });
});
