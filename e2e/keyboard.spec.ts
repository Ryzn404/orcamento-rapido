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

test("a quote that does not exist keeps the menu of the panel", async ({ page }) => {
  await loginAsDemo(page);
  await page.goto("/painel/orcamentos/nao-existe");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Orçamento não encontrado");
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Orçamentos" }).click();
  await expect(page).toHaveURL(/\/painel$/);
});

test("the second click of a double click on “Excluir” does not open the edit form", async ({ page }) => {
  await loginAsDemo(page);
  await page.goto("/painel/catalogo");
  await page.getByRole("button", { name: "Excluir Mão de obra" }).dblclick();
  await expect(page.getByRole("button", { name: "Confirmar exclusão" })).toBeVisible();
  await page.waitForTimeout(500);
  await expect(page.getByRole("heading", { name: "Editar serviço" })).toHaveCount(0);
});
