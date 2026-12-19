import { mkdirSync } from "node:fs";
import { loadEnvConfig } from "@next/env";
import { migrate } from "drizzle-orm/libsql/migrator";
import { getDb } from "../src/db/client";

async function main() {
  loadEnvConfig(process.cwd());
  const url = process.env.DATABASE_URL ?? "";
  if (url.startsWith("file:./data/")) mkdirSync("data", { recursive: true });

  await migrate(getDb(), { migrationsFolder: "drizzle" });
  console.log(`Migrações aplicadas em ${url}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
