import { expect, test } from "@playwright/test";
import { createDraftQuote, loginAsDemo } from "./helpers";

test("a new quote waits while the client and the service it needs are added", async ({ page }) => {
  const menu = page.getByRole("navigation", { name: "Principal" });
  // The pages visited before stay in the document, hidden.
  const field = (label: string) => page.getByLabel(label, { exact: true }).filter({ visible: true });
  const newQuote = async () => {
    await menu.getByRole("link", { name: "Orçamentos" }).click();
    await page.getByRole("link", { name: "Novo orçamento" }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Novo orçamento");
  };
  const [client, service] = [`Yara ${Date.now()}`, `Yluminação ${Date.now()}`];
  await loginAsDemo(page);
  await newQuote();
  await page.getByRole("button", { name: "Adicionar item avulso" }).click();
  await field("Descrição").fill("Frete");
  await field("Preço unitário (R$)").fill("40");

  await menu.getByRole("link", { name: "Clientes" }).click();
  await field("Nome").fill(client);
  await page.getByRole("button", { name: "Adicionar cliente" }).click();
  await expect(page.getByRole("link", { name: `Editar ${client}` })).toBeVisible();
  await menu.getByRole("link", { name: "Catálogo" }).click();
  await field("Nome do serviço").fill(service);
  await field("Unidade").fill("un");
  await field("Preço padrão (R$)").fill("10");
  await page.getByRole("button", { name: "Adicionar serviço" }).click();
  await expect(page.getByRole("link", { name: `Editar ${service}` })).toBeVisible();
  await menu.getByRole("link", { name: "Perfil" }).click();
  await expect(field("Nome ou empresa")).toBeVisible();

  await newQuote();
  const summary = page.getByRole("region", { name: "Resumo do orçamento" });
  await expect(summary).toContainText(/Total\s*R\$\s40,00/);
  await field("Cliente").selectOption({ label: client });
  await field("Adicionar do catálogo").selectOption({ label: `${service} — R$\u00a010,00` });
  await expect(summary).toContainText(/Total\s*R\$\s50,00/);

  await page.getByRole("link", { name: "Cancelar" }).click();
  await expect(page).toHaveURL(/\/painel$/);
  await newQuote();
  await expect(summary).toContainText(/Total\s*R\$\s0,00/);
});

test("changes to a saved quote wait during a longer trip, and saving them starts afresh", async ({ page }) => {
  const menu = page.getByRole("navigation", { name: "Principal" });
  const terms = page.getByLabel("Condições").filter({ visible: true });
  const id = await createDraftQuote(page);
  const edit = async () => {
    await page.getByRole("link", { name: "Editar", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Editar orçamento");
  };
  await edit();
  await terms.fill("Garantia de 90 dias.");
  for (const name of ["Clientes", "Catálogo", "Perfil", "Orçamentos"]) {
    await menu.getByRole("link", { name }).click();
    await expect(page.getByRole("heading", { level: 1 })).toContainText(name === "Orçamentos" ? "Olá" : name);
  }
  await page.locator(`a[href="/painel/orcamentos/${id}"]`).filter({ visible: true }).first().click();
  await edit();
  await expect(terms).toHaveValue("Garantia de 90 dias.");

  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page).toHaveURL(new RegExp(`/painel/orcamentos/${id}$`));
  await expect(page.getByText("Garantia de 90 dias.").filter({ visible: true })).toBeVisible();
});
