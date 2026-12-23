import { expect, test, type Route } from "@playwright/test";
import { createSentQuote, loginAsDemo } from "./helpers";

const OFFLINE = "Não foi possível concluir. Verifique sua conexão e tente de novo.";

test("a quote typed without connection is kept and can be saved later", async ({ page, context }) => {
  await loginAsDemo(page);
  await page.goto("/painel/orcamentos/novo");
  await page.getByLabel("Cliente", { exact: true }).selectOption({ label: "Carla Mendes" });
  await page.getByRole("button", { name: "Adicionar item avulso" }).click();
  await page.getByLabel("Descrição").fill("Troca do quadro de luz");
  await page.getByLabel("Preço unitário (R$)").fill("950,00");

  await context.setOffline(true);
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByText(OFFLINE)).toBeVisible();
  await expect(page.getByLabel("Descrição")).toHaveValue("Troca do quadro de luz");

  await context.setOffline(false);
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Rascunho");
  await expect(page.getByText("Troca do quadro de luz").first()).toBeVisible();
});

test("the client's change request survives a lost connection", async ({ page, browser }) => {
  const { publicUrl } = await createSentQuote(page);
  const clientContext = await browser.newContext({ locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const client = await clientContext.newPage();
  await client.goto(publicUrl);
  await client.getByText("Pedir ajuste").click();
  await client.getByLabel("O que você quer ajustar?").fill("Pode incluir a troca do disjuntor?");

  await clientContext.setOffline(true);
  await client.getByRole("button", { name: "Enviar pedido de ajuste" }).click();
  await expect(client.getByText(OFFLINE)).toBeVisible();
  await expect(client.getByLabel("O que você quer ajustar?")).toHaveValue("Pode incluir a troca do disjuntor?");

  await clientContext.setOffline(false);
  await client.getByRole("button", { name: "Enviar pedido de ajuste" }).click();
  await expect(client.getByText("Você pediu um ajuste")).toBeVisible();
  await clientContext.close();
});

test("a form can be sent before the JavaScript loads", async ({ page }) => {
  await page.route(/\/_next\/static\/.*\.js/, (route) => route.abort());
  await page.goto("/entrar");
  const email = `ninguem-${Date.now()}@example.com`;
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha").fill("senha-errada");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.getByText("E-mail ou senha incorretos.")).toBeVisible();
  await expect(page.getByLabel("E-mail")).toHaveValue(email);
});

test("an unexpected failure shows a page in Portuguese that can be tried again", async ({ page }) => {
  await loginAsDemo(page);
  // The connection drops when the list of the next page is about to arrive
  const cut = async (route: Route) => {
    const response = await route.fetch();
    const body = await response.text();
    const list = body.indexOf("Carla Mendes");
    await route.fulfill({ response, body: list < 0 ? body : body.slice(0, list) });
  };
  await page.route(/\/painel\/clientes/, cut);
  await page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name: "Clientes" }).click();
  await expect(page.getByRole("heading", { name: "Algo deu errado" })).toBeVisible();

  await page.unrouteAll({ behavior: "wait" });
  await page.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(page.getByText("Carla Mendes").filter({ visible: true })).toBeVisible();
});
