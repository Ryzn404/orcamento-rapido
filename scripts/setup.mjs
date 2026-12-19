// Creates .env.local from .env.example with a random BETTER_AUTH_SECRET (only if it does not exist yet).
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

if (existsSync(".env.local")) {
  console.log(".env.local já existe — mantido.");
} else {
  const secret = randomBytes(32).toString("base64url");
  const content = readFileSync(".env.example", "utf8").replace(/^BETTER_AUTH_SECRET=.*$/m, `BETTER_AUTH_SECRET=${secret}`);
  writeFileSync(".env.local", content);
  console.log(".env.local criado com um segredo aleatório.");
}
mkdirSync("data", { recursive: true });
