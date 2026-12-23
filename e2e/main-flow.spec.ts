import { devices, expect, test, type Browser } from "@playwright/test";
import { createDraftQuote, createSentQuote, sendQuote } from "./helpers";

const h1 = (page: import("@playwright/test").Page) => page.getByRole("heading", { level: 1 });

async function newClientContext(browser: Browser) {
  return browser.newContext({
    ...devices["Pixel 7"],
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
  });
}

test("main flow: send, view, approve, pay with Pix, mark as paid", async ({ page, browser }) => {
  const { id, publicUrl } = await createSentQuote(page);

  // Provider PDF
  const pdf = await page.request.get(`/painel/orcamentos/${id}/pdf`);
  expect(pdf.status()).toBe(200);
  expect(pdf.headers()["content-type"]).toContain("application/pdf");
  expect(pdf.headers()["content-disposition"]).toContain("orcamento-");
  expect((await pdf.body()).subarray(0, 5).toString("latin1")).toBe("%PDF-");

  // Client opens the public link on a phone
  const clientContext = await newClientContext(browser);
  const client = await clientContext.newPage();
  await client.goto(publicUrl);
  await expect(h1(client)).toContainText("Orçamento nº");
  const publicPdf = await client.request.get(`${publicUrl}/pdf`);
  expect(publicPdf.status()).toBe(200);
  expect(publicPdf.headers()["content-type"]).toContain("application/pdf");

  // The view is recorded by a client effect
  await expect(async () => {
    await page.reload();
    await expect(h1(page)).toContainText("Visualizado", { timeout: 1_000 });
  }).toPass({ timeout: 20_000 });

  // Client approves and sees the Pix deposit
  await client.getByLabel("Seu nome").fill("Carla Mendes");
  await client.getByRole("button", { name: "Aprovar orçamento" }).click();
  await expect(client.getByRole("heading", { name: "Pague o sinal com Pix" })).toBeVisible();
  await expect(client.getByRole("img", { name: /^QR Code Pix para pagar o sinal/ })).toBeVisible();
  const payload = client.getByText(/^000201/);
  await expect(payload).toBeVisible();
  const code = (await payload.innerText()).trim();
  expect(code).toContain("540525.50");
  expect(code).toContain("br.gov.bcb.pix");

  // Provider sees the approval and marks it as paid
  await page.reload();
  await expect(h1(page)).toContainText("Aprovado");
  await page.getByRole("button", { name: "Marcar como pago" }).click();
  await expect(h1(page)).toContainText("Pago");

  await client.reload();
  await expect(client.getByText("Pagamento confirmado")).toBeVisible();
  await clientContext.close();
});

test("client asks for changes, provider resends", async ({ page, browser }) => {
  const { publicUrl } = await createSentQuote(page);

  const clientContext = await newClientContext(browser);
  const client = await clientContext.newPage();
  await client.goto(publicUrl);
  await client.getByText("Pedir ajuste").click();
  const message = "Pode trocar por duas tomadas?";
  await client.getByLabel("O que você quer ajustar?").fill(message);
  await client.getByRole("button", { name: "Enviar pedido de ajuste" }).click();
  await expect(client.getByText("Você pediu um ajuste")).toBeVisible();

  await expect(async () => {
    await page.reload();
    await expect(h1(page)).toContainText("Ajuste solicitado", { timeout: 1_000 });
  }).toPass({ timeout: 20_000 });
  await expect(page.getByRole("status").getByText(message)).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Ajuste solicitado" })).toContainText(message);

  await page.getByRole("link", { name: "Editar e reenviar" }).click();
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(h1(page)).toContainText("Enviado");
  await clientContext.close();
});

test("the PDF download leaves the quote page working", async ({ page }) => {
  await createDraftQuote(page);
  const download = page.waitForEvent("download");
  await page.getByRole("link", { name: "Baixar PDF" }).click();
  expect((await download).suggestedFilename()).toMatch(/^orcamento-\d{4}\.pdf$/);
  await sendQuote(page);
});

test("the client cannot approve values that changed after they opened the page", async ({ page, browser }) => {
  const { publicUrl } = await createSentQuote(page);
  const clientContext = await newClientContext(browser);
  const client = await clientContext.newPage();
  await client.goto(publicUrl);
  await expect(h1(client)).toContainText("Orçamento nº");

  // The provider doubles the quantity while the client has the page open
  await page.getByRole("link", { name: "Editar" }).click();
  await page.getByLabel("Quantidade").fill("2");
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(h1(page)).toContainText("Enviado");

  await client.getByLabel("Seu nome").fill("Carla Mendes");
  await client.getByRole("button", { name: "Aprovar orçamento" }).click();
  await expect(client.getByText("O prestador atualizou este orçamento")).toBeVisible();
  await expect(client.getByRole("heading", { name: "Pague o sinal com Pix" })).toHaveCount(0);
  await expect(client.getByText(/R\$\s170,00/).first()).toBeVisible();

  // Now that the new total is on screen, the client can approve it
  await client.getByRole("button", { name: "Aprovar orçamento" }).click();
  await expect(client.getByText(/^000201/)).toContainText("540551.00");
  await clientContext.close();
});
