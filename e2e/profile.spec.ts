import { expect, test } from "@playwright/test";

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

test("a new account completes its profile, logo included", async ({ page }) => {
  await page.goto("/cadastro");
  await page.getByLabel("Seu nome").fill("José da Silva");
  await page.getByLabel("E-mail").fill(`perfil-${Date.now()}@example.com`);
  await page.getByLabel("Senha").fill("uma-senha-de-teste");
  await page.getByRole("button", { name: "Criar conta" }).click();
  const notice = page.getByText("Complete seu perfil para criar orçamentos.");
  await expect(notice).toBeVisible();

  await page.getByLabel("Nome ou empresa").fill("Elétrica São José");
  await page.getByLabel("CPF ou CNPJ").fill("111.111.111-11");
  await page.getByLabel("Telefone (WhatsApp)").fill("(11) 98765-4321");
  await page.getByLabel("Cidade").fill("São Paulo");
  await page.getByLabel("Tipo da chave Pix").selectOption("phone");
  await page.getByLabel("Chave Pix", { exact: true }).fill("(11) 98765-4321");

  // Refused as soon as it is chosen: the server would not even take the request
  const logo = page.getByLabel("Enviar logo");
  await logo.setInputFiles({
    name: "foto.png",
    mimeType: "image/png",
    buffer: Buffer.concat([PNG, Buffer.alloc(2_000_000)]),
  });
  await expect(page.getByText("300 KB").first()).toHaveClass(/text-rose-700/);
  await expect(logo).toHaveValue("");

  // An error in one field keeps the others, the select and the logo included
  await logo.setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG });
  await page.getByRole("button", { name: "Salvar perfil" }).click();
  await expect(page.getByText("CPF ou CNPJ inválido.")).toBeVisible();
  await expect(page.getByLabel("Tipo da chave Pix")).toHaveValue("phone");

  await page.getByLabel("CPF ou CNPJ").fill("529.982.247-25");
  await page.getByRole("button", { name: "Salvar perfil" }).click();
  await expect(page.getByText("Perfil salvo")).toBeVisible();
  await expect(notice).toHaveCount(0);
  await expect(page.getByAltText("Logo atual")).toBeVisible();
  await expect(page.getByLabel("Tipo da chave Pix")).toHaveValue("phone");
});
