import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema> & { $client: Client };

const LONGEST_WAIT_MS = 1000;

function isBusy(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === "SQLITE_BUSY";
}

/**
 * SQLite takes one writer at a time and answers SQLITE_BUSY to the others. The driver's own timeout
 * would block the event loop, and with it the transaction it waits for, so the waiting is done here:
 * a statement or a transaction that finds the database busy did nothing yet and can be tried again.
 */
function waitWhileBusy(client: Client): Client {
  const retried = new Set<PropertyKey>(["execute", "batch", "transaction"]);
  return new Proxy(client, {
    get(target, name) {
      const value: unknown = Reflect.get(target, name, target);
      if (typeof value !== "function") return value;
      if (!retried.has(name)) return value.bind(target);
      return async (...args: unknown[]) => {
        for (let wait = 10; ; wait *= 2) {
          try {
            return await value.apply(target, args);
          } catch (error) {
            if (!isBusy(error) || wait > LONGEST_WAIT_MS) throw error;
            await new Promise((resolve) => setTimeout(resolve, wait * (0.5 + Math.random() / 2)));
          }
        }
      };
    },
  });
}

/** Same driver for the local SQLite file (file:...) and Turso (libsql://...). */
export function createDb(url: string, authToken?: string): Db {
  const client = createClient({ url, authToken: authToken || undefined });
  return drizzle(waitWhileBusy(client), { schema });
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
