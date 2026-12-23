import { expect, test } from "@playwright/test";
import { loginAsDemo } from "./helpers";

test("editing an item of a list takes the keyboard to its form", async ({ page }) => {
  await loginAsDemo(page);

  await page.goto("/painel/catalogo");
  await page.getByRole("link", { name: "Editar Mão de obra" }).press("Enter");
  await expect(page.getByLabel("Nome do serviço")).toBeFocused();
  await expect(page.getByLabel("Nome do serviço")).toHaveValue("Mão de obra");

  await page.goto("/painel/clientes");
  await page.getByRole("link", { name: "Editar Carla Mendes" }).press("Enter");
  await expect(page.getByLabel("Nome", { exact: true })).toBeFocused();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("Carla Mendes");
});
