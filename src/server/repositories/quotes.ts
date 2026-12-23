import { randomBytes, randomUUID } from "node:crypto";
import { and, asc, count, desc, eq, gte, inArray, lt, ne, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import {
  clients,
  providerProfiles,
  quoteItems,
  quotes,
  services,
  type Client,
  type ProviderProfile,
  type Quote,
  type QuoteItem,
} from "@/db/schema";
import { monthRange } from "@/domain/dates";
import { calcQuoteTotals } from "@/domain/quote-calc";
import {
  afterEdit,
  approve,
  markPaid,
  markSent,
  QUOTE_STATUSES,
  quoteVersion,
  QuoteTransitionError,
  recordView,
  requestChanges,
  type QuotePatch,
  type QuoteStatus,
} from "@/domain/quote-status";
import type { QuoteInput } from "@/domain/schemas";
import { NotFoundError } from "../errors";

export type QuoteWithRelations = Quote & { items: QuoteItem[]; client: Client; profile: ProviderProfile };

type Tx = Parameters<Parameters<Db["transaction"]>[0]>[0];
type Executor = Db | Tx;

/** 24 random bytes → 32 base64url characters (192 bits): not guessable. */
function newPublicToken(): string {
  return randomBytes(24).toString("base64url");
}

/** Mirror of effectiveStatus() for SQL filters and counts. */
export function effectiveStatusSql(now: Date) {
  return sql<QuoteStatus>`case when ${quotes.status} in ('sent', 'viewed') and ${quotes.expiresAt} < ${now.getTime()} then 'expired' else ${quotes.status} end`;
}

async function assertClientOwned(tx: Executor, userId: string, clientId: string): Promise<void> {
  const [client] = await tx
    .select({ id: clients.id })
    .from(clients)
    .where(and(eq(clients.id, clientId), eq(clients.userId, userId)));
  if (!client) throw new NotFoundError("Cliente não encontrado.");
}

/** Quote columns and item rows derived from the validated form, totals computed here. */
async function buildRows(tx: Executor, userId: string, input: QuoteInput) {
  const requested = [...new Set(input.items.map((i) => i.serviceId).filter((id): id is string => !!id))];
  const owned = requested.length
    ? new Set(
        (
          await tx
            .select({ id: services.id })
            .from(services)
            .where(and(eq(services.userId, userId), inArray(services.id, requested)))
        ).map((s) => s.id),
      )
    : new Set<string>();

  const totals = calcQuoteTotals(input);
  const quote = {
    clientId: input.clientId,
    discountType: input.discount?.type ?? null,
    discountValue: input.discount ? (input.discount.type === "percent" ? input.discount.basisPoints : input.discount.cents) : 0,
    validityDays: input.validityDays,
    depositPercent: input.depositPercent,
    terms: input.terms,
    subtotalCents: totals.subtotalCents,
    discountCents: totals.discountCents,
    totalCents: totals.totalCents,
    depositCents: totals.depositCents,
  };
  const items = input.items.map((item, position) => ({
    id: randomUUID(),
    position,
    serviceId: item.serviceId && owned.has(item.serviceId) ? item.serviceId : null,
    description: item.description,
    unit: item.unit,
    quantityMilli: item.quantityMilli,
    unitPriceCents: item.unitPriceCents,
    totalCents: totals.lineTotals[position],
  }));
  return { quote, items };
}

export async function createQuote(db: Db, userId: string, input: QuoteInput, now: Date): Promise<Quote> {
  return db.transaction(async (tx) => {
    await assertClientOwned(tx, userId, input.clientId);
    const [counter] = await tx
      .update(providerProfiles)
      .set({ nextQuoteNumber: sql`${providerProfiles.nextQuoteNumber} + 1` })
      .where(eq(providerProfiles.userId, userId))
      .returning({ next: providerProfiles.nextQuoteNumber });
    if (!counter) throw new NotFoundError("Complete seu perfil antes de criar orçamentos.");

    const id = randomUUID();
    const { quote, items } = await buildRows(tx, userId, input);
    const [row] = await tx
      .insert(quotes)
      .values({
        id,
        userId,
        number: counter.next - 1,
        publicToken: newPublicToken(),
        status: "draft",
        createdAt: now,
        updatedAt: now,
        ...quote,
      })
      .returning();
    await tx.insert(quoteItems).values(items.map((item) => ({ ...item, quoteId: id })));
    return row;
  });
}

async function findOwned(tx: Executor, userId: string, id: string): Promise<Quote> {
  const [quote] = await tx
    .select()
    .from(quotes)
    .where(and(eq(quotes.id, id), eq(quotes.userId, userId)));
  if (!quote) throw new NotFoundError("Orçamento não encontrado.");
  return quote;
}

/** Refuses to act on a quote that changed after the provider opened the page (see quoteVersion). */
function assertSeen(quote: Quote, seenVersion: number): void {
  if (quoteVersion(quote) !== seenVersion) {
    throw new QuoteTransitionError("stale", "Este orçamento mudou depois que você abriu a página. Confira a versão atual.");
  }
}

export async function updateQuote(
  db: Db,
  userId: string,
  id: string,
  input: QuoteInput,
  now: Date,
  seenVersion: number,
): Promise<Quote> {
  return db.transaction(async (tx) => {
    const current = await findOwned(tx, userId, id);
    // the new validity applies when the edit re-sends the quote
    const patch = afterEdit({ ...current, validityDays: input.validityDays }, now);
    assertSeen(current, seenVersion);
    await assertClientOwned(tx, userId, input.clientId);
    const { quote, items } = await buildRows(tx, userId, input);
    const [row] = await tx
      .update(quotes)
      .set({ ...quote, ...patch, updatedAt: now })
      .where(eq(quotes.id, id))
      .returning();
    await tx.delete(quoteItems).where(eq(quoteItems.quoteId, id));
    await tx.insert(quoteItems).values(items.map((item) => ({ ...item, quoteId: id })));
    return row;
  });
}

/** Applies a patch only if the status did not change meanwhile (double clicks, two tabs). */
async function applyPatch(db: Db, quote: Quote, patch: QuotePatch, now: Date): Promise<Quote> {
  const [row] = await db
    .update(quotes)
    .set({ ...patch, updatedAt: now })
    .where(and(eq(quotes.id, quote.id), eq(quotes.status, quote.status)))
    .returning();
  if (!row) throw new QuoteTransitionError("not_allowed", "Este orçamento acabou de mudar. Recarregue a página.");
  return row;
}

export async function sendQuote(db: Db, userId: string, id: string, now: Date, seenVersion: number): Promise<Quote> {
  const quote = await findOwned(db, userId, id);
  const patch = markSent(quote, now);
  assertSeen(quote, seenVersion);
  return applyPatch(db, quote, patch, now);
}

export async function markQuotePaid(db: Db, userId: string, id: string, now: Date): Promise<Quote> {
  const quote = await findOwned(db, userId, id);
  return applyPatch(db, quote, markPaid(quote, now), now);
}

export async function deleteDraft(db: Db, userId: string, id: string): Promise<void> {
  const quote = await findOwned(db, userId, id);
  if (quote.status !== "draft") {
    throw new QuoteTransitionError("not_allowed", "Só rascunhos podem ser excluídos.");
  }
  await db.delete(quotes).where(and(eq(quotes.id, id), eq(quotes.status, "draft")));
}

export async function getQuoteForOwner(db: Db, userId: string, id: string): Promise<QuoteWithRelations | null> {
  const quote = await db.query.quotes.findFirst({
    where: and(eq(quotes.id, id), eq(quotes.userId, userId)),
    with: { items: { orderBy: [asc(quoteItems.position)] }, client: true, profile: true },
  });
  return quote ?? null;
}

/** Public access by token. Drafts are never public. */
export async function getQuoteByToken(db: Db, token: string): Promise<QuoteWithRelations | null> {
  const quote = await db.query.quotes.findFirst({
    where: and(eq(quotes.publicToken, token), ne(quotes.status, "draft")),
    with: { items: { orderBy: [asc(quoteItems.position)] }, client: true, profile: true },
  });
  return quote ?? null;
}

async function findPublic(db: Db, token: string): Promise<Quote> {
  const [quote] = await db
    .select()
    .from(quotes)
    .where(and(eq(quotes.publicToken, token), ne(quotes.status, "draft")));
  if (!quote) throw new NotFoundError("Orçamento não encontrado.");
  return quote;
}

/**
 * Returns true when this call marked the quote as viewed. The owner does not count, and neither
 * does a version that is no longer the current one (`seenSentAt`, as in applyAnswer).
 */
export async function recordViewByToken(
  db: Db,
  token: string,
  now: Date,
  viewerUserId: string | null,
  seenSentAt: Date,
): Promise<boolean> {
  const quote = await findPublic(db, token).catch(() => null);
  if (!quote || quote.userId === viewerUserId) return false;
  const patch = recordView(quote, now);
  if (!patch) return false;
  const rows = await db
    .update(quotes)
    .set({ ...patch, updatedAt: now })
    .where(and(eq(quotes.id, quote.id), eq(quotes.status, "sent"), eq(quotes.sentAt, seenSentAt)))
    .returning({ id: quotes.id });
  return rows.length > 0;
}

/**
 * Records the client's answer only if the quote is still the version on their screen, identified
 * by its send date: an edit sends the quote again, so nobody approves values they did not see.
 */
async function applyAnswer(db: Db, quote: Quote, patch: QuotePatch, now: Date, seenSentAt: Date): Promise<Quote> {
  const [row] = await db
    .update(quotes)
    .set({ ...patch, updatedAt: now })
    .where(and(eq(quotes.id, quote.id), inArray(quotes.status, ["sent", "viewed"]), eq(quotes.sentAt, seenSentAt)))
    .returning();
  if (!row) {
    throw new QuoteTransitionError(
      "stale",
      "O prestador atualizou este orçamento. Confira os novos valores antes de responder.",
    );
  }
  return row;
}

export async function approveByToken(
  db: Db,
  token: string,
  name: string,
  now: Date,
  seenSentAt: Date,
): Promise<Quote> {
  const quote = await findPublic(db, token);
  return applyAnswer(db, quote, approve(quote, name, now), now, seenSentAt);
}

export async function requestChangesByToken(
  db: Db,
  token: string,
  message: string,
  now: Date,
  seenSentAt: Date,
): Promise<Quote> {
  const quote = await findPublic(db, token);
  return applyAnswer(db, quote, requestChanges(quote, message, now), now, seenSentAt);
}

export type QuoteListItem = Pick<
  Quote,
  "id" | "number" | "status" | "expiresAt" | "validityDays" | "totalCents" | "createdAt" | "updatedAt"
> & { clientName: string; effectiveStatus: QuoteStatus };

export async function listQuotes(
  db: Db,
  userId: string,
  filter: { status?: QuoteStatus },
  now: Date,
): Promise<QuoteListItem[]> {
  const effective = effectiveStatusSql(now);
  return db
    .select({
      id: quotes.id,
      number: quotes.number,
      status: quotes.status,
      expiresAt: quotes.expiresAt,
      validityDays: quotes.validityDays,
      totalCents: quotes.totalCents,
      createdAt: quotes.createdAt,
      updatedAt: quotes.updatedAt,
      clientName: clients.name,
      effectiveStatus: effective,
    })
    .from(quotes)
    .innerJoin(clients, eq(clients.id, quotes.clientId))
    .where(and(eq(quotes.userId, userId), filter.status ? eq(effective, filter.status) : undefined))
    .orderBy(desc(quotes.updatedAt), desc(quotes.number));
}

export async function countByStatus(db: Db, userId: string, now: Date): Promise<Record<QuoteStatus, number>> {
  const effective = effectiveStatusSql(now);
  const rows = await db
    .select({ status: effective, total: count() })
    .from(quotes)
    .where(eq(quotes.userId, userId))
    .groupBy(effective);
  const counts = Object.fromEntries(QUOTE_STATUSES.map((s) => [s, 0])) as Record<QuoteStatus, number>;
  for (const row of rows) counts[row.status] = row.total;
  return counts;
}

/** Sum of totals approved in the current São Paulo month (approved or already paid). */
export async function approvedTotalForMonth(db: Db, userId: string, now: Date): Promise<number> {
  const { start, end } = monthRange(now);
  const [row] = await db
    .select({ total: sql<number>`coalesce(sum(${quotes.totalCents}), 0)` })
    .from(quotes)
    .where(
      and(
        eq(quotes.userId, userId),
        inArray(quotes.status, ["approved", "paid"]),
        gte(quotes.approvedAt, start),
        lt(quotes.approvedAt, end),
      ),
    );
  return Number(row?.total ?? 0);
}
