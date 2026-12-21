import { execFileSync } from "node:child_process";

/** Migrates and reseeds the e2e database (the demo user's data is reset on every run). */
export default function globalSetup() {
  const env = { ...process.env, DATABASE_URL: "file:./data/e2e.db" };
  for (const script of ["scripts/migrate.ts", "scripts/seed.ts"]) {
    execFileSync("npx", ["tsx", script], { env, stdio: "inherit", shell: true });
  }
}
