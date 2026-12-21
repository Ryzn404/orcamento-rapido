import AxeBuilder from "@axe-core/playwright";
import { devices, expect, test, type Page } from "@playwright/test";
import { createSentQuote } from "./helpers";

async function expectNoSeriousViolations(page: Page) {
  const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).analyze();
  const serious = results.violations.filter((v) => v.impact === "serious" || v.impact === "critical");
  expect(
    serious.map((v) => ({ id: v.id, impact: v.impact, nodes: v.nodes.map((n) => n.target.join(" ")) })),
  ).toEqual([]);
}

test("accessibility: dashboard, new quote form and public page", async ({ page, browser }) => {
  const { publicUrl } = await createSentQuote(page);

  await page.goto("/painel");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expectNoSeriousViolations(page);

  await page.goto("/painel/orcamentos/novo");
  await expect(page.getByLabel("Cliente", { exact: true })).toBeVisible();
  await expectNoSeriousViolations(page);

  const context = await browser.newContext({ ...devices["Pixel 7"], locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const client = await context.newPage();
  await client.goto(publicUrl);
  await expect(client.getByRole("heading", { level: 1 })).toContainText("Orçamento nº");
  await expect(client.getByRole("button", { name: "Aprovar orçamento" })).toBeVisible();
  await expectNoSeriousViolations(client);
  await context.close();
});
