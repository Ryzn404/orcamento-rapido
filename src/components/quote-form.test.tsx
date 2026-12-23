// @vitest-environment jsdom
import { cleanup, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, type ComponentProps } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("still shows the client and the discount that were chosen after an error", async () => {
    const user = userEvent.setup();
    render(<QuoteForm clients={clients} services={services} action={refuse({ items: "Adicione pelo menos um item." })} cancelHref="/painel" />);
    await user.selectOptions(screen.getByLabelText("Cliente"), "c1");
    await user.selectOptions(screen.getByLabelText("Tipo de desconto"), "percent");
    await save(user);
    expect(document.activeElement).toBe(await screen.findByText("Adicione pelo menos um item."));
    expect(screen.getByLabelText<HTMLSelectElement>("Cliente").value).toBe("c1");
    expect(screen.getByLabelText<HTMLSelectElement>("Tipo de desconto").value).toBe("percent");
  });

  it("keeps an error with its item when another item is removed, and moves the focus on", async () => {
    const user = userEvent.setup();
    render(<QuoteForm clients={clients} services={services} action={refuse({ "items.1.unitPrice": "Valor inválido." })} cancelHref="/painel" />);
    await user.selectOptions(screen.getByLabelText("Adicionar do catálogo"), "s1");
    await user.click(screen.getByRole("button", { name: "Adicionar item avulso" }));
    await save(user);
    await screen.findByText("Valor inválido.");

    await user.click(screen.getByRole("button", { name: "Remover item 1" }));
    expect(screen.getByLabelText("Preço unitário (R$)").getAttribute("aria-invalid")).toBe("true");
    expect(document.activeElement).toBe(screen.getByLabelText("Descrição"));

    await user.click(screen.getByRole("button", { name: "Remover item 1" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Adicionar item avulso" }));
  });

  it("opens the catalog with the arrow keys instead of adding the first service", async () => {
    const user = userEvent.setup();
    render(<QuoteForm clients={clients} services={services} action={noopAction} cancelHref="/painel" />);
    const catalog = screen.getByLabelText<HTMLSelectElement>("Adicionar do catálogo");
    const showPicker = vi.fn();
    catalog.showPicker = showPicker;
    catalog.focus();
    await user.keyboard("{ArrowDown}");
    expect(showPicker).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Item 1")).toBeNull();
  });

  it("does not send a client that was deleted while the draft was open", async () => {
    const user = userEvent.setup();
    const sent: { clientId: string }[] = [];
    const action = async (_: FormState, data: FormData): Promise<FormState> => {
      sent.push(JSON.parse(String(data.get("payload"))));
      return {};
    };
    const form = (list: typeof clients) => <QuoteForm clients={list} services={services} action={action} cancelHref="/painel" />;
    const { rerender } = render(form(clients));
    await user.selectOptions(screen.getByLabelText("Cliente"), "c1");
    rerender(form([{ id: "c2", name: "Outro" }]));
    await save(user);
    await waitFor(() => expect(sent.map((payload) => payload.clientId)).toEqual([""]));
  });
});

const save = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole("button", { name: "Salvar orçamento" }));

function refuse(fieldErrors: Record<string, string>) {
  return async (): Promise<FormState> => ({ message: "Revise os campos destacados.", fieldErrors });
}

/** Next hides a page that was left and shows the same one, state included, when it is visited again. */
describe("QuoteForm draft", () => {
  const quote = (terms: string) => ({
    clientId: "c1", items: [], discountType: "none" as const, discountValue: "", validityDays: "15", depositPercent: "30", terms,
  });
  const page = (mode: "visible" | "hidden", props: Partial<ComponentProps<typeof QuoteForm>> = {}) => (
    <Activity mode={mode}>
      <QuoteForm clients={clients} services={services} action={noopAction} cancelHref="/painel" {...props} />
    </Activity>
  );
  const terms = () => screen.getByLabelText<HTMLTextAreaElement>("Condições e observações");
  const version = () => document.querySelector<HTMLInputElement>('input[name="version"]')!.value;

  it("survives a visit to another page, but not Cancelar", async () => {
    const user = userEvent.setup();
    const { rerender } = render(page("visible"));
    await user.type(terms(), "Garantia de 90 dias");
    rerender(page("hidden"));
    rerender(page("visible"));
    expect(terms().value).toBe("Garantia de 90 dias");

    const cancel = screen.getByRole("link", { name: "Cancelar" });
    cancel.addEventListener("click", (event) => event.preventDefault()); // jsdom does not navigate
    await user.click(cancel);
    rerender(page("hidden"));
    rerender(page("visible"));
    expect(terms().value).toBe("");
  });

  it("keeps what was typed even when Next drops the page, for that account and until Cancelar", async () => {
    const user = userEvent.setup();
    const visit = (draftKey: string) =>
      render(<QuoteForm clients={clients} services={services} action={noopAction} cancelHref="/painel" draftKey={draftKey} />);
    const first = visit("u1");
    await user.click(screen.getByRole("button", { name: "Adicionar item avulso" }));
    await user.type(screen.getByLabelText("Descrição"), "Rodapé");
    first.unmount();

    const other = visit("u2");
    expect(screen.queryByLabelText("Descrição")).toBeNull();
    other.unmount();

    const second = visit("u1");
    expect(screen.getByLabelText("Descrição")).toHaveProperty("value", "Rodapé");
    await user.type(screen.getByLabelText("Descrição"), " de madeira");
    second.unmount();

    const third = visit("u1");
    expect(screen.getByLabelText("Descrição")).toHaveProperty("value", "Rodapé de madeira");
    const cancel = screen.getByRole("link", { name: "Cancelar" });
    cancel.addEventListener("click", (event) => event.preventDefault()); // jsdom does not navigate
    await user.click(cancel);
    third.unmount();

    visit("u1");
    expect(screen.queryByLabelText("Descrição")).toBeNull();
  });

  it("follows the saved quote until something is typed, then stays on the version it started from", async () => {
    const user = userEvent.setup();
    const { rerender } = render(page("visible", { initial: quote("v1"), version: 1 }));
    rerender(page("visible", { initial: quote("v2"), version: 2 }));
    expect([terms().value, version()]).toEqual(["v2", "2"]);

    await user.type(terms(), "!");
    rerender(page("visible", { initial: quote("v3"), version: 3 }));
    expect([terms().value, version()]).toEqual(["v2!", "2"]);
  });

  it("starts again from the saved quote after a save that left the page", async () => {
    const user = userEvent.setup();
    const never = () => new Promise<FormState>(() => {}); // a redirect: the action never returns a state
    const { rerender } = render(page("visible", { initial: quote("v1"), version: 1, action: never }));
    await user.type(terms(), "!");
    await save(user);
    rerender(page("hidden", { initial: quote("v1"), version: 1, action: never }));
    rerender(page("visible", { initial: quote("v1!"), version: 2, action: never }));
    await waitFor(() => expect([terms().value, version()]).toEqual(["v1!", "2"]));
  });
});
