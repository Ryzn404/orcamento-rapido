// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { formatBRL } from "@/domain/money";
import type { FormState } from "@/lib/form";
import { QuoteForm } from "./quote-form";

afterEach(cleanup);

const clients = [{ id: "c1", name: "Carla Mendes" }];
const services = [{ id: "s1", name: "Instalação de tomada", unit: "un", defaultPriceCents: 8500 }];

function summaryValue(summary: HTMLElement, label: string | RegExp): string | null {
  return within(summary).getByText(label).parentElement?.querySelector("dd")?.textContent ?? null;
}

async function noopAction(): Promise<FormState> {
  return {};
}

describe("QuoteForm", () => {
  it("builds the live summary from a catalog item, a discount and a deposit", async () => {
    const user = userEvent.setup();
    render(<QuoteForm clients={clients} services={services} action={noopAction} cancelHref="/painel" />);

    await user.selectOptions(screen.getByLabelText("Adicionar do catálogo"), "s1");
    const quantity = screen.getByLabelText("Quantidade");
    await user.clear(quantity);
    await user.type(quantity, "2");

    const summary = screen.getByRole("region", { name: "Resumo do orçamento" });
    expect(summaryValue(summary, "Subtotal")).toBe(formatBRL(17000));

    await user.selectOptions(screen.getByLabelText("Tipo de desconto"), "percent");
    await user.type(screen.getByLabelText("Desconto (%)"), "10");
    expect(summaryValue(summary, "Total")).toBe(formatBRL(15300));

    // deposit defaults to 30%
    expect(summaryValue(summary, /^Sinal/)).toBe(formatBRL(4590));
  });

  it("posts the version it was opened with, then the one the server returns with the refusal", async () => {
    const user = userEvent.setup();
    const versions: unknown[] = [];
    async function refusing(_state: FormState, data: FormData): Promise<FormState> {
      versions.push(data.get("version"));
      return { message: "O cliente pediu um ajuste enquanto você editava.", values: { version: "2000" } };
    }
    render(<QuoteForm clients={clients} services={services} action={refusing} version={1000} cancelHref="/painel" />);
    await user.click(screen.getByRole("button", { name: "Salvar orçamento" }));
    await screen.findByText(/O cliente pediu um ajuste/);
    await user.click(screen.getByRole("button", { name: "Salvar orçamento" }));
    await waitFor(() => expect(versions).toEqual(["1000", "2000"]));
  });

  it("shows field errors next to the inputs and the message on top", async () => {
    const user = userEvent.setup();
    async function failing(): Promise<FormState> {
      return { message: "Revise os campos destacados.", fieldErrors: { clientId: "Escolha um cliente.", "items.0.quantity": "Quantidade inválida." } };
    }
    render(<QuoteForm clients={clients} services={services} action={failing} cancelHref="/painel" />);
    await user.selectOptions(screen.getByLabelText("Adicionar do catálogo"), "s1");
    await user.click(screen.getByRole("button", { name: "Salvar orçamento" }));

    expect(await screen.findByText("Revise os campos destacados.")).toBeTruthy();
    expect(screen.getByLabelText("Cliente").getAttribute("aria-invalid")).toBe("true");
    expect(screen.getByLabelText("Quantidade").getAttribute("aria-invalid")).toBe("true");
  });
});
