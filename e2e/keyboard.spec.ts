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

test("deleting an item takes the keyboard to the one beside it", async ({ page }) => {
  await loginAsDemo(page);
  await page.goto("/painel/clientes");
  for (const name of ["Zuleica Um", "Zuleica Dois"]) {
    await page.getByLabel("Nome", { exact: true }).fill(name);
    await page.getByRole("button", { name: "Adicionar cliente" }).click();
    await expect(page.getByRole("link", { name: `Editar ${name}` })).toBeVisible();
  }

  await page.getByRole("button", { name: "Excluir Zuleica Dois" }).press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Editar Zuleica Um" })).toBeFocused();

  await page.getByRole("button", { name: "Excluir Zuleica Um" }).press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Editar Zuleica Um" })).toHaveCount(0);
  await expect(page.locator("li a:focus")).toHaveAccessibleName(/^Editar /);

  // Refused: this client has quotes.
  await page.getByRole("button", { name: "Excluir Carla Mendes" }).press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Este cliente tem orçamentos")).toBeVisible();
  await expect(page.getByRole("button", { name: "Excluir Carla Mendes" })).toBeFocused();
});
