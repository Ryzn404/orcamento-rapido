// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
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
});
