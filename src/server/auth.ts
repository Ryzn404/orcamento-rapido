import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { getDb } from "@/db/client";
import { account, session, user, verification } from "@/db/schema";
import { loginLimit } from "./login-limit";

export function createAuth(db = getDb()) {
  return betterAuth({
    database: drizzleAdapter(db, {
      provider: "sqlite",
      schema: { user, session, account, verification },
    }),
    emailAndPassword: { enabled: true, minPasswordLength: 8, maxPasswordLength: 128, autoSignIn: true },
    secret: process.env.BETTER_AUTH_SECRET,
    baseURL: process.env.APP_URL,
    hooks: loginLimit(db),
    // One IPv6 customer can own a whole /48; with the default (/64) that is 65,536 addresses for the login limit
    advanced: { ipAddress: { ipv6Subnet: 48 } },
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
