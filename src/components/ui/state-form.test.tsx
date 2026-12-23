// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, useActionState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { initialFormState, type FormState } from "@/lib/form";
import { SelectField, TextField } from "./fields";
import { StateForm } from "./state-form";

afterEach(cleanup);

function Example({ answer }: { answer: (data: FormData) => FormState }) {
  const [state, action] = useActionState(async (_: FormState, data: FormData) => answer(data), initialFormState);
  return (
    <StateForm state={state} action={action}>
      <TextField label="Nome" name="name" defaultValue={state.values?.name} error={state.fieldErrors?.name} />
      <SelectField label="Tipo" name="type" defaultValue={state.values?.type ?? ""} error={state.fieldErrors?.type}>
        <option value="">Escolha…</option>
        <option value="email">E-mail</option>
      </SelectField>
      <input type="file" name="logo" aria-label="Logo" />
      <button>Salvar</button>
    </StateForm>
  );
}

const field = (name: string) => screen.getByLabelText<HTMLInputElement>(name);

describe("StateForm", () => {
  it("keeps everything that was filled in after an error and goes to the first field to fix", async () => {
    const user = userEvent.setup();
    render(<Example answer={() => ({ message: "Revise os campos.", fieldErrors: { name: "Nome curto." } })} />);
    await user.type(field("Nome"), "A");
    await user.selectOptions(field("Tipo"), "email");
    await user.upload(field("Logo"), new File(["x"], "logo.png", { type: "image/png" }));
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Revise os campos.");
    expect(field("Nome").value).toBe("A");
    expect(field("Tipo").value).toBe("email");
    expect(field("Logo").files).toHaveLength(1);
    expect(document.activeElement).toBe(field("Nome"));
  });

  it("goes to the message when no field is wrong", async () => {
    const user = userEvent.setup();
    render(<Example answer={() => ({ message: "Tente de novo em instantes." })} />);
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    expect(document.activeElement).toBe(await screen.findByRole("alert"));
  });

  it("shows what the server saved after a success, in the selects too", async () => {
    const user = userEvent.setup();
    render(<Example answer={() => ({ success: "Salvo.", values: { name: "ANA", type: "email" } })} />);
    await user.type(field("Nome"), "ana");
    await user.click(screen.getByRole("button", { name: "Salvar" }));

    expect(document.activeElement).toBe(await screen.findByRole("status"));
    expect(field("Nome").value).toBe("ANA");
    expect(field("Tipo").value).toBe("email");
  });

  it("forgets the success message, but not a draft, when the page is left and visited again", async () => {
    const user = userEvent.setup();
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <Example answer={() => ({ success: "Serviço adicionado." })} />
      </Activity>
    );
    const { rerender } = render(page("visible"));
    await user.click(screen.getByRole("button", { name: "Salvar" }));
    await screen.findByText("Serviço adicionado.");
    await user.type(field("Nome"), "Visita");

    rerender(page("hidden"));
    rerender(page("visible"));
    expect(screen.queryByText("Serviço adicionado.")).toBeNull();
    expect(field("Nome").value).toBe("Visita");
  });
});
