// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { redirect } from "next/navigation";
import { Component, type ReactNode } from "react";
import { afterEach, expect, test, vi } from "vitest";
import type { FormState } from "./form";
import { useFormAction } from "./use-form-action";

afterEach(cleanup);

type Action = (state: FormState, data: FormData) => Promise<FormState>;

function Form({ action }: { action: Action }) {
  const [state, formAction] = useFormAction(action);
  return (
    <form action={formAction}>
      <p>{state.message ?? state.success ?? "—"}</p>
      <p data-testid="version">{state.values?.version}</p>
      <button>Salvar</button>
    </form>
  );
}

class Boundary extends Component<{ children: ReactNode }, { digest?: string }> {
  state: { digest?: string } = {};
  static getDerivedStateFromError(error: { digest?: string }) {
    return { digest: error.digest ?? "error screen" };
  }
  render() {
    return this.state.digest ? <p>{this.state.digest}</p> : this.props.children;
  }
}

const save = () => userEvent.click(screen.getByRole("button", { name: "Salvar" }));

test("a request that fails becomes a message and can be sent again", async () => {
  const action = vi
    .fn<Action>()
    .mockResolvedValueOnce({ message: "O orçamento mudou.", values: { version: "2" } })
    .mockRejectedValueOnce(new TypeError("Failed to fetch"))
    .mockResolvedValueOnce({ success: "Salvo." });
  render(<Form action={action} />, { wrapper: Boundary });

  await save();
  await save();
  expect(await screen.findByText(/^Não foi possível concluir\. Verifique sua conexão/)).toBeTruthy();
  // What the server had answered before is still what the next request is based on.
  expect(screen.getByTestId("version").textContent).toBe("2");

  await save();
  expect(await screen.findByText("Salvo.")).toBeTruthy();
});

test("a redirect of the action is left to Next", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {}); // React reports what the boundary catches
  render(<Form action={async () => redirect("/painel")} />, { wrapper: Boundary });
  await save();
  expect(await screen.findByText(/^NEXT_REDIRECT;.*\/painel/)).toBeTruthy();
});
