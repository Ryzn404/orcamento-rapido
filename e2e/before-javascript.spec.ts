import { expect, test, type Page } from "@playwright/test";
import { createDraftQuote } from "./helpers";

/** A slow connection: the page is on screen, its forms already work, and the scripts are still to come. */
async function withoutScripts(page: Page): Promise<Page> {
  await page.route(/\/_next\/static\/.*\.js/, (route) => route.abort());
  return page;
}

test("a quote is sent, approved and paid before the JavaScript loads", async ({ page, context, browser }) => {
  const id = await createDraftQuote(page);

  const owner = await withoutScripts(await context.newPage());
  await owner.goto(`/painel/orcamentos/${id}`);
  await owner.getByRole("button", { name: "Enviar ao cliente" }).click();
  await expect(owner.getByText("Orçamento enviado. Agora mande o link para o cliente.")).toBeVisible();
  await expect(owner.getByRole("heading", { level: 1 })).toContainText("Enviado");
  const publicUrl = (await owner.getByText(/\/o\/[\w-]{32}$/).first().innerText()).trim();

  const visitor = await browser.newContext();
  const client = await withoutScripts(await visitor.newPage());
  await client.goto(publicUrl);
  await client.getByText("Pedir ajuste", { exact: true }).click();
  await client.getByLabel("O que você quer ajustar?").fill("ok");
  await client.getByRole("button", { name: "Enviar pedido de ajuste" }).click();
  await expect(client.getByText("A mensagem precisa ter pelo menos 3 caracteres.")).toBeVisible();
  await expect(client.getByLabel("O que você quer ajustar?")).toHaveValue("ok");

  await client.getByRole("button", { name: "Aprovar orçamento" }).click();
  await expect(client.getByText("O nome precisa ter pelo menos 2 caracteres.")).toBeVisible();
  await client.getByLabel("Seu nome").fill("Carla Mendes");
  await client.getByRole("button", { name: "Aprovar orçamento" }).click();
  await expect(client.getByText("Orçamento aprovado por Carla Mendes")).toBeVisible();
  await expect(client.getByRole("img", { name: /QR Code Pix/ })).toBeVisible();
  await visitor.close();

  await owner.goto(`/painel/orcamentos/${id}`);
  await owner.getByRole("button", { name: "Marcar como pago" }).click();
  await expect(owner.getByText("Pagamento registrado.")).toBeVisible();
  await expect(owner.getByRole("heading", { level: 1 })).toContainText("Pago");
});
