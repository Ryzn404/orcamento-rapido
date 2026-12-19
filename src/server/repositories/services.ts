import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Db } from "@/db/client";
import { services, type Service } from "@/db/schema";
import type { ServiceInput } from "@/domain/schemas";
import { NotFoundError } from "../errors";

const collator = new Intl.Collator("pt-BR", { sensitivity: "base" });

export async function listServices(db: Db, userId: string): Promise<Service[]> {
  const rows = await db.select().from(services).where(eq(services.userId, userId));
  return rows.sort((a, b) => collator.compare(a.name, b.name));
}

export async function createService(db: Db, userId: string, input: ServiceInput): Promise<Service> {
  const [row] = await db
    .insert(services)
    .values({ id: randomUUID(), userId, ...input })
    .returning();
  return row;
}

export async function updateService(db: Db, userId: string, id: string, input: ServiceInput): Promise<Service> {
  const [row] = await db
    .update(services)
    .set(input)
    .where(and(eq(services.id, id), eq(services.userId, userId)))
    .returning();
  if (!row) throw new NotFoundError("Serviço não encontrado.");
  return row;
}

export async function deleteService(db: Db, userId: string, id: string): Promise<void> {
  const rows = await db
    .delete(services)
    .where(and(eq(services.id, id), eq(services.userId, userId)))
    .returning({ id: services.id });
  if (rows.length === 0) throw new NotFoundError("Serviço não encontrado.");
}
