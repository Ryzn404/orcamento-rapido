import { execFileSync } from "node:child_process";
import type { FullConfig } from "@playwright/test";

/** Migrates and reseeds the e2e database (the demo user's data is reset on every run). */
export default async function globalSetup(config: FullConfig) {
  const env = { ...process.env, DATABASE_URL: "file:./data/e2e.db" };
  for (const script of ["scripts/migrate.ts", "scripts/seed.ts"]) {
    execFileSync("npx", ["tsx", script], { env, stdio: "inherit", shell: true });
  }
  // Makes a route the first to use the login. The build gives routes and pages separate copies of
  // Better Auth, but they share one instance, and the forms must understand its errors all the same.
  const answer = await fetch(`${config.projects[0].use.baseURL}/api/auth/ok`);
  if (!answer.ok) throw new Error(`/api/auth/ok answered ${answer.status}`);
}
