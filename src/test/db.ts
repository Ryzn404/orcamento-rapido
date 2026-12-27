import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { migrate } from "drizzle-orm/libsql/migrator";
import { createDb, type Db } from "@/db/client";
import { clients, providerProfiles, services, user } from "@/db/schema";

/** A migrated SQLite database in a temporary file. Other connections can open its `url` too. */
export async function createTestDb(): Promise<{ db: Db; url: string; cleanup: () => Promise<void> }> {
  const dir = mkdtempSync(path.join(tmpdir(), "orcamento-test-"));
  const url = `file:${path.join(dir, "test.db").replace(/\\/g, "/")}`;
  const db = createDb(url);
  await migrate(db, { migrationsFolder: path.resolve(import.meta.dirname, "../../drizzle") });
  return {
    db,
    url,
    cleanup: async () => {
      db.$client.close();
      try {
        rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
      } catch {
        // Windows may keep the file locked for a moment; it is a temp dir anyway.
      }
    },
  };
}

/** A remote database that takes every request and never answers. */
export async function createSilentDb(): Promise<{ db: Db; cleanup: () => void }> {
  const server = createServer(() => {}).listen(0, "127.0.0.1");
  await once(server, "listening");
  return {
    db: createDb(`http://127.0.0.1:${(server.address() as AddressInfo).port}`, undefined, 100),
    cleanup: () => {
      server.close();
      server.closeAllConnections();
    },
  };
}

export async function createProvider(db: Db, name = "Prestador"): Promise<string> {
  const id = randomUUID();
  await db.insert(user).values({ id, name, email: `${id}@teste.example` });
  await db.insert(providerProfiles).values({
    userId: id,
    businessName: `${name} Serviços`,
    document: "12345678909",
    documentType: "cpf",
    phone: "5511987654321",
    city: "São Paulo",
    pixKeyType: "evp",
    pixKey: "123e4567-e12b-12d1-a456-426655440000",
  });
  return id;
}

export async function createClientFor(db: Db, userId: string, name = "Carla Mendes"): Promise<string> {
  const id = randomUUID();
  await db.insert(clients).values({ id, userId, name, whatsapp: "5511912345678", email: null });
  return id;
}

export async function createServiceFor(db: Db, userId: string, name = "Instalação de tomada"): Promise<string> {
  const id = randomUUID();
  await db.insert(services).values({ id, userId, name, unit: "ponto", defaultPriceCents: 8500 });
  return id;
}
