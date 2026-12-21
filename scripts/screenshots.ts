import { mkdirSync } from "node:fs";
import path from "node:path";
import { chromium, type BrowserContext, type Page } from "@playwright/test";

const BASE_URL = (process.env.BASE_URL ?? "http://localhost:3000").replace(/\/$/, "");
const OUT_DIR = path.join(process.cwd(), "docs", "screenshots");
const LOCALE = { locale: "pt-BR", timezoneId: "America/Sao_Paulo" } as const;

async function ready(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.evaluate(() => document.fonts.ready);
  // No loading skeletons left on the page.
  await page.locator('[role="status"][aria-label^="Carregando"]').waitFor({ state: "detached" });
}

async function save(page: Page, name: string, options: { fullPage?: boolean } = {}) {
  await ready(page);
  const file = path.join(OUT_DIR, name);
  await page.screenshot({ path: file, fullPage: options.fullPage ?? false });
  console.log(`Salvo: ${file}`);
}

/** Opens the first quote of the dashboard filtered by status and returns its detail path. */
async function openFirstQuote(page: Page, status: string) {
  await page.goto(`${BASE_URL}/painel?status=${status}`);
  const link = page.locator('a[href^="/painel/orcamentos/"]:not([href$="/novo"])').filter({ visible: true }).first();
  await link.waitFor();
  await link.click();
  await page.waitForURL(/\/painel\/orcamentos\/[^/]+$/);
  await page.getByRole("heading", { level: 1 }).waitFor();
}

async function publicUrlOf(page: Page) {
  const text = await page.getByText(/\/o\/[\w-]{32}$/).first().innerText();
  return text.trim();
}

async function main() {
  try {
    const res = await fetch(`${BASE_URL}/entrar`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  } catch (error) {
    console.error(`Servidor inacessível em ${BASE_URL} (${(error as Error).message}). Rode "npm run build && npm run start" e tente de novo.`);
    process.exit(1);
  }

  mkdirSync(OUT_DIR, { recursive: true });
  const browser = await chromium.launch();
  let desktop: BrowserContext | undefined;
  let mobile: BrowserContext | undefined;
  try {
    desktop = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, ...LOCALE });
    const page = await desktop.newPage();
    await page.goto(`${BASE_URL}/entrar`);
    await page.getByRole("button", { name: "Entrar com a conta de demonstração" }).click();
    await page.waitForURL(/\/painel/);
    await page.getByRole("heading", { level: 1 }).waitFor();
    await save(page, "painel.png");

    await openFirstQuote(page, "approved");
    await save(page, "orcamento.png");

    await openFirstQuote(page, "sent");
    const sentUrl = await publicUrlOf(page);
    await openFirstQuote(page, "approved");
    const approvedUrl = await publicUrlOf(page);

    const storageState = await desktop.storageState();
    mobile = await browser.newContext({
      viewport: { width: 375, height: 812 },
      deviceScaleFactor: 2,
      isMobile: true,
      hasTouch: true,
      storageState,
      ...LOCALE,
    });
    const phone = await mobile.newPage();

    await phone.goto(sentUrl);
    await phone.getByRole("heading", { level: 1 }).waitFor();
    await save(phone, "publico-celular.png", { fullPage: true });

    await phone.goto(approvedUrl);
    await phone.getByRole("heading", { name: "Pague o sinal com Pix" }).waitFor();
    await phone.getByRole("region", { name: "Resposta ao orçamento" }).evaluate((el) => el.scrollIntoView({ block: "start" }));
    await save(phone, "pix-celular.png");
  } finally {
    await desktop?.close();
    await mobile?.close();
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
