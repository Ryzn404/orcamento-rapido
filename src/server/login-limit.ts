import { createHmac, randomUUID } from "node:crypto";
import type { BetterAuthOptions } from "better-auth";
import { APIError, createAuthMiddleware, getIP, isAPIError } from "better-auth/api";
import { and, eq, lte, sql } from "drizzle-orm";
import type { Db } from "@/db/client";
import { loginAttempts } from "@/db/schema";

const WINDOW_MS = 15 * 60_000;
/** Wrong passwords for one e-mail in 15 minutes: from one address, and from all of them together. */
const MAX_FROM_ADDRESS = 5;
const MAX_FROM_ANYWHERE = 50;
/** More than a login takes. One that an error cuts short holds its place only until then. */
const LONGEST_LOGIN_MS = 30_000;

type Attempt = Pick<typeof loginAttempts.$inferSelect, "id" | "emailHash" | "addressHash">;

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
 *
 * A login takes one of the places before its password is checked, or attempts sent together would all
 * get through. A wrong password keeps the place for 15 minutes, and any other answer gives it back.
 */
export function loginLimit(db: Db): NonNullable<BetterAuthOptions["hooks"]> {
  /** Returns when the login has its place, and throws when wrong passwords have taken them all. */
  async function takePlace({ id, emailHash, addressHash }: Attempt) {
    const fromAnywhere = eq(loginAttempts.emailHash, emailHash);
    const fromAddress = and(fromAnywhere, eq(loginAttempts.addressHash, addressHash));
    for (let wait = 50; ; wait = Math.min(wait * 2, 800)) {
      const now = Date.now();
      const [, taken, wrong] = await db.batch([
        db.delete(loginAttempts).where(lte(loginAttempts.until, new Date(now))),
        db
          .insert(loginAttempts)
          .select(
            sql`select ${id}, ${emailHash}, ${addressHash}, 0, ${now + LONGEST_LOGIN_MS}
              where ${db.$count(loginAttempts, fromAddress)} < ${MAX_FROM_ADDRESS}
              and ${db.$count(loginAttempts, fromAnywhere)} < ${MAX_FROM_ANYWHERE}`,
          )
          .returning({ id: loginAttempts.id }),
        db
          .select()
          .from(loginAttempts)
          .where(and(fromAnywhere, eq(loginAttempts.wrong, true)))
          .orderBy(loginAttempts.until),
      ]);
      if (taken.length > 0) return;

      // With five wrong passwords or more, a place opens when the fifth from the end is forgotten
      const wrongFromAddress = wrong.filter((attempt) => attempt.addressHash === addressHash);
      const opens = [wrongFromAddress.at(-MAX_FROM_ADDRESS), wrong.at(-MAX_FROM_ANYWHERE)];
      const msLeft = Math.max(...opens.map((attempt) => (attempt ? attempt.until.getTime() - now : 0)));
      if (msLeft > 0) throw tooManyAttempts(msLeft);

      // The others are for passwords being checked right now, which may well be the right one
      await new Promise((resolve) => setTimeout(resolve, wait * (0.5 + Math.random() / 2)));
    }
  }

  return {
    before: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const hash = (value: string | null) =>
        createHmac("sha256", ctx.context.secret).update(String(value)).digest("base64url");
      const loginAttempt: Attempt = {
        id: randomUUID(),
        emailHash: hash(String(ctx.body?.email).trim().toLowerCase()),
        addressHash: hash(ctx.headers ? getIP(ctx.headers, ctx.context.options) : null),
      };
      await takePlace(loginAttempt);
      return { context: { loginAttempt } }; // for the hook below
    }),
    after: createAuthMiddleware(async (ctx) => {
      if (ctx.path !== "/sign-in/email") return;
      const { loginAttempt } = ctx as unknown as { loginAttempt: Attempt };
      const { returned } = ctx.context;
      if (isAPIError(returned) && returned.statusCode === 401) {
        const wrong = { wrong: true, until: new Date(Date.now() + WINDOW_MS) };
        await db
          .insert(loginAttempts)
          .values({ ...loginAttempt, ...wrong })
          .onConflictDoUpdate({ target: loginAttempts.id, set: wrong });
      } else {
        await db.delete(loginAttempts).where(eq(loginAttempts.id, loginAttempt.id));
      }
    }),
  };
}
