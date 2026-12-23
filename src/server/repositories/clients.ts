import { randomUUID } from "node:crypto";
import { and, count, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { clients, quotes, type Client } from "@/db/schema";
import type { ClientInput } from "@/domain/schemas";
import { ClientHasQuotesError, NotFoundError } from "../errors";

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

export async function listClients(db: Db, userId: string): Promise<Client[]> {
  const rows = await db.select().from(clients).where(eq(clients.userId, userId));
  return rows.sort((a, b) => collator.compare(a.name, b.name));
}

export async function createClient(db: Db, userId: string, input: ClientInput): Promise<Client> {
  const [row] = await db
    .insert(clients)
    .values({ id: randomUUID(), userId, ...input })
    .returning();
  return row;
}

export async function updateClient(db: Db, userId: string, id: string, input: ClientInput): Promise<Client> {
  const [row] = await db
    .update(clients)
    .set(input)
    .where(and(eq(clients.id, id), eq(clients.userId, userId)))
    .returning();
  if (!row) throw new NotFoundError("Cliente não encontrado.");
  return row;
}

export async function deleteClient(db: Db, userId: string, id: string): Promise<void> {
  const [usage] = await db.select({ total: count() }).from(quotes).where(and(eq(quotes.clientId, id), eq(quotes.userId, userId)));
  if (usage && usage.total > 0) throw new ClientHasQuotesError();
  const rows = await db
    .delete(clients)
    .where(and(eq(clients.id, id), eq(clients.userId, userId)))
    .returning({ id: clients.id });
  if (rows.length === 0) throw new NotFoundError("Cliente não encontrado.");
}
