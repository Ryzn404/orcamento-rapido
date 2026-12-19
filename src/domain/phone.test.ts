import { describe, expect, test } from "vitest";
import { formatPhone, normalizeBrazilianPhone, quoteWhatsappMessage, whatsappLink } from "./phone";

describe("normalizeBrazilianPhone", () => {
  test("accepts common ways of typing a mobile number", () => {
    for (const raw of ["(11) 98765-4321", "+55 11 98765-4321", "11987654321", "5511987654321"]) {
      expect(normalizeBrazilianPhone(raw), raw).toBe("5511987654321");
    }
  });

  test("accepts landlines", () => {
    expect(normalizeBrazilianPhone("(11) 3333-4444")).toBe("551133334444");
  });

  test("rejects numbers that are too short, too long or without a valid DDD", () => {
    expect(normalizeBrazilianPhone("123")).toBeNull();
    expect(normalizeBrazilianPhone("(01) 98765-4321")).toBeNull();
    expect(normalizeBrazilianPhone("119876543210000")).toBeNull();
    expect(normalizeBrazilianPhone("(11) 88765-43210")).toBeNull(); // 11 digits must start with 9
  });
});

describe("formatPhone", () => {
  test("formats mobile and landline numbers", () => {
    expect(formatPhone("5511987654321")).toBe("(11) 98765-4321");
    expect(formatPhone("551133334444")).toBe("(11) 3333-4444");
  });
});

describe("whatsappLink", () => {
  test("builds a wa.me link with the message url-encoded", () => {
    expect(whatsappLink("5511987654321", "Olá, tudo bem?")).toBe(
      "https://wa.me/5511987654321?text=Ol%C3%A1%2C%20tudo%20bem%3F",
    );
  });
});

describe("quoteWhatsappMessage", () => {
  test("includes client, provider, number, total, validity and link", () => {
    const message = quoteWhatsappMessage({
      clientName: "Carla",
      businessName: "Elétrica Duarte",
      quoteNumber: "0042",
      totalCents: 123456,
      validUntil: new Date("2027-01-04T02:59:59.999Z"),
      url: "https://exemplo.test/o/abc",
    });
    expect(message).toBe(
      "Olá, Carla! Aqui é da Elétrica Duarte. Segue o orçamento nº 0042, no valor de R$\u00a01.234,56, válido até 03/01/2027: https://exemplo.test/o/abc",
    );
  });

  test("omits the validity when there is none", () => {
    const message = quoteWhatsappMessage({
      clientName: "Carla",
      businessName: "Elétrica Duarte",
      quoteNumber: "0042",
      totalCents: 1000,
      validUntil: null,
      url: "https://exemplo.test/o/abc",
    });
    expect(message).not.toContain("válido");
  });
});
