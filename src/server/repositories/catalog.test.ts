import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { Db } from "@/db/client";
import { createProvider, createTestDb } from "@/test/db";
import { ClientHasQuotesError, NotFoundError } from "../errors";
import { createClient, deleteClient, listClients, updateClient } from "./clients";
import { getProfile, upsertProfile } from "./profiles";
import { createQuote } from "./quotes";
import { createService, deleteService, listServices, updateService } from "./services";

let db: Db;
let cleanup: () => Promise<void>;

beforeAll(async () => {
  ({ db, cleanup } = await createTestDb());
});
afterAll(() => cleanup());

describe("services", () => {
  test("are listed by name and scoped to their provider", async () => {
    const a = await createProvider(db);
    const b = await createProvider(db);
    const tomada = await createService(db, a, { name: "Tomada", unit: "ponto", defaultPriceCents: 8500 });
    await createService(db, a, { name: "Chuveiro", unit: "un", defaultPriceCents: 15000 });
    expect((await listServices(db, a)).map((s) => s.name)).toEqual(["Chuveiro", "Tomada"]);
    expect(await listServices(db, b)).toEqual([]);

    await expect(updateService(db, b, tomada.id, { name: "X", unit: "un", defaultPriceCents: 1 })).rejects.toBeInstanceOf(
      NotFoundError,
    );
    await updateService(db, a, tomada.id, { name: "Tomada nova", unit: "ponto", defaultPriceCents: 9000 });
    await expect(deleteService(db, b, tomada.id)).rejects.toBeInstanceOf(NotFoundError);
    await deleteService(db, a, tomada.id);
    expect((await listServices(db, a)).map((s) => s.name)).toEqual(["Chuveiro"]);
  });
});

describe("clients", () => {
  test("are scoped to their provider and cannot be deleted while they have quotes", async () => {
    const a = await createProvider(db);
    const b = await createProvider(db);
    const carla = await createClient(db, a, { name: "Carla", whatsapp: null, email: null });
    const bruno = await createClient(db, a, { name: "Bruno", whatsapp: "5511987654321", email: "b@x.example" });
    expect((await listClients(db, a)).map((c) => c.name)).toEqual(["Bruno", "Carla"]);
    await expect(updateClient(db, b, carla.id, { name: "X", whatsapp: null, email: null })).rejects.toBeInstanceOf(
      NotFoundError,
    );

    await createQuote(
      db,
      a,
      {
        clientId: carla.id,
        items: [{ serviceId: null, description: "Visita", unit: "un", quantityMilli: 1000, unitPriceCents: 12000 }],
        discount: null,
        validityDays: 15,
        depositPercent: 0,
        terms: "",
      },
      new Date(),
    );
    await expect(deleteClient(db, a, carla.id)).rejects.toBeInstanceOf(ClientHasQuotesError);
    await expect(deleteClient(db, b, carla.id)).rejects.toBeInstanceOf(NotFoundError); // says nothing about it to others
    await deleteClient(db, a, bruno.id);
    expect((await listClients(db, a)).map((c) => c.name)).toEqual(["Carla"]);
  });
});

describe("profiles", () => {
  test("upsert creates and then updates the profile, keeping the quote counter", async () => {
    const a = await createProvider(db);
    const data = {
      businessName: "Elétrica Duarte",
      document: "12ABC34501DE35",
      documentType: "cnpj" as const,
      phone: "5511987654321",
      city: "São Paulo",
      pixKeyType: "email" as const,
      pixKey: "pix@duarte.example",
    };
    await upsertProfile(db, a, { ...data, logoDataUrl: null });
    await upsertProfile(db, a, { ...data, city: "Campinas", logoDataUrl: "data:image/png;base64,AAAA" });
    expect(await getProfile(db, a)).toMatchObject({ city: "Campinas", nextQuoteNumber: 1, logoDataUrl: "data:image/png;base64,AAAA" });
  });

  test("a logo left undefined is kept", async () => {
    const a = await createProvider(db);
    const before = await getProfile(db, a);
    await upsertProfile(db, a, { ...before!, logoDataUrl: "data:image/png;base64,BBBB" });
    await upsertProfile(db, a, { ...before!, logoDataUrl: undefined });
    expect((await getProfile(db, a))?.logoDataUrl).toBe("data:image/png;base64,BBBB");
  });
});
