import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { Db } from "@/db/client";
import { effectiveStatus, quoteVersion, QuoteTransitionError } from "@/domain/quote-status";
import type { QuoteInput } from "@/domain/schemas";
import { createClientFor, createProvider, createServiceFor, createTestDb } from "@/test/db";
import { NotFoundError } from "../errors";
import {
  approveByToken,
  approvedTotalForMonth,
  countByStatus,
  createQuote,
  deleteDraft,
  getQuoteByToken,
  getQuoteForOwner,
  listQuotes,
  markQuotePaid,
  recordViewByToken,
  requestChangesByToken,
  sendQuote,
  updateQuote,
} from "./quotes";

let db: Db;
let cleanup: () => Promise<void>;

beforeAll(async () => {
  ({ db, cleanup } = await createTestDb());
});
afterAll(() => cleanup());

const DAY = 86_400_000;
const now = new Date("2026-12-19T15:00:00Z");

function input(clientId: string, overrides: Partial<QuoteInput> = {}): QuoteInput {
  return {
    clientId,
    items: [
      { serviceId: null, description: "Instalação de tomada", unit: "ponto", quantityMilli: 2000, unitPriceCents: 8500 },
      { serviceId: null, description: "Passagem de fiação", unit: "metro", quantityMilli: 1500, unitPriceCents: 1850 },
    ],
    discount: { type: "percent", basisPoints: 1000 },
    validityDays: 15,
    depositPercent: 30,
    terms: "Restante na conclusão.",
    ...overrides,
  };
}

async function setup() {
  const userId = await createProvider(db);
  const clientId = await createClientFor(db, userId);
  return { userId, clientId };
}

/** The version the client has on screen, identified by its send date. */
async function seenSentAt(token: string): Promise<Date> {
  return (await getQuoteByToken(db, token))!.sentAt!;
}

/** What the provider has on screen: the version that an edit or a new send starts from. */
async function ownerVersion(userId: string, id: string): Promise<number> {
  return quoteVersion((await getQuoteForOwner(db, userId, id))!);
}

describe("createQuote", () => {
  test("numbers quotes sequentially per provider", async () => {
    const a = await setup();
    const b = await setup();
    const q1 = await createQuote(db, a.userId, input(a.clientId), now);
    const q2 = await createQuote(db, a.userId, input(a.clientId), now);
    const q3 = await createQuote(db, b.userId, input(b.clientId), now);
    expect([q1.number, q2.number, q3.number]).toEqual([1, 2, 1]);
  });

  test("quotes created at the same time wait for each other", async () => {
    const { userId, clientId } = await setup();
    const created = await Promise.all(Array.from({ length: 5 }, () => createQuote(db, userId, input(clientId), now)));
    expect(created.map((quote) => quote.number).sort()).toEqual([1, 2, 3, 4, 5]);
  });

  test("stores the totals computed on the server, items in order and an unguessable token", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    expect(quote).toMatchObject({
      status: "draft",
      subtotalCents: 19775,
      discountCents: 1978,
      totalCents: 17797,
      depositCents: 5339,
      discountType: "percent",
      discountValue: 1000,
    });
    expect(quote.publicToken.length).toBeGreaterThanOrEqual(32);
    const full = await getQuoteForOwner(db, userId, quote.id);
    expect(full?.items.map((i) => [i.position, i.totalCents])).toEqual([
      [0, 17000],
      [1, 2775],
    ]);
    expect(full?.client.name).toBe("Carla Mendes");
    expect(full?.profile.businessName).toBe("Prestador Serviços");
  });

  test("refuses another provider's client and drops another provider's service", async () => {
    const a = await setup();
    const b = await setup();
    await expect(createQuote(db, a.userId, input(b.clientId), now)).rejects.toBeInstanceOf(NotFoundError);

    const foreignService = await createServiceFor(db, b.userId);
    const ownService = await createServiceFor(db, a.userId);
    const items = input(a.clientId).items;
    const quote = await createQuote(
      db,
      a.userId,
      input(a.clientId, { items: [{ ...items[0], serviceId: foreignService }, { ...items[1], serviceId: ownService }] }),
      now,
    );
    const full = await getQuoteForOwner(db, a.userId, quote.id);
    expect(full?.items.map((i) => i.serviceId)).toEqual([null, ownService]);
  });
});

describe("ownership", () => {
  test("another provider cannot read, edit, send, pay or delete a quote", async () => {
    const a = await setup();
    const b = await setup();
    const quote = await createQuote(db, a.userId, input(a.clientId), now);
    expect(await getQuoteForOwner(db, b.userId, quote.id)).toBeNull();
    await expect(updateQuote(db, b.userId, quote.id, input(b.clientId), now, quoteVersion(quote))).rejects.toBeInstanceOf(NotFoundError);
    await expect(sendQuote(db, b.userId, quote.id, now, quoteVersion(quote))).rejects.toBeInstanceOf(NotFoundError);
    await expect(markQuotePaid(db, b.userId, quote.id, now)).rejects.toBeInstanceOf(NotFoundError);
    await expect(deleteDraft(db, b.userId, quote.id)).rejects.toBeInstanceOf(NotFoundError);
  });
});

