import { describe, expect, it } from "vitest";
import { monthRange } from "@/domain/dates";
import { isValidCnpj } from "@/domain/documents";
import { normalizeBrazilianPhone } from "@/domain/phone";
import { normalizePixKey } from "@/domain/pix-key";
import { calcQuoteTotals } from "@/domain/quote-calc";
import { effectiveStatus } from "@/domain/quote-status";
import { profileSchema } from "@/domain/schemas";
import { DEMO_EMAIL, DEMO_PASSWORD } from "@/lib/demo";
import { buildSeed } from "./seed-data";

const NOWS = [new Date("2026-12-19T15:00:00Z"), new Date("2027-03-01T03:30:00Z")];

describe.each(NOWS)("buildSeed(%s)", (now) => {
  const seed = buildSeed(now);

  it("uses the demo credentials", () => {
    expect(seed.owner.email).toBe(DEMO_EMAIL);
    expect(seed.owner.password).toBe(DEMO_PASSWORD);
  });

  it("has a valid provider profile", () => {
    expect(isValidCnpj(seed.profile.document)).toBe(true);
    expect(seed.profile.documentType).toBe("cnpj");
    expect(normalizePixKey("evp", seed.profile.pixKey).ok).toBe(true);
    expect(normalizeBrazilianPhone(seed.profile.phone)).toBe(seed.profile.phone);
    const { businessName, document, phone, city, pixKeyType, pixKey } = seed.profile;
    expect(profileSchema.safeParse({ businessName, document, phone, city, pixKeyType, pixKey }).success).toBe(true);
  });

  it("has 8 services and 6 clients with valid contacts", () => {
    expect(seed.services).toHaveLength(8);
    expect(seed.clients).toHaveLength(6);
    for (const client of seed.clients) {
      if (client.whatsapp) expect(normalizeBrazilianPhone(client.whatsapp)).toBe(client.whatsapp);
      if (client.email) expect(client.email.endsWith(".example")).toBe(true);
    }
    expect(seed.clients.some((c) => c.email === null)).toBe(true);
  });

  it("covers every status and has exactly one expired quote", () => {
    expect(seed.quotes).toHaveLength(9);
    const stored = new Set(seed.quotes.map((q) => q.status));
    for (const status of ["draft", "sent", "viewed", "approved", "changes_requested", "paid"] as const) {
      expect(stored.has(status)).toBe(true);
    }
    const expired = seed.quotes.filter((q) => effectiveStatus(q, now) === "expired");
    expect(expired).toHaveLength(1);
  });

  it("has approved and paid quotes approved inside the current month", () => {
    const { start, end } = monthRange(now);
    const inMonth = (status: string) =>
      seed.quotes.some(
        (q) => q.status === status && q.approvedAt && q.approvedAt >= start && q.approvedAt < end,
      );
    expect(inMonth("approved")).toBe(true);
    expect(inMonth("paid")).toBe(true);
  });

  it("keeps every date in the past and in lifecycle order", () => {
    for (const quote of seed.quotes) {
      const chain = [quote.createdAt, quote.sentAt, quote.viewedAt, quote.approvedAt, quote.paidAt].filter(
        (d): d is Date => d !== null,
      );
      for (const date of [...chain, quote.changesRequestedAt]) {
        if (date) expect(date.getTime()).toBeLessThanOrEqual(now.getTime());
      }
      for (let i = 1; i < chain.length; i++) {
        expect(chain[i - 1].getTime()).toBeLessThanOrEqual(chain[i].getTime());
      }
      if (quote.changesRequestedAt) expect(quote.changesRequestedAt.getTime()).toBeGreaterThanOrEqual(quote.sentAt!.getTime());
    }
  });

  it("stores totals equal to calcQuoteTotals", () => {
    for (const quote of seed.quotes) {
      const totals = calcQuoteTotals({
        items: quote.items,
        discount: quote.discount,
        depositPercent: quote.depositPercent,
      });
      expect(quote.totals).toEqual(totals);
    }
  });

  it("references existing clients and services", () => {
    for (const quote of seed.quotes) {
      expect(seed.clients[quote.clientIndex]).toBeDefined();
      for (const item of quote.items) {
        if (item.serviceIndex !== undefined) expect(seed.services[item.serviceIndex]).toBeDefined();
      }
    }
  });
});
