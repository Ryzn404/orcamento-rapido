import { randomBytes, randomUUID } from "node:crypto";
import { loadEnvConfig } from "@next/env";
import { hashPassword } from "better-auth/crypto";
import { eq } from "drizzle-orm";
import { getDb } from "../src/db/client";
import { account, clients, providerProfiles, quoteItems, quotes, services, user } from "../src/db/schema";
import { buildSeed } from "../src/server/seed-data";

async function main() {
  loadEnvConfig(process.cwd());
  const db = getDb();
  const now = new Date();
  const seed = buildSeed(now);
  const passwordHash = await hashPassword(seed.owner.password);
  const userId = randomUUID();

  await db.transaction(async (tx) => {
    // Remove only the demo user's data. quote.client_id is ON DELETE RESTRICT,
    // so quotes (and their items, by cascade) go before clients.
    const existing = await tx.select({ id: user.id }).from(user).where(eq(user.email, seed.owner.email));
    for (const { id } of existing) {
      await tx.delete(quotes).where(eq(quotes.userId, id));
      await tx.delete(clients).where(eq(clients.userId, id));
      await tx.delete(services).where(eq(services.userId, id));
      await tx.delete(providerProfiles).where(eq(providerProfiles.userId, id));
      await tx.delete(user).where(eq(user.id, id)); // sessions and accounts cascade
    }

    await tx.insert(user).values({
      id: userId,
      name: seed.owner.name,
      email: seed.owner.email,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    });
    await tx.insert(account).values({
      id: randomUUID(),
      accountId: userId,
      providerId: "credential",
      userId,
      password: passwordHash,
    });
    await tx.insert(providerProfiles).values({
      userId,
      ...seed.profile,
      nextQuoteNumber: seed.quotes.length + 1,
    });

    const serviceIds = seed.services.map(() => randomUUID());
    await tx.insert(services).values(seed.services.map((s, i) => ({ id: serviceIds[i], userId, ...s })));

    const clientIds = seed.clients.map(() => randomUUID());
    await tx.insert(clients).values(seed.clients.map((c, i) => ({ id: clientIds[i], userId, ...c })));

    for (const [index, quote] of seed.quotes.entries()) {
      const quoteId = randomUUID();
      const updatedAt = [quote.paidAt, quote.approvedAt, quote.changesRequestedAt, quote.viewedAt, quote.sentAt]
        .filter((d): d is Date => d !== null)
        .reduce((latest, d) => (d > latest ? d : latest), quote.createdAt);
      await tx.insert(quotes).values({
        id: quoteId,
        userId,
        number: index + 1,
        clientId: clientIds[quote.clientIndex],
        publicToken: randomBytes(24).toString("base64url"),
        status: quote.status,
        discountType: quote.discount?.type ?? null,
        discountValue: quote.discount ? (quote.discount.type === "percent" ? quote.discount.basisPoints : quote.discount.cents) : 0,
        validityDays: quote.validityDays,
        depositPercent: quote.depositPercent,
        terms: quote.terms,
        subtotalCents: quote.totals.subtotalCents,
        discountCents: quote.totals.discountCents,
        totalCents: quote.totals.totalCents,
        depositCents: quote.totals.depositCents,
        createdAt: quote.createdAt,
        updatedAt,
        sentAt: quote.sentAt,
        expiresAt: quote.expiresAt,
        viewedAt: quote.viewedAt,
        approvedAt: quote.approvedAt,
        approvedByName: quote.approvedByName,
        changesRequestedAt: quote.changesRequestedAt,
        changesRequestMessage: quote.changesRequestMessage,
        paidAt: quote.paidAt,
      });
      await tx.insert(quoteItems).values(
        quote.items.map((item, position) => ({
          id: randomUUID(),
          quoteId,
          position,
          serviceId: item.serviceIndex !== undefined ? serviceIds[item.serviceIndex] : null,
          description: item.description,
          unit: item.unit,
          quantityMilli: item.quantityMilli,
          unitPriceCents: item.unitPriceCents,
          totalCents: quote.totals.lineTotals[position],
        })),
      );
    }
  });

  const counts = seed.quotes.reduce<Record<string, number>>((acc, q) => ({ ...acc, [q.status]: (acc[q.status] ?? 0) + 1 }), {});
  console.log(`Conta de demonstração: ${seed.owner.email} / ${seed.owner.password}`);
  console.log(`${seed.profile.businessName} (${seed.profile.city}): ${seed.services.length} serviços, ${seed.clients.length} clientes, ${seed.quotes.length} orçamentos.`);
  console.log(`Status armazenados: ${Object.entries(counts).map(([s, n]) => `${s} ${n}`).join(", ")}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
