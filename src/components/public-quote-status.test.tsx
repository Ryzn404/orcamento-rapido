// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { buildQuoteView } from "@/server/quote-view";
import { quoteFixture } from "@/test/quote-fixture";
import { PublicQuoteStatus } from "./public-quote-status";

vi.mock("@/server/actions/public-quote", () => ({ recordQuoteView: vi.fn(async () => undefined) }));

afterEach(cleanup);

const NOW = new Date("2026-12-19T15:00:00Z");
const noop = async () => ({});

function status(overrides: Parameters<typeof quoteFixture>[0], qrSrc: string | null = null) {
  const view = buildQuoteView(quoteFixture(overrides), NOW, "https://app.example");
  return <PublicQuoteStatus view={view} token="tok123" qrSrc={qrSrc} approve={noop} requestChanges={noop} />;
}
const renderStatus = (...args: Parameters<typeof status>) => render(status(...args));

describe("PublicQuoteStatus", () => {
  it("sent: offers approval and adjustment request", () => {
    renderStatus({ status: "sent" });
    expect(screen.getByRole("button", { name: "Aprovar orçamento" })).toBeTruthy();
    expect(screen.getByText("Pedir ajuste")).toBeTruthy();
  });

  it("approved with a deposit: shows the Pix panel", () => {
    renderStatus({ status: "approved", approvedAt: NOW, approvedByName: "Ana Souza" }, "data:image/svg+xml;base64,AAA");
    expect(screen.getByText(/Orçamento aprovado por Ana Souza em/)).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Pague o sinal com Pix" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Aprovar orçamento" })).toBeNull();
  });

  it("approved without a deposit: says the provider will get in touch", () => {
    renderStatus({ status: "approved", approvedAt: NOW, approvedByName: "Ana Souza", depositPercent: 0, depositCents: 0 });
    expect(screen.queryByText("Pague o sinal com Pix")).toBeNull();
    expect(screen.getByText(/vai entrar em contato para combinar o pagamento/)).toBeTruthy();
  });

  it("approved with a total of zero: does not talk about a payment", () => {
    renderStatus({ status: "approved", approvedAt: NOW, approvedByName: "Ana Souza", totalCents: 0, depositCents: 0 });
    expect(screen.queryByText(/pagamento/)).toBeNull();
    expect(screen.getByText("O prestador vai entrar em contato com você.")).toBeTruthy();
  });

  it("changes_requested: shows the message", () => {
    renderStatus({ status: "changes_requested", changesRequestedAt: NOW, changesRequestMessage: "Trocar a tomada" });
    expect(screen.getByText(/Você pediu um ajuste em/)).toBeTruthy();
    expect(screen.getByText("Trocar a tomada")).toBeTruthy();
    expect(screen.getByText(/revisar e reenviar/)).toBeTruthy();
  });

  it("expired: shows the expiry notice and WhatsApp link", () => {
    renderStatus({ status: "sent", expiresAt: new Date("2026-12-10T02:59:59.999Z") });
    expect(screen.getByText(/Este orçamento expirou em/)).toBeTruthy();
    expect(screen.getByRole("link", { name: /Falar com Elétrica Duarte no WhatsApp/ }).getAttribute("href")).toContain("wa.me");
    expect(screen.queryByRole("button", { name: "Aprovar orçamento" })).toBeNull();
  });

  it("takes the focus to the result when the answer replaces the forms", () => {
    const { rerender } = renderStatus({ status: "sent" });
    rerender(status({ status: "viewed" }));
    expect(document.activeElement).toBe(document.body);

    rerender(status({ status: "approved", approvedAt: NOW, approvedByName: "Ana Souza" }));
    expect(document.activeElement).toBe(screen.getByRole("region", { name: "Resposta ao orçamento" }));
    expect(document.activeElement?.textContent).toContain("Orçamento aprovado por Ana Souza");
  });

  it("does not take the focus when the page opens already answered", () => {
    renderStatus({ status: "paid", paidAt: NOW, approvedAt: NOW, approvedByName: "Ana Souza" });
    expect(document.activeElement).toBe(document.body);
  });

  it("paid: shows the confirmation", () => {
    renderStatus({ status: "paid", paidAt: NOW, approvedAt: NOW, approvedByName: "Ana Souza" });
    expect(screen.getByText(/Pagamento confirmado pelo prestador em/)).toBeTruthy();
  });
});
