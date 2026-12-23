import { expect, test, type Page } from "@playwright/test";
import { loginAsDemo } from "./helpers";

test("who is signed in goes from the login and sign-up pages to the panel", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Entrar", exact: true }).click();
  await page.getByRole("button", { name: "Entrar com a conta de demonstração" }).click();
  await expect(page).toHaveURL(/\/painel$/);

  // The login page is not left behind in the history
  await page.goBack();
  await expect(page).toHaveURL(/\/$/);
  await page.getByRole("link", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/painel$/);

  for (const path of ["/entrar", "/cadastro"]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/painel$/);
  }
});

test("an expired session goes to the login page, and signing out closes the panel", async ({ page, context }) => {
  await loginAsDemo(page);
  const session = (await context.cookies()).find((cookie) => cookie.name.endsWith("session_token"))!;
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await page.goto("/painel/clientes");
  await expect(page).toHaveURL(/\/entrar$/);

  // The cookie of a session that is over gets past the proxy, but not past the pages
  await context.addCookies([session]);
  await page.goto("/painel/clientes");
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByLabel("Senha")).toBeVisible();
});

const TYPED = "Digitado pela demonstração";
const menu = (page: Page, name: string) => page.getByRole("navigation", { name: "Principal" }).getByRole("link", { name }).click();
/** From the login page. */
async function signUp(page: Page) {
  await page.getByRole("link", { name: "Criar conta" }).click();
  await page.getByLabel("Seu nome").fill("Outra Pessoa");
  await page.getByLabel("E-mail").filter({ visible: true }).fill(`outra-${Date.now()}@example.com`);
  await page.getByLabel("Senha").filter({ visible: true }).fill("senha-de-teste");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page).toHaveURL(/\/painel\/perfil/);
}

/** Every field in the tab: Next keeps the last pages in the document, hidden. */
const fieldValues = (page: Page) => page.evaluate(() => [...document.querySelectorAll("input")].map((input) => input.value));

test("signing out leaves nothing of the account in the tab", async ({ page }) => {
  await loginAsDemo(page);
  await page.getByRole("link", { name: "Novo orçamento" }).first().click();
  await page.getByRole("button", { name: "Adicionar item avulso" }).click();
  await page.getByLabel("Descrição", { exact: true }).fill(TYPED);
  await menu(page, "Clientes");
  await expect(page.getByText("Carla Mendes").filter({ visible: true })).toBeVisible();
  await page.getByRole("button", { name: "Sair" }).click();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByLabel("Senha")).toBeVisible();
  expect(await fieldValues(page)).not.toContain(TYPED);
  await expect(page.locator("body")).not.toContainText("Carla Mendes");

  await page.goBack();
  await expect(page).toHaveURL(/\/entrar$/);
  await expect(page.getByLabel("Senha")).toBeVisible();
});

test("another account in the same tab does not see what the one before typed", async ({ page, context }) => {
  await loginAsDemo(page);
  await menu(page, "Clientes");
  await page.getByLabel("Nome", { exact: true }).fill(TYPED);

  await context.clearCookies(); // the session is over
  await menu(page, "Catálogo");
  await expect(page).toHaveURL(/\/entrar$/);
  await signUp(page);

  await expect.poll(() => fieldValues(page)).not.toContain(TYPED);
  await menu(page, "Clientes");
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("");
});

test("the other tabs follow when someone else signs in", async ({ page, context }) => {
  await loginAsDemo(page);
  await menu(page, "Clientes");
  await page.getByLabel("Nome", { exact: true }).fill(TYPED);

  const other = await context.newPage();
  await other.goto("/painel");
  await other.getByRole("button", { name: "Sair" }).click();
  await expect(other).toHaveURL(/\/entrar$/);
  await signUp(other);

  // The clients of the demo account are gone, and what was typed for it is not saved in the new one
  await expect(page.getByText("Nenhum cliente cadastrado")).toBeVisible();
  await expect(page.getByLabel("Nome", { exact: true })).toHaveValue("");
});
