import { describe, expect, it } from "vitest";
import { parseEmv } from "@/domain/pix/br-code";
import type { QuoteWithRelations } from "@/server/repositories/quotes";
import { buildQuoteView, initialsOf } from "./quote-view";

const NOW = new Date("2026-12-19T15:00:00Z");
const APP = "https://app.example";
const PIX_KEY = "123e4567-e12b-12d1-a456-426655440000";

function fixture(overrides: Partial<QuoteWithRelations> = {}): QuoteWithRelations {
  const created = new Date("2026-12-18T12:00:00Z");
  return {
    id: "q1",
    userId: "u1",
    number: 42,
    clientId: "c1",
    publicToken: "tok123",
    status: "sent",
    discountType: "percent",
    discountValue: 1000,
    validityDays: 15,
    depositPercent: 30,
    terms: "Restante na conclusão do serviço.",
    subtotalCents: 17000,
    discountCents: 1700,
    totalCents: 15300,
    depositCents: 4590,
    createdAt: created,
    updatedAt: created,
    sentAt: new Date("2026-12-18T12:05:00Z"),
    expiresAt: new Date("2027-01-03T02:59:59.999Z"),
    viewedAt: null,
    approvedAt: null,
    approvedByName: null,
    changesRequestedAt: null,
    changesRequestMessage: null,
    paidAt: null,
    items: [
      {
        id: "i1",
        quoteId: "q1",
        position: 0,
        serviceId: "s1",
        description: "Instalação de tomada",
        unit: "ponto",
        quantityMilli: 2000,
        unitPriceCents: 8500,
        totalCents: 17000,
      },
      {
        id: "i2",
        quoteId: "q1",
        position: 1,
        serviceId: null,
        description: "Passagem de fiação",
        unit: "metro",
        quantityMilli: 12500,
        unitPriceCents: 0,
        totalCents: 0,
      },
    ],
    client: { id: "c1", userId: "u1", name: "Ana Souza", whatsapp: "5511987654321", email: null, createdAt: created },
    profile: {
      userId: "u1",
      businessName: "Elétrica Duarte",
      document: "12ABC34501DE35",
      documentType: "cnpj",
      phone: "5511900001234",
      city: "São Paulo",
      pixKeyType: "evp",
      pixKey: PIX_KEY,
      logoDataUrl: null,
      nextQuoteNumber: 43,
      createdAt: created,
      updatedAt: created,
    },
    ...overrides,
  };
}

describe("buildQuoteView", () => {
  it("pads the quote number and builds the public URL without a double slash", () => {
    const view = buildQuoteView(fixture(), NOW, "https://app.example/");
    expect(view.numberLabel).toBe("0042");
    expect(view.publicUrl).toBe("https://app.example/o/tok123");
  });

  it("uses the effective status, so an old sent quote shows as expired and stays editable", () => {
    const view = buildQuoteView(fixture({ expiresAt: new Date("2026-12-10T02:59:59.999Z") }), NOW, APP);
    expect(view.status).toBe("expired");
    expect(view.statusLabel).toBe("Expirado");
    expect(view.canEdit).toBe(true);
  });

  it("locks approved quotes for editing", () => {
    const view = buildQuoteView(fixture({ status: "approved", approvedAt: NOW, approvedByName: "Ana Souza" }), NOW, APP);
    expect(view.canEdit).toBe(false);
  });

  it("formats provider, client and items for display", () => {
    const view = buildQuoteView(fixture(), NOW, APP);
    expect(view.provider.initials).toBe("ED");
    expect(view.provider.documentLabel).toBe("CNPJ 12.ABC.345/01DE-35");
    expect(view.provider.phoneLabel).toBe("(11) 90000-1234");
    expect(view.client.whatsappLabel).toBe("(11) 98765-4321");
    expect(view.items.map((item) => item.quantityLabel)).toEqual(["2", "12,5"]);
    expect(view.items[0]).toMatchObject({ description: "Instalação de tomada", unit: "ponto", unitPriceCents: 8500, totalCents: 17000 });
    expect(view.discountLabel).toBe("Desconto (10%)");
  });

  it("links the client's WhatsApp with the quote message and the public link", () => {
    const url = buildQuoteView(fixture(), NOW, APP).clientWhatsappUrl;
    expect(url?.startsWith("https://wa.me/5511987654321?text=")).toBe(true);
    const text = decodeURIComponent(url!.split("text=")[1]);
    expect(text).toContain("0042");
    expect(text).toContain("https://app.example/o/tok123");
  });

  it("has no client WhatsApp link when the client has no number", () => {
    const base = fixture();
    const view = buildQuoteView({ ...base, client: { ...base.client, whatsapp: null } }, NOW, APP);
    expect(view.clientWhatsappUrl).toBeNull();
  });

  it("links the provider's WhatsApp for the client", () => {
    const url = buildQuoteView(fixture(), NOW, APP).provider.whatsappUrl;
    expect(url.startsWith("https://wa.me/5511900001234?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toContain("0042");
  });

  it("offers the deposit Pix after approval, with the deposit amount, key and txid", () => {
    const view = buildQuoteView(fixture({ status: "approved", approvedAt: NOW, approvedByName: "Ana Souza" }), NOW, APP);
    expect(view.depositPix?.amountCents).toBe(4590);
    const fields = parseEmv(view.depositPix!.payload);
    expect(fields.get("54")).toBe("45.90");
    expect(fields.get("59")).toBe("Eletrica Duarte");
    expect(fields.get("60")).toBe("Sao Paulo");
    expect(parseEmv(fields.get("26")!).get("01")).toBe(PIX_KEY);
    expect(parseEmv(fields.get("62")!).get("05")).toBe("ORC000042");
  });

  it("offers no Pix before approval, after payment or without a deposit", () => {
    for (const status of ["draft", "sent", "viewed", "changes_requested", "paid"] as const) {
      expect(buildQuoteView(fixture({ status }), NOW, APP).depositPix).toBeNull();
    }
    const noDeposit = fixture({ status: "approved", approvedAt: NOW, depositPercent: 0, depositCents: 0 });
    expect(buildQuoteView(noDeposit, NOW, APP).depositPix).toBeNull();
  });

  it("names the discount by type and omits it when there is none", () => {
    const amount = fixture({ discountType: "amount", discountValue: 1000, discountCents: 1000 });
    expect(buildQuoteView(amount, NOW, APP).discountLabel).toBe("Desconto");
    const none = fixture({ discountType: null, discountValue: 0, discountCents: 0 });
    expect(buildQuoteView(none, NOW, APP).discountLabel).toBeNull();
  });
});

describe("initialsOf", () => {
  it("takes the first and last words, skipping Portuguese particles", () => {
    expect(initialsOf("Elétrica Duarte")).toBe("ED");
    expect(initialsOf("José da Silva")).toBe("JS");
    expect(initialsOf("  marina  ")).toBe("M");
    expect(initialsOf("")).toBe("?");
  });
});
