import { expect, test, type Page } from "@playwright/test";
import { loginAsDemo } from "./helpers";

/** Rows that hide something at the side, and links or buttons with the text in two lines. */
function squeezed(page: Page) {
  return page.evaluate(() => {
    const found: string[] = [];
    for (const element of document.querySelectorAll<HTMLElement>("header, nav, main")) {
      if (element.scrollWidth > element.clientWidth + 1) found.push(`${element.tagName}: ${element.textContent!.slice(0, 40)}`);
    }
    for (const element of document.querySelectorAll<HTMLElement>("header a, header button, main button")) {
      const text = document.createRange();
      text.selectNodeContents(element);
      if (!element.querySelector("svg") && text.getBoundingClientRect().height > 30) found.push(`two lines: ${element.textContent}`);
    }
    return found;
  });
}

test("the header, the menu and the filters fit on small phones", async ({ page }) => {
  const check = async (path: string) => {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    for (const width of [320, 360, 768]) {
      await page.setViewportSize({ width, height: 700 });
      expect.soft(await squeezed(page), `${path} at ${width}px`).toEqual([]);
    }
  };
  await check("/");
  await loginAsDemo(page);
  for (const path of ["/painel", "/painel/catalogo", "/painel/orcamentos/novo"]) await check(path);
});
