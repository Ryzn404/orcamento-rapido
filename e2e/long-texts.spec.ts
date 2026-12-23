import { devices, expect, test, type Page } from "@playwright/test";

/** One word of the given length: nothing in it lets the browser break the line. */
const word = (length: number) => "Anticonstitucionalissimamente".repeat(40).slice(0, length);

const WIDTHS = [360, 768, 1280];

/** What is wider than the screen, or than the box it is written in. */
function cutOff(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    const root = document.documentElement;
    if (root.scrollWidth > root.clientWidth) found.push(`page is ${root.scrollWidth}px on a ${root.clientWidth}px screen`);

    const texts = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (texts.nextNode()) {
      const node = texts.currentNode;
      const range = document.createRange();
      range.selectNodeContents(node);
      const text = range.getBoundingClientRect();
      let box = node.parentElement!;
      while (getComputedStyle(box).display === "inline") box = box.parentElement!;
      const edges = box.getBoundingClientRect();
      const hidden = text.width === 0 || edges.width <= 1 || getComputedStyle(box).textOverflow === "ellipsis";
      if (!hidden && (text.right > edges.right + 1 || text.left < edges.left - 1)) {
        found.push(`"${node.textContent!.slice(0, 40)}" is ${Math.round(text.width)}px in a ${Math.round(edges.width)}px box`);
      }
    }
    return found;
  });
}

/** Soft, so that one run lists every page that needs a fix. */
async function expectEverythingFits(page: Page, screen: string) {
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    expect.soft(await cutOff(page), `${screen} at ${width}px`).toEqual([]);
  }
}

test("long words and big values fit on every page", async ({ page, browser }) => {
  const h1 = page.getByRole("heading", { level: 1 });

  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill(word(80));
  await page.getByLabel("E-mail").fill(`longo-${Date.now()}@example.com`);
  await page.getByLabel("Senha").fill("uma-senha-de-teste");
  await page.getByRole("button", { name: "Criar conta" }).click();

  await expect(page.getByLabel("Nome ou empresa")).toBeVisible();
  await page.getByLabel("Nome ou empresa").fill(word(80));
  await page.getByLabel("CPF ou CNPJ").fill("529.982.247-25");
  await page.getByLabel("Telefone (WhatsApp)").fill("(11) 98765-4321");
  await page.getByLabel("Cidade").fill(word(60));
  await page.getByLabel("Tipo da chave Pix").selectOption("email");
  await page.getByLabel("Chave Pix", { exact: true }).fill(`${word(60).toLowerCase()}@example.com`);
  await page.getByRole("button", { name: "Salvar perfil" }).click();
  await expect(page.getByText("Perfil salvo")).toBeVisible();
  await expectEverythingFits(page, "profile");

  await page.goto("/painel/catalogo");
  await page.getByLabel("Nome do serviço").fill(word(80));
  await page.getByLabel("Unidade").fill(word(20));
  await page.getByLabel("Preço padrão (R$)").fill("1.000.000,00");
  await page.getByRole("button", { name: "Adicionar serviço" }).click();
  await page.getByRole("button", { name: `Excluir ${word(80)}` }).click();
  await expectEverythingFits(page, "catalog");

  await page.goto("/painel/clientes");
  await page.getByLabel("Nome", { exact: true }).fill(word(80));
  await page.getByLabel("WhatsApp").fill("(11) 91234-5678");
  await page.getByLabel("E-mail (opcional)").fill(`${word(60).toLowerCase()}@${word(60).toLowerCase()}.com`);
  await page.getByRole("button", { name: "Adicionar cliente" }).click();
  await page.getByRole("button", { name: `Excluir ${word(80)}` }).click();
  await expectEverythingFits(page, "clients");

  await page.goto("/painel/orcamentos/novo");
  await page.getByLabel("Cliente", { exact: true }).selectOption({ label: word(80) });
  const catalog = page.getByLabel("Adicionar do catálogo");
  await catalog.selectOption((await catalog.getByRole("option").nth(1).getAttribute("value"))!);
  await page.getByLabel("Descrição").fill(word(120));
  await page.getByLabel("Quantidade").fill("9.999,999");
  await page.getByLabel("Tipo de desconto").selectOption("percent");
  await page.getByLabel("Desconto (%)").fill("12,34");
  await page.getByLabel("Condições e observações").fill(`${word(400)}\nPrazo de 15 dias.`);
  await expectEverythingFits(page, "quote form");
  await page.getByRole("button", { name: "Salvar orçamento" }).click();
  await expect(h1).toContainText("Rascunho");
  await expectEverythingFits(page, "draft");

  await page.getByRole("button", { name: "Enviar ao cliente" }).click();
  await expect(h1).toContainText("Enviado");
  const publicUrl = (await page.getByText(/\/o\/[\w-]{32}$/).first().innerText()).trim();
  const detailUrl = page.url();

  const clientContext = await browser.newContext({ ...devices["Pixel 7"], locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const client = await clientContext.newPage();
  await client.goto(publicUrl);
  await client.getByText("Pedir ajuste").click();
  await expectEverythingFits(client, "public page");
  await client.getByLabel("O que você quer ajustar?").fill(word(1000));
  await client.getByRole("button", { name: "Enviar pedido de ajuste" }).click();
  await expect(client.getByText("Você pediu um ajuste")).toBeVisible();
  await expectEverythingFits(client, "public page, changes requested");

  await page.goto(detailUrl);
  await expect(h1).toContainText("Ajuste solicitado");
  await expectEverythingFits(page, "quote, changes requested");
  await page.getByRole("button", { name: "Reenviar sem alterações" }).click();
  await expect(h1).toContainText("Enviado");

  await client.reload();
  await client.getByLabel("Seu nome").fill(word(100));
  await client.getByRole("button", { name: "Aprovar orçamento" }).click();
  await expect(client.getByText(/^000201/)).toBeVisible();
  await expectEverythingFits(client, "public page, approved");
  await clientContext.close();

  await page.goto(detailUrl);
  await expect(h1).toContainText("Aprovado");
  await expectEverythingFits(page, "quote, approved");
  await page.goto("/painel");
  await expect(page.getByRole("link", { name: "0001" }).first()).toBeAttached();
  await expectEverythingFits(page, "dashboard");
});
