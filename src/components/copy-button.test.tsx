// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CopyButton } from "./copy-button";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("CopyButton", () => {
  it("copies the text and shows the copied state", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    render(<CopyButton text="http://localhost:3000/o/abc" />);

    await user.click(screen.getByRole("button", { name: "Copiar link" }));

    expect(writeText).toHaveBeenCalledWith("http://localhost:3000/o/abc");
    expect(await screen.findByRole("button", { name: /Link copiado/ })).toBeTruthy();
  });

  it("explains what to do when copying fails, whatever the text is", async () => {
    const user = userEvent.setup();
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("denied"));
    render(<CopyButton text="00020126" label="Copiar código Pix" copiedLabel="Código Pix copiado" />);
    await user.click(screen.getByRole("button", { name: "Copiar código Pix" }));
    expect((await screen.findByText(/Não foi possível copiar/)).textContent).toBe(
      "Não foi possível copiar. Selecione o texto e copie.",
    );
  });
});
