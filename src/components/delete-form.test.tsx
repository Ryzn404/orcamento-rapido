// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Activity } from "react";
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