describe("life cycle", () => {
  test("drafts are not public; sent quotes are", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    expect(await getQuoteByToken(db, quote.publicToken)).toBeNull();
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    expect((await getQuoteByToken(db, quote.publicToken))?.status).toBe("sent");
  });

  test("the owner opening the link does not count as a view", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    const seen = await seenSentAt(quote.publicToken);
    expect(await recordViewByToken(db, quote.publicToken, now, userId, seen)).toBe(false);
    expect(await recordViewByToken(db, quote.publicToken, now, null, seen)).toBe(true);
    expect(await recordViewByToken(db, quote.publicToken, now, null, seen)).toBe(false);
    expect((await getQuoteByToken(db, quote.publicToken))?.status).toBe("viewed");
  });

  test("a view counts only for the version that was on the client's screen", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    const first = await seenSentAt(quote.publicToken);
    const later = new Date(now.getTime() + DAY);
    await updateQuote(db, userId, quote.id, input(clientId), later, await ownerVersion(userId, quote.id));

    expect(await recordViewByToken(db, quote.publicToken, later, null, first)).toBe(false);
    expect((await getQuoteByToken(db, quote.publicToken))?.viewedAt).toBeNull();
    expect(await recordViewByToken(db, quote.publicToken, later, null, later)).toBe(true);
  });

  test("an edit does not overwrite what the client asked meanwhile", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    const opened = await ownerVersion(userId, quote.id);
    const later = new Date(now.getTime() + 60_000);
    await requestChangesByToken(db, quote.publicToken, "Tira a fiação", later, await seenSentAt(quote.publicToken));

    await expect(updateQuote(db, userId, quote.id, input(clientId), later, opened)).rejects.toMatchObject({ code: "stale" });
    await expect(sendQuote(db, userId, quote.id, later, opened)).rejects.toMatchObject({ code: "stale" });
    expect(await getQuoteForOwner(db, userId, quote.id)).toMatchObject({
      status: "changes_requested",
      changesRequestMessage: "Tira a fiação",
    });

    const seen = await ownerVersion(userId, quote.id);
    await expect(updateQuote(db, userId, quote.id, input(clientId), later, seen)).resolves.toMatchObject({ status: "sent" });
  });

  test("two tabs editing the same draft: the second one is told, not saved over the first", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    const opened = quoteVersion(quote);
    const later = new Date(now.getTime() + 60_000);
    await updateQuote(db, userId, quote.id, input(clientId, { terms: "Aba 1" }), later, opened);
    await expect(
      updateQuote(db, userId, quote.id, input(clientId, { terms: "Aba 2" }), later, opened),
    ).rejects.toMatchObject({ code: "stale" });
    expect((await getQuoteForOwner(db, userId, quote.id))?.terms).toBe("Aba 1");
  });

  test("the client opening the link does not get in the way of an edit", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    const opened = await ownerVersion(userId, quote.id);
    const later = new Date(now.getTime() + 60_000);
    await recordViewByToken(db, quote.publicToken, later, null, await seenSentAt(quote.publicToken));
    await expect(updateQuote(db, userId, quote.id, input(clientId), later, opened)).resolves.toMatchObject({ status: "sent" });
  });

  test("approving twice keeps the first approval", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    await approveByToken(db, quote.publicToken, "Carla Mendes", now, await seenSentAt(quote.publicToken));
    await expect(approveByToken(db, quote.publicToken, "Outra Pessoa", now, await seenSentAt(quote.publicToken))).rejects.toBeInstanceOf(
      QuoteTransitionError,
    );
    const stored = await getQuoteByToken(db, quote.publicToken);
    expect(stored).toMatchObject({ status: "approved", approvedByName: "Carla Mendes", approvedAt: now });
  });

  test("refuses an answer to a version the client did not see", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    const seen = await seenSentAt(quote.publicToken);
    const later = new Date(now.getTime() + DAY);
    const items = input(clientId).items.map((item) => ({ ...item, unitPriceCents: item.unitPriceCents * 2 }));
    await updateQuote(db, userId, quote.id, input(clientId, { items }), later, await ownerVersion(userId, quote.id));

    await expect(approveByToken(db, quote.publicToken, "Carla", later, seen)).rejects.toMatchObject({ code: "stale" });
    await expect(requestChangesByToken(db, quote.publicToken, "Ajuste", later, seen)).rejects.toMatchObject({
      code: "stale",
    });
    expect((await getQuoteByToken(db, quote.publicToken))?.status).toBe("sent");

    const current = await seenSentAt(quote.publicToken);
    await expect(approveByToken(db, quote.publicToken, "Carla", later, current)).resolves.toMatchObject({
      status: "approved",
    });
  });

  test("editing a quote with changes requested sends it again with the new values", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    await requestChangesByToken(db, quote.publicToken, "Pode tirar a fiação?", now, await seenSentAt(quote.publicToken));
    const later = new Date(now.getTime() + DAY);
    const items = input(clientId).items.slice(0, 1);
    const updated = await updateQuote(
      db,
      userId,
      quote.id,
      input(clientId, { items, discount: null }),
      later,
      await ownerVersion(userId, quote.id),
    );
    expect(updated).toMatchObject({ status: "sent", sentAt: later, totalCents: 17000, viewedAt: null });
    const full = await getQuoteForOwner(db, userId, quote.id);
    expect(full?.items).toHaveLength(1);
  });

  test("approved quotes cannot be edited; paid needs approval first", async () => {
    const { userId, clientId } = await setup();
    const quote = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, quote.id, now, quoteVersion(quote));
    await expect(markQuotePaid(db, userId, quote.id, now)).rejects.toBeInstanceOf(QuoteTransitionError);
    await approveByToken(db, quote.publicToken, "Carla", now, await seenSentAt(quote.publicToken));
    await expect(updateQuote(db, userId, quote.id, input(clientId), now, await ownerVersion(userId, quote.id))).rejects.toBeInstanceOf(QuoteTransitionError);
    const paid = await markQuotePaid(db, userId, quote.id, now);
    expect(paid.status).toBe("paid");
  });

  test("only drafts can be deleted", async () => {
    const { userId, clientId } = await setup();
    const draft = await createQuote(db, userId, input(clientId), now);
    const sent = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, sent.id, now, quoteVersion(sent));
    await deleteDraft(db, userId, draft.id);
    expect(await getQuoteForOwner(db, userId, draft.id)).toBeNull();
    await expect(deleteDraft(db, userId, sent.id)).rejects.toBeInstanceOf(QuoteTransitionError);
  });
});

