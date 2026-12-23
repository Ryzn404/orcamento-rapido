// @vitest-environment jsdom
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FormState } from "@/lib/form";
import { ProfileForm } from "./profile-form";

const saveProfile = vi.hoisted(() => vi.fn());
vi.mock("@/server/actions/profile", () => ({ saveProfile }));

const initial = { businessName: "Elétrica", document: "", phone: "", city: "São Paulo", pixKeyType: "", pixKey: "" };
const PNG = Uint8Array.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const file = (name: string, content: BlobPart) => new File([content], name, { type: "image/png" });
const logo = () => screen.getByLabelText<HTMLInputElement>("Enviar logo");
const help = () => document.getElementById(logo().getAttribute("aria-describedby")!)!.textContent;

beforeEach(() => {
  saveProfile.mockReset().mockImplementation(async (): Promise<FormState> => ({ fieldErrors: { phone: "Telefone inválido." } }));
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ close() {} })));
  render(<ProfileForm initial={initial} logoDataUrl={null} />);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("ProfileForm", () => {
  it("refuses a logo over 300 KB when it is chosen, before anything is sent", async () => {
    await userEvent.setup().upload(logo(), file("foto.png", new Uint8Array(1_500_000)));
    await waitFor(() => expect(help()).toBe("A logo pode ter no máximo 300 KB."));
    expect(logo().files).toHaveLength(0);
    expect(logo().getAttribute("aria-invalid")).toBe("true");
  });

  it("refuses a file that is not a PNG or JPEG, and an image that does not open", async () => {
    const user = userEvent.setup();
    await user.upload(logo(), file("renomeado.png", "GIF89a"));
    await waitFor(() => expect(help()).toBe("Use uma imagem PNG ou JPEG."));

    vi.stubGlobal("createImageBitmap", vi.fn(async () => Promise.reject(new Error("decode"))));
    await user.upload(logo(), file("quebrada.png", PNG));
    await waitFor(() => expect(help()).toBe("Não foi possível abrir esta imagem. Escolha outra."));
    expect(logo().files).toHaveLength(0);
  });

  it("clears the error with a good logo, and keeps it chosen when another field is wrong", async () => {
    const user = userEvent.setup();
    await user.upload(logo(), file("renomeado.png", "GIF89a"));
    await waitFor(() => expect(logo().getAttribute("aria-invalid")).toBe("true"));
    await user.upload(logo(), file("logo.png", PNG));
    await waitFor(() => expect(help()).toMatch(/^PNG ou JPEG, até 300 KB/));

    await user.selectOptions(screen.getByLabelText("Tipo da chave Pix"), "email");
    await user.click(screen.getByRole("button", { name: "Salvar perfil" }));
    await screen.findByText("Telefone inválido.");
    expect(logo().files?.[0]?.name).toBe("logo.png");
    expect(screen.getByLabelText<HTMLSelectElement>("Tipo da chave Pix").value).toBe("email");
    expect(document.activeElement).toBe(screen.getByLabelText("Telefone (WhatsApp)"));
  });
});
