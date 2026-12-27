import { createClient, type Client } from "@libsql/client";
import { drizzle, type LibSQLDatabase } from "drizzle-orm/libsql";
import * as schema from "./schema";

export type Db = LibSQLDatabase<typeof schema> & { $client: Client };

const LONGEST_WAIT_MS = 1000;
/**
 * How long Turso can take to answer a request. Without a limit, Node waits for 5 minutes. It leaves
 * room for a line of writers: with 60 quotes saved at the same moment, the last one took 15 seconds.
 */
const LONGEST_ANSWER_MS = 30_000;
const CALLS_THAT_WAIT = new Set<PropertyKey>(["execute", "batch", "transaction"]);

/**
 * SQLite takes one writer at a time. A call that finds the database busy did nothing yet, so it waits
 * and tries again. Turso says that it is busy with SQLITE_BUSY.
 *
 * A local file must not get that far: the driver (libsql 0.5) never resets the statement that got
 * SQLITE_BUSY, and what the same connection writes next is undone later, after being reported as saved.
 * So the file has a single connection, used by one call at a time: TRANSACTION_ACTIVE says that a
 * transaction has it. Only another process can still be in the way, and the driver waits for that one.
 */
function waitWhileBusy(client: Client): Client {
  const isFile = client.protocol === "file";
  let lastInLine: Promise<unknown> = Promise.resolve();

  async function untilFree(call: () => Promise<unknown>): Promise<unknown> {
    for (let wait = 10; ; wait *= 2) {
      try {
        return await call();
      } catch (error) {
        const code = (error as { code?: unknown } | null)?.code;
        const isBusy = code === (isFile ? "TRANSACTION_ACTIVE" : "SQLITE_BUSY");
        if (isBusy && wait <= LONGEST_WAIT_MS) {
          await new Promise((resolve) => setTimeout(resolve, wait * (0.5 + Math.random() / 2)));
          continue;
        }
        if (code === "SQLITE_BUSY" && isFile) await client.reconnect(); // the driver gave up: see above
        throw error;
      }
    }
  }

  return new Proxy(client, {
    get(target, name) {
      const value: unknown = Reflect.get(target, name, target);
      if (typeof value !== "function") return value;
      if (!CALLS_THAT_WAIT.has(name)) return value.bind(target);
      return (...args: unknown[]) => {
        const call = () => untilFree(() => value.apply(target, args));
        if (!isFile) return call();
        const result = lastInLine.then(call);
        lastInLine = result.catch(() => {});
        return result;
      };
    },
  });
}

/** Same driver for the local SQLite file (file:...) and Turso (libsql://...). */
export function createDb(url: string, authToken?: string, longestAnswer = LONGEST_ANSWER_MS): Db {
  const options = url.startsWith("file:")
    ? // The timeout is the wait for another process. It blocks this one, which has nothing open in the file by then
      { concurrency: 1, timeout: 5000 }
    : { fetch: (request: Request) => fetch(request, { signal: AbortSignal.timeout(longestAnswer) }) };
  const client = createClient({ url, authToken: authToken || undefined, ...options });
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
