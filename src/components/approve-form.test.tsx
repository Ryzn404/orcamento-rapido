// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import type { FormState } from "@/lib/form";
import { ApproveForm } from "./approve-form";

afterEach(cleanup);

describe("ApproveForm", () => {
  it("shows the field error, the message and keeps the typed name", async () => {
    const user = userEvent.setup();
    const action = async (): Promise<FormState> => ({
      message: "Não foi possível aprovar.",
      fieldErrors: { name: "Informe seu nome." },
      values: { name: "Ana" },
    });
    render(<ApproveForm action={action} />);
    await user.click(screen.getByRole("button", { name: "Aprovar orçamento" }));

    const input = await screen.findByLabelText("Seu nome");
    expect(input.getAttribute("aria-invalid")).toBe("true");
    expect((input as HTMLInputElement).value).toBe("Ana");
    expect(screen.getByText("Informe seu nome.")).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toContain("Não foi possível aprovar.");
  });

  it("explains what approving means", () => {
    render(<ApproveForm action={async () => ({})} />);
    expect(screen.getByText(/você confirma os itens e valores/i)).toBeTruthy();
  });
});
