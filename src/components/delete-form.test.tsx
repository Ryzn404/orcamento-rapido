// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity, StrictMode, useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { FormState } from "@/lib/form";
import { DeleteForm } from "./delete-form";

afterEach(cleanup);

describe("DeleteForm", () => {
  it("asks for confirmation and shows the error the action returns", async () => {
    const calls: string[] = [];
    async function action(_state: FormState, formData: FormData): Promise<FormState> {
      calls.push(String(formData.get("id")));
      return { message: "Este cliente tem orçamentos e não pode ser excluído." };
    }
    const user = userEvent.setup();
    render(<DeleteForm action={action} id="c1" itemName="Carla Mendes" />);

    await user.click(screen.getByRole("button", { name: "Excluir Carla Mendes" }));
    await user.click(screen.getByRole("button", { name: "Confirmar exclusão" }));

    expect(await screen.findByText("Este cliente tem orçamentos e não pode ser excluído.")).toBeTruthy();
    expect(calls).toEqual(["c1"]);
  });

  it("takes the keyboard to the question and back", async () => {
    const user = userEvent.setup();
    render(<DeleteForm action={async () => ({})} id="c1" itemName="Carla Mendes" />);
    await user.click(screen.getByRole("button", { name: "Excluir Carla Mendes" }));
    expect(document.activeElement).toBe(screen.getByRole("group", { name: "Confirmar exclusão de Carla Mendes" }));
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Excluir Carla Mendes" }));
  });

  it("goes back to the button when the item cannot be deleted", async () => {
    const user = userEvent.setup();
    render(<DeleteForm action={async () => ({ message: "Este cliente tem orçamentos." })} id="c1" itemName="Ana" />);
    await user.click(screen.getByRole("button", { name: "Excluir Ana" }));
    await user.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    await screen.findByRole("alert");
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Excluir Ana" }));
  });

  it("goes on to the next item, the one before or the title when the item is deleted", async () => {
    function List() {
      const [names, setNames] = useState(["Ana", "Bia", "Caio"]);
      const remove = async (_state: FormState, formData: FormData): Promise<FormState> => {
        setNames((all) => all.filter((name) => name !== formData.get("id")));
        return {};
      };
      return (
        <main>
          <h1 tabIndex={-1}>Clientes</h1>
          <ul>
            <li aria-hidden>Cliente</li>
            {names.map((name) => (
              <li key={name}>
                <a href={`#${name}`}>Editar {name}</a>
                <DeleteForm id={name} itemName={name} action={remove} />
              </li>
            ))}
          </ul>
        </main>
      );
    }
    const user = userEvent.setup();
    render(<List />);
    async function focusAfterDeleting(name: string) {
      await user.click(screen.getByRole("button", { name: `Excluir ${name}` }));
      await user.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
      await waitFor(() => expect(screen.queryByText(`Editar ${name}`)).toBeNull());
      return document.activeElement?.textContent;
    }
    expect(await focusAfterDeleting("Bia")).toBe("Editar Caio");
    expect(await focusAfterDeleting("Caio")).toBe("Editar Ana");
    expect(await focusAfterDeleting("Ana")).toBe("Clientes");
  });

  it("does not go on to an item that was deleted and is still on the screen", async () => {
    const user = userEvent.setup();
    // Each answer comes before the new list, as when the server takes its time to make one
    render(
      <main>
        <h1 tabIndex={-1}>Clientes</h1>
        <ul>
          {["Ana", "Bia", "Caio"].map((name) => (
            <li key={name}>
              <a href={`#${name}`}>Editar {name}</a>
              <DeleteForm id={name} itemName={name} action={async () => ({})} />
            </li>
          ))}
        </ul>
      </main>,
    );
    for (const [name, goesTo] of [
      ["Bia", "Editar Caio"],
      ["Caio", "Editar Ana"],
      ["Ana", "Clientes"],
    ]) {
      await user.click(screen.getByRole("button", { name: `Excluir ${name}` }));
      const question = within(screen.getByRole("group", { name: `Confirmar exclusão de ${name}` }));
      await user.click(question.getByRole("button", { name: "Confirmar exclusão" }));
      await waitFor(() => expect(document.activeElement?.textContent).toBe(goesTo));
    }
  });

  it("leaves the focus alone until something is asked or deleted", async () => {
    const page = (mode: "visible" | "hidden") => (
      <StrictMode>
        <ul>
          <Activity mode={mode}>
            {["Ana", "Bia"].map((name) => (
              <li key={name}>
                <a href={`#${name}`} autoFocus={name === "Ana"}>
                  Editar {name}
                </a>
                <DeleteForm action={async () => ({})} id={name} itemName={name} />
              </li>
            ))}
          </Activity>
        </ul>
      </StrictMode>
    );
    const { rerender } = render(page("visible"));
    screen.getByText("Editar Ana").focus();
    rerender(page("hidden"));
    rerender(page("visible"));
    expect(document.activeElement).toBe(screen.getByText("Editar Ana"));

    // Asked, but the page was left without an answer.
    await userEvent.click(screen.getByRole("button", { name: "Excluir Ana" }));
    rerender(page("hidden"));
    rerender(page("visible"));
    expect(document.activeElement).toBe(document.body);
  });

  it("does not take the second click of a double click as the answer", async () => {
    const action = vi.fn(async () => ({}));
    const user = userEvent.setup();
    render(<DeleteForm action={action} id="c1" itemName="Carla Mendes" />);
    await user.click(screen.getByRole("button", { name: "Excluir Carla Mendes" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirmar exclusão" }), { detail: 2 });
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }), { detail: 2 });
    expect(action).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    expect(action).toHaveBeenCalledOnce();
  });

  it("is closed, without the old error, when the page is visited again", async () => {
    const user = userEvent.setup();
    const action = async () => ({ message: "Este cliente tem orçamentos e não pode ser excluído." });
    const page = (mode: "visible" | "hidden") => (
      <Activity mode={mode}>
        <DeleteForm action={action} id="c1" itemName="Carla Mendes" />
      </Activity>
    );
    const { rerender } = render(page("visible"));
    await user.click(screen.getByRole("button", { name: "Excluir Carla Mendes" }));
    await user.click(screen.getByRole("button", { name: "Confirmar exclusão" }));
    await screen.findByRole("alert");
    rerender(page("hidden"));
    rerender(page("visible"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("button", { name: "Excluir Carla Mendes" })).toBeTruthy();
  });
});
