// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { FormState } from "@/lib/form";
import { ChangesForm } from "./changes-form";

afterEach(cleanup);

describe("ChangesForm", () => {
  it("shows the field error and the message", async () => {
    const user = userEvent.setup();
    const action = async (): Promise<FormState> => ({
      message: "Falhou.",
      fieldErrors: { message: "Descreva o ajuste." },
      values: { message: "Troque" },
    });
    render(<ChangesForm action={action} />);
    await user.click(screen.getByRole("button", { name: "Enviar pedido de ajuste" }));

    const field = await screen.findByLabelText("O que você quer ajustar?");
    expect(field.getAttribute("aria-invalid")).toBe("true");
    expect((field as HTMLInputElement).value).toBe("Troque");
    expect(screen.getByText("Descreva o ajuste.")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("Falhou.");
  });

  it("opens when the request is refused: before the JavaScript loads the answer is a new, closed page", async () => {
    render(<ChangesForm action={async () => ({ fieldErrors: { message: "Descreva o ajuste." } })} />);
    const details = screen.getByText("Pedir ajuste").closest("details");
    expect(details?.open).toBe(false);
    fireEvent.submit(details!.querySelector("form")!);
    await screen.findByText("Descreva o ajuste.");
    expect(details?.open).toBe(true);
  });

  it("shows the success message", async () => {
    const user = userEvent.setup();
    render(<ChangesForm action={async () => ({ success: "Pedido enviado." })} />);
    await user.click(screen.getByRole("button", { name: "Enviar pedido de ajuste" }));
    expect(await screen.findByText("Pedido enviado.")).toBeTruthy();
  });
});
