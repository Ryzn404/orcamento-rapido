import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/db/client";
import { account, session, user, verification } from "@/db/schema";

function createAuth() {
  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: "sqlite",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true },
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.APP_URL,
    // sets the session cookie when sign-in runs inside a Server Action
    plugins: [nextCookies()],
  });
}

type Auth = ReturnType<typeof createAuth>;
const globalForAuth = globalThis as unknown as { orcamentoAuth?: Auth };

/** Created on first use, so importing this module never opens the database. */
export function getAuth(): Auth {
  globalForAuth.orcamentoAuth ??= createAuth();
  return globalForAuth.orcamentoAuth;
}
