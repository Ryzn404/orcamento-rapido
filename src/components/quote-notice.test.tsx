// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { buildQuoteView } from "@/server/quote-view";
import { quoteFixture } from "@/test/quote-fixture";
import { QuoteNotice } from "./quote-notice";

afterEach(cleanup);

const NOW = new Date("2026-12-19T15:00:00Z");
const notice = (overrides: Parameters<typeof quoteFixture>[0]) =>
  render(<QuoteNotice view={buildQuoteView(quoteFixture(overrides), NOW, "https://app.example")} />).container.textContent;

describe("QuoteNotice", () => {
  const approved = { status: "approved", approvedAt: NOW, approvedByName: "Ana Souza" } as const;

  it.each([
    [{}, "Aprovado por Ana Souza. Quando receber o sinal, marque o orçamento como pago."],
    [{ depositCents: 0 }, "Aprovado por Ana Souza. Quando receber o pagamento, marque o orçamento como pago."],
    [{ depositCents: 0, totalCents: 0 }, "Aprovado por Ana Souza."],
  ])("approved: says what to wait for (%o)", (values, text) => {
    expect(notice({ ...approved, ...values })).toBe(text);
  });

  it("shows what the client asked to change and when the quote expired", () => {
    expect(notice({ status: "changes_requested", changesRequestedAt: NOW, changesRequestMessage: "Trocar a tomada" })).toContain("Trocar a tomada");
    cleanup();
    expect(notice({ status: "sent", expiresAt: new Date("2026-12-10T02:59:59.999Z") })).toContain("expirou em 09/12/2026");
  });

  it("has nothing to say about a draft or a quote that waits for the client", () => {
    expect(notice({ status: "draft", sentAt: null, expiresAt: null })).toBe("");
    expect(notice({ status: "sent" })).toBe("");
    expect(screen.queryByRole("status")).toBeNull();
  });
});
