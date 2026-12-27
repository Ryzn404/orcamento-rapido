import { revalidatePath } from "next/cache";
import { afterAll, beforeAll, beforeEach, describe, expect, test, vi } from "vitest";
import type { Db } from "@/db/client";
import { quoteVersion } from "@/domain/quote-status";
import { initialFormState, NOT_CONFIRMED } from "@/lib/form";
import {
  approveByToken,
  createQuote,
  getQuoteForOwner,
  requestChangesByToken,
  sendQuote,
} from "@/server/repositories/quotes";
import { createClientFor, createProvider, createSilentDb, createTestDb } from "@/test/db";
import { approveQuoteAction, requestChangesAction } from "./public-quote";
import { deleteDraftAction, markPaidAction, saveQuote, sendQuoteAction } from "./quotes";

const session = vi.hoisted(() => ({ userId: "" }));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`redirect to ${url}`);
  },
}));
vi.mock("@/server/session", () => ({
  requireUser: async () => ({ id: session.userId }),
  getCurrentUser: async () => null,
}));

let db: Db;
let cleanup: () => Promise<void>;
let clientId: string;

/** Chooses what getDb() returns. */
function useDb(current: Db) {
  (globalThis as { orcamentoDb?: Db }).orcamentoDb = current;
}

beforeAll(async () => {
  ({ db, cleanup } = await createTestDb());
  useDb(db);
});
afterAll(() => cleanup());
beforeEach(async () => {
  vi.mocked(revalidatePath).mockClear();
  session.userId = await createProvider(db);
  clientId = await createClientFor(db, session.userId);
});

const values = (terms = "") => ({
  clientId,
  items: [{ serviceId: null, description: "Visita técnica", unit: "un", quantity: "1", unitPrice: "120,00" }],
  discountType: "none",
  discountValue: "",
  validityDays: "15",
  depositPercent: "30",
  terms,
});

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
}

/** A sent quote and what identifies it on both screens. */
async function sentQuote(sentAt = new Date(Date.now() - 60_000)) {
  const input = {
    clientId,
    items: [{ serviceId: null, description: "Visita técnica", unit: "un", quantityMilli: 1000, unitPriceCents: 12000 }],
    discount: null,
    validityDays: 15,
    depositPercent: 30,
    terms: "",
  };
  const draft = await createQuote(db, session.userId, input, sentAt);
  const quote = await sendQuote(db, session.userId, draft.id, sentAt, quoteVersion(draft));
  return { ...quote, version: String(quoteVersion(quote)), sentAt };
}

describe("saveQuote", () => {
  test("shows the client's request instead of overwriting it, and saves on the second try", async () => {
    const quote = await sentQuote();
    await requestChangesByToken(db, quote.publicToken, "Tira a visita", new Date(), quote.sentAt);

    const payload = JSON.stringify(values("Novo texto"));
    const state = await saveQuote(quote.id, initialFormState, form({ payload, version: quote.version }));
    expect(state.message).toContain("O cliente pediu um ajuste enquanto você editava: “Tira a visita”.");
    expect((await getQuoteForOwner(db, session.userId, quote.id))?.status).toBe("changes_requested");

    const again = saveQuote(quote.id, state, form({ payload, version: state.values!.version }));
    await expect(again).rejects.toThrow(`redirect to /painel/orcamentos/${quote.id}`);
    expect(await getQuoteForOwner(db, session.userId, quote.id)).toMatchObject({ status: "sent", terms: "Novo texto" });
  });

  test("creates a quote and goes to it", async () => {
    const created = saveQuote(null, initialFormState, form({ payload: JSON.stringify(values()) }));
    await expect(created).rejects.toThrow(/^redirect to \/painel\/orcamentos\//);
  });
});

describe("sendQuoteAction", () => {
  test("refreshes the page instead of sending a quote that changed meanwhile", async () => {
    const quote = await sentQuote();
    await requestChangesByToken(db, quote.publicToken, "Tira a visita", new Date(), quote.sentAt);
    const state = await sendQuoteAction(quote.id, Number(quote.version));
    expect(state.message).toBe("Este orçamento mudou depois que você abriu a página. Confira a versão atual.");
    expect(revalidatePath).toHaveBeenCalledWith(`/painel/orcamentos/${quote.id}`);
    expect((await getQuoteForOwner(db, session.userId, quote.id))?.status).toBe("changes_requested");
  });
});

describe("client answers", () => {
  test("a second tab that answers later is refreshed to show the answer that counted", async () => {
    const quote = await sentQuote();
    await approveByToken(db, quote.publicToken, "Carla", new Date(), quote.sentAt);
    const state = await approveQuoteAction(quote.publicToken, quote.sentAt.getTime(), initialFormState, form({ name: "Carla" }));
    expect(state.message).toBe("Este orçamento já foi respondido.");
    expect(revalidatePath).toHaveBeenCalledWith(`/o/${quote.publicToken}`);
  });

  test("a page left open past the validity is refreshed too", async () => {
    const quote = await sentQuote(new Date(Date.now() - 40 * 86_400_000));
    const answer = form({ message: "Ainda dá?" });
    const state = await requestChangesAction(quote.publicToken, quote.sentAt.getTime(), initialFormState, answer);
    expect(state.message).toContain("Este orçamento expirou.");
    expect(revalidatePath).toHaveBeenCalledWith(`/o/${quote.publicToken}`);
  });
});

test("when the database does not answer, nobody is told that it worked, or that it did not", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {}); // each failure goes to the log
  const silent = await createSilentDb();
  useDb(silent.db);
  const states = await Promise.all([
    saveQuote(null, initialFormState, form({ payload: JSON.stringify(values()) })),
    sendQuoteAction("quote", 1),
    markPaidAction("quote"),
    deleteDraftAction("quote"),
    approveQuoteAction("token", 1, initialFormState, form({ name: "Carla" })),
    requestChangesAction("token", 1, initialFormState, form({ message: "Ainda dá?" })),
  ]);
  useDb(db);
  silent.cleanup();
  expect(states.map(({ message }) => message)).toEqual(states.map(() => NOT_CONFIRMED));
});
