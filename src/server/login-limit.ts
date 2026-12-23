import { createHmac } from "node:crypto";
import type { BetterAuthOptions } from "better-auth";
import { APIError, createAuthMiddleware, getIP, isAPIError } from "better-auth/api";
import { inArray, lte, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { loginAttempts } from "@/db/schema";

const WINDOW_MS = 15 * 60_000;
/** Wrong passwords for one e-mail in each window: from one address, and from all of them together. */
const MAX_FROM_ADDRESS = 5;
const MAX_FROM_ANYWHERE = 50;

function tooManyAttempts(msLeft: number) {
  const minutes = Math.ceil(msLeft / 60_000);
  const message = `Muitas tentativas com a senha errada. Tente de novo em ${minutes} ${minutes === 1 ? "minuto" : "minutos"}.`;
  return new APIError(
    "TOO_MANY_REQUESTS",
    { code: "TOO_MANY_LOGIN_ATTEMPTS", message },
    { "Retry-After": String(Math.ceil(msLeft / 1000)) },
  );
}

/**
 * Limits the wrong passwords. Better Auth's own limit covers only its HTTP routes and counts in the
 * memory of each instance; these hooks run for the login form (a Server Action) too, and count in the
 * database. The answers are the same with or without an account for the e-mail.
 */
export function loginLimit(db: Db): NonNullable<BetterAuthOptions["hooks"]> {
  type Context = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

  function limitsOf(ctx: Context): [key: string, max: number][] {
    const email = String(ctx.body?.email).trim().toLowerCase();
    const address = ctx.headers ? getIP(ctx.headers, ctx.context.options) : null;
    const key = (...parts: unknown[]) =>
      createHmac("sha256", ctx.context.secret).update(JSON.stringify(parts)).digest("base64url");
    return [
      [key(email, address), MAX_FROM_ADDRESS],
      [key(email), MAX_FROM_ANYWHERE],
    ];
  }

  function giveBack(keys: string[]) {
    return db
      .update(loginAttempts)
      .set({ count: sql`${loginAttempts.count} - 1` })
      .where(inArray(loginAttempts.key, keys));
  }

  return {
    // Counted before the password is checked, or attempts sent together would all get through.
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const now = Date.now();
      await db.delete(loginAttempts).where(lte(loginAttempts.resetAt, new Date(now)));
      const counted: string[] = [];
      for (const [key, max] of limitsOf(ctx)) {
        const [attempts] = await db
          .insert(loginAttempts)
          .values({ key, count: 1, resetAt: new Date(now + WINDOW_MS) })
          .onConflictDoUpdate({ target: loginAttempts.key, set: { count: sql`${loginAttempts.count} + 1` } })
          .returning();
        if (attempts.count > max) {
          if (counted.length > 0) await giveBack(counted);
          throw tooManyAttempts(attempts.resetAt.getTime() - now);
        }
        counted.push(key);
      }
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const { returned } = ctx.context;
      const wrongPassword = isAPIError(returned) && returned.statusCode === 401;
      if (!wrongPassword) await giveBack(limitsOf(ctx).map(([key]) => key));
    }),
  };
}
