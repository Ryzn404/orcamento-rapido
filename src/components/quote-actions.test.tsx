// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { FormState } from "@/lib/form";
import { buildQuoteView, quoteActionsView } from "@/server/quote-view";
import { quoteFixture } from "@/test/quote-fixture";
import { QuoteActions } from "./quote-actions";

afterEach(cleanup);

const NOW = new Date("2026-12-19T15:00:00Z");
const actions = (overrides: Parameters<typeof quoteFixture>[0], answer: FormState = {}) => (
  <QuoteActions
    view={quoteActionsView(buildQuoteView(quoteFixture(overrides), NOW, "https://app.example"))}
    action={async () => answer}
    deleteDraft={async () => ({})}
  />
);

describe("QuoteActions", () => {
  it("keeps the confirmation, with the focus, after the new status replaces the buttons", async () => {
    const user = userEvent.setup();
    const success = "Orçamento enviado. Agora mande o link para o cliente.";
    const { rerender } = render(actions({ status: "draft" }, { success }));
    await user.click(screen.getByRole("button", { name: "Enviar ao cliente" }));
    rerender(actions({ status: "sent" }));

    expect(screen.queryByRole("button", { name: "Enviar ao cliente" })).toBeNull();
    expect(screen.getByRole("button", { name: "Copiar link" })).toBeTruthy();
    expect(document.activeElement).toBe(screen.getByText(success));
  });

  it("confirms the payment too", async () => {
    const user = userEvent.setup();
    const { rerender } = render(actions({ status: "approved", approvedAt: NOW }, { success: "Pagamento registrado." }));
    await user.click(screen.getByRole("button", { name: "Marcar como pago" }));
    rerender(actions({ status: "paid", approvedAt: NOW, paidAt: NOW }));

    expect(screen.queryByRole("button", { name: "Marcar como pago" })).toBeNull();
    expect(document.activeElement).toBe(screen.getByText("Pagamento registrado."));
  });

  it("goes to the error when the quote cannot be sent", async () => {
    const user = userEvent.setup();
    render(actions({ status: "draft" }, { message: "Orçamento não encontrado." }));
    await user.click(screen.getByRole("button", { name: "Enviar ao cliente" }));

    expect(document.activeElement).toBe(await screen.findByRole("alert"));
    expect(screen.getByRole("button", { name: "Enviar ao cliente" })).toBeTruthy();
  });
});
