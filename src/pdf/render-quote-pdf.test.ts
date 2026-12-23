import { describe, expect, it } from "vitest";
import { buildQuoteView } from "@/server/quote-view";
import { pdfPages } from "@/test/pdf-text";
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

describe("layout of the PDF", () => {
  const item = quoteFixture().items[0];
  const itemsOf = (count: number) => Array.from({ length: count }, (_, i) => ({ ...item, id: `i${i}`, position: i }));
  const pagesOf = async (overrides: Parameters<typeof quoteFixture>[0]) =>
    pdfPages(await renderQuotePdf(buildQuoteView(quoteFixture(overrides), NOW, APP)));

  it("continues long terms on the next page instead of losing them", async () => {
    const terms = Array.from({ length: 60 }, (_, i) => `Cláusula ${i + 1}: garantia de 90 dias.`).join("\n");
    const pages = await pagesOf({ terms });
    expect(pages).toHaveLength(2);
    expect(pages[0]).toContain("Cláusula 1: garantia de 90 dias.");
    expect(pages[1]).toContain("Cláusula 60: garantia de 90 dias.");
  });

  it("uses normal line spacing in the terms, so 18 lines fit under a short quote", async () => {
    const terms = Array.from({ length: 18 }, (_, i) => `Linha ${i + 1}`).join("\n");
    expect(await pagesOf({ terms })).toHaveLength(1);
  });

  it("does not repeat the table header on a page that only has the totals", async () => {
    let second: string[] = [];
    for (let count = 15; count < 40 && !second.includes("Subtotal"); count++) {
      second = (await pagesOf({ items: itemsOf(count), terms: "" }))[1] ?? [];
    }
    expect(second).toContain("Subtotal");
    expect(second).not.toContain(item.description);
    expect(second).not.toContain("Descrição");
  });

  it("breaks lines between words, not inside them", async () => {
    const description = "Manutenção preventiva do quadro de distribuição com substituição dos disjuntores e identificação dos circuitos";
    const [page] = await pagesOf({ items: [{ ...item, description }] });
    expect(page.join(" ").replace(/\s+/g, " ")).toContain(description);
  });

  it("invites to approve online only while the quote can be approved", async () => {
    const [sent] = await pagesOf({});
    expect(sent).toContain("Veja e aprove online");
    for (const overrides of [
      { status: "changes_requested", changesRequestedAt: NOW, changesRequestMessage: "Trocar a tomada" },
      { status: "sent", expiresAt: new Date("2026-12-10T02:59:59.999Z") },
    ] as const) {
      const [page] = await pagesOf(overrides);
      expect(page).toContain("Veja o orçamento online");
      expect(page).not.toContain("Veja e aprove online");
    }
  });

  it("writes one day of validity in the singular", async () => {
    const [page] = await pagesOf({ status: "draft", sentAt: null, expiresAt: null, validityDays: 1 });
    expect(page).toContain("Validade de 1 dia a partir do envio");
  });

  it("writes symbols and emoji typed by the user as readable text", async () => {
    const [page] = await pagesOf({ items: [{ ...item, description: "Disjuntor ≥ 10A → cozinha ✅" }], terms: "Prazo ≤ 5 dias" });
    expect(page).toContain("Disjuntor >= 10A -> cozinha");
    expect(page).toContain("Prazo <= 5 dias");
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
