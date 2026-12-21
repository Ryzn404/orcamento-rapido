import { expect, type Page } from "@playwright/test";

export async function loginAsDemo(page: Page) {
  await page.goto("/entrar");
  await page.getByRole("button", { name: "Entrar com a conta de demonstração" }).click();
  await expect(page).toHaveURL(/\/painel/);
}

/** Creates a draft for Carla Mendes (1 outlet, R$ 85,00), stays on its page and returns its id. */
export async function createDraftQuote(page: Page): Promise<string> {
  if (!/\/painel/.test(page.url())) await loginAsDemo(page);
  await page.goto("/painel");
  await page.getByRole("link", { name: "Novo orçamento" }).first().click();
  await expect(page).toHaveURL(/\/painel\/orcamentos\/novo/);

  await page.getByLabel("Cliente", { exact: true }).selectOption({ label: "Carla Mendes" });

  const catalog = page.getByLabel("Adicionar do catálogo");
  const value = await catalog.locator("option", { hasText: "Instalação de tomada" }).getAttribute("value");
  await catalog.selectOption(value!);

  await expect(page.getByRole("region", { name: "Resumo do orçamento" })).toContainText(/R\$\s85,00/);
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Rascunho");
  return page.url().match(/\/painel\/orcamentos\/([^/?#]+)/)![1];
}

/** Sends the draft on screen and returns its public link. */
export async function sendQuote(page: Page): Promise<string> {
  await page.getByRole("button", { name: "Enviar ao cliente" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Enviado");
  const publicUrl = (await page.getByText(/\/o\/[\w-]{32}$/).first().innerText()).trim();
  expect(publicUrl).toMatch(/\/o\/[\w-]{32}$/);
  return publicUrl;
}

/** Creates and sends a quote; returns its id and public link. */
export async function createSentQuote(page: Page): Promise<{ id: string; publicUrl: string }> {
  const id = await createDraftQuote(page);
  return { id, publicUrl: await sendQuote(page) };
}
