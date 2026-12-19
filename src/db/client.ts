import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema> & { $client: Client };

/** Same driver for the local SQLite file (file:...) and Turso (libsql://...). */
export function createDb(url: string, authToken?: string): Db {
  const client = createClient({ url, authToken: authToken || undefined });
  return drizzle(client, { schema });
}

const globalForDb = globalThis as unknown as { orcamentoDb?: Db };

/**
 * Shared connection, created on first use so scripts can load the
 * environment before touching the database (and dev reloads reuse it).
 */
export function getDb(): Db {
  if (!globalForDb.orcamentoDb) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error("DATABASE_URL is not set. Run `npm run setup` or copy .env.example to .env.local.");
    globalForDb.orcamentoDb = createDb(url, process.env.DATABASE_AUTH_TOKEN);
  }
  return globalForDb.orcamentoDb;
}