describe("dashboard queries", () => {
  test("filters by effective status, counts agree with effectiveStatus, and sums the month", async () => {
    const { userId, clientId } = await setup();
    const longAgo = new Date(now.getTime() - 40 * DAY); // early November
    const lastMonth = new Date("2026-11-20T15:00:00Z");

    const expired = await createQuote(db, userId, input(clientId), longAgo);
    await sendQuote(db, userId, expired.id, longAgo, quoteVersion(expired));

    const open = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, open.id, now, quoteVersion(open));

    await createQuote(db, userId, input(clientId), now); // draft

    const approvedNow = await createQuote(db, userId, input(clientId), now);
    await sendQuote(db, userId, approvedNow.id, now, quoteVersion(approvedNow));
    await approveByToken(db, approvedNow.publicToken, "Carla", now, await seenSentAt(approvedNow.publicToken));

    const paidNow = await createQuote(db, userId, input(clientId, { discount: null }), now);
    await sendQuote(db, userId, paidNow.id, now, quoteVersion(paidNow));
    await approveByToken(db, paidNow.publicToken, "Carla", now, await seenSentAt(paidNow.publicToken));
    await markQuotePaid(db, userId, paidNow.id, now);

    const approvedLastMonth = await createQuote(db, userId, input(clientId), lastMonth);
    await sendQuote(db, userId, approvedLastMonth.id, lastMonth, quoteVersion(approvedLastMonth));
    await approveByToken(db, approvedLastMonth.publicToken, "Carla", lastMonth, await seenSentAt(approvedLastMonth.publicToken));

    const expiredList = await listQuotes(db, userId, { status: "expired" }, now);
    expect(expiredList.map((q) => q.id)).toEqual([expired.id]);
    const sentList = await listQuotes(db, userId, { status: "sent" }, now);
    expect(sentList.map((q) => q.id)).toEqual([open.id]);
    expect(sentList[0].clientName).toBe("Carla Mendes");

    const all = await listQuotes(db, userId, {}, now);
    expect(all).toHaveLength(6);
    const counts = await countByStatus(db, userId, now);
    const expected: Record<string, number> = {};
    for (const q of all) {
      const status = effectiveStatus(q, now);
      expected[status] = (expected[status] ?? 0) + 1;
    }
    expect(counts).toMatchObject(expected);
    expect(counts).toMatchObject({ expired: 1, sent: 1, draft: 1, approved: 2, paid: 1 });

    expect(await approvedTotalForMonth(db, userId, now)).toBe(17797 + 19775);
  });
});
