// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { markPaidAction, sendQuoteAction } from "@/server/actions/quotes";
import { buildQuoteView, quoteActionsView } from "@/server/quote-view";
import { quoteFixture } from "@/test/quote-fixture";
import { QuoteActions } from "./quote-actions";

vi.mock("@/server/actions/quotes", () => ({ deleteDraftAction: vi.fn(), markPaidAction: vi.fn(), sendQuoteAction: vi.fn() }));

afterEach(cleanup);

const NOW = new Date("2026-12-19T15:00:00Z");
const actions = (overrides: Parameters<typeof quoteFixture>[0]) => (
  <QuoteActions view={quoteActionsView(buildQuoteView(quoteFixture(overrides), NOW, "https://app.example"))} />
);

describe("QuoteActions", () => {
  it("keeps the confirmation, with the focus, after the new status replaces the buttons", async () => {
    const user = userEvent.setup();
    vi.mocked(sendQuoteAction).mockResolvedValue({ success: "Orçamento enviado. Agora mande o link para o cliente." });
    const { rerender } = render(actions({ status: "draft" }));
    await user.click(screen.getByRole("button", { name: "Enviar ao cliente" }));
    rerender(actions({ status: "sent" }));

    expect(screen.queryByRole("button", { name: "Enviar ao cliente" })).toBeNull();
    expect(screen.getByRole("button", { name: "Copiar link" })).toBeTruthy();
    const confirmation = screen.getByText("Orçamento enviado. Agora mande o link para o cliente.");
    expect(document.activeElement).toBe(confirmation);
  });

  it("confirms the payment too", async () => {
    const user = userEvent.setup();
    vi.mocked(markPaidAction).mockResolvedValue({ success: "Pagamento registrado." });
    const { rerender } = render(actions({ status: "approved", approvedAt: NOW }));
    await user.click(screen.getByRole("button", { name: "Marcar como pago" }));
    rerender(actions({ status: "paid", approvedAt: NOW, paidAt: NOW }));

    expect(screen.queryByRole("button", { name: "Marcar como pago" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Pagamento registrado."));
  });

  it("goes to the error when the quote cannot be sent", async () => {
    const user = userEvent.setup();
    vi.mocked(sendQuoteAction).mockResolvedValue({ message: "Orçamento não encontrado." });
    render(actions({ status: "draft" }));
    await user.click(screen.getByRole("button", { name: "Enviar ao cliente" }));

    expect(document.activeElement).toBe(await screen.findByRole("alert"));
    expect(screen.getByRole("button", { name: "Enviar ao cliente" })).toBeTruthy();
  });
});
