import { expect, test } from "@playwright/test";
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
