import { APIError } from "better-auth/api";
import { sql } from "drizzle-orm";
import { afterAll, afterEach, beforeAll, describe, expect, test, vi } from "vitest";
import type { Db } from "@/db/client";
import { loginAttempts } from "@/db/schema";
import { createTestDb } from "@/test/db";
import { createAuth } from "./auth";

const RIGHT = "a senha certa";
const ORIGIN = "http://localhost:3000";
let db: Db;
let cleanup: () => Promise<void>;
let auth: ReturnType<typeof createAuth>;

beforeAll(async () => {
  vi.stubEnv("APP_URL", ORIGIN);
  vi.stubEnv("BETTER_AUTH_SECRET", "test-only-secret-not-used-anywhere-else-0123456789");
  ({ db, cleanup } = await createTestDb());
  auth = createAuth(db);
});
afterEach(() => vi.useRealTimers());
afterAll(async () => {
  vi.unstubAllEnvs();
  await cleanup();
});

let accounts = 0;
async function createAccount() {
  const email = `conta-${++accounts}@example.com`;
  await auth.api.signUpEmail({ body: { name: "Ana", email, password: RIGHT } });
  return email;
}

type Answer = { status: number; message?: string };

/** As the login form does, in a Server Action. */
async function byForm(email: string, password: string, address = "203.0.113.1", server = auth): Promise<Answer> {
  try {
    await server.api.signInEmail({ body: { email, password }, headers: new Headers({ "x-forwarded-for": address }) });
    return { status: 200 };
  } catch (error) {
    if (!(error instanceof APIError)) throw error;
    return { status: error.statusCode, message: error.body?.message };
  }
}

/** Straight to the route of Better Auth. */
async function byRoute(email: string, password: string, address = "203.0.113.1") {
  const headers = { "content-type": "application/json", origin: ORIGIN, "x-forwarded-for": address };
  const body = JSON.stringify({ email, password });
  return auth.handler(new Request(`${ORIGIN}/api/auth/sign-in/email`, { method: "POST", headers, body }));
}

/** Starts a login, and goes on as soon as the limit knows about it, with the password still being checked. */
async function startLogin(email: string, password: string) {
  const before = await db.select().from(loginAttempts);
  const answer = byForm(email, password);
  await vi.waitFor(async () => expect(await db.select().from(loginAttempts)).not.toEqual(before), { interval: 1 });
  return { answer };
}

describe("wrong passwords", () => {
  test("are counted together for the form and the route, in any instance, until the right one is refused too", async () => {
    const email = await createAccount();
    for (let i = 0; i < 3; i++) expect((await byForm(email, "errada")).status).toBe(401);
    expect((await byRoute(email.toUpperCase(), "errada")).status).toBe(401);
    expect((await byForm(email, "errada", undefined, createAuth(db))).status).toBe(401);

    expect(await byForm(email, RIGHT)).toEqual({
      status: 429,
      message: "Muitas tentativas com a senha errada. Tente de novo em 15 minutos.",
    });
    const refused = await byRoute(email, RIGHT);
    expect(refused.status).toBe(429);
    expect(Number(refused.headers.get("retry-after"))).toBeGreaterThan(890);
  });

  test("get the same answers for an e-mail without an account", async () => {
    const [known, unknown] = [await createAccount(), "ninguem@example.com"];
    for (let i = 0; i < 6; i++) expect(await byForm(unknown, "errada")).toEqual(await byForm(known, "errada"));
  });

  test("lock the address they come from, not the owner of the account", async () => {
    const email = await createAccount();
    for (let i = 0; i < 60; i++) await byForm(email, "errada", "198.51.100.7");
    expect((await byForm(email, RIGHT, "203.0.113.9")).status).toBe(200);
  });

  test("from anywhere in an IPv6 range (/48) count as from one address", async () => {
    const email = await createAccount();
    for (let i = 1; i <= 5; i++) expect((await byForm(email, "errada", `2001:db8:1:${i}::1`)).status).toBe(401);
    expect((await byForm(email, RIGHT, "2001:db8:1:ffff::1")).status).toBe(429);
    expect((await byForm(email, RIGHT, "2001:db8:2::1")).status).toBe(200);
  });

  test("stop at 50 for one e-mail, however many addresses they come from", async () => {
    const email = await createAccount();
    const answers = await Promise.all(Array.from({ length: 50 }, (_, i) => byForm(email, "errada", `198.51.100.${i}`)));
    expect(answers.filter(({ status }) => status === 401)).toHaveLength(50);
    expect((await byForm(email, "errada", "198.51.100.200")).status).toBe(429);
  });

  test("sent at the same time do not get past the limit", async () => {
    const email = await createAccount();
    const answers = await Promise.all(Array.from({ length: 12 }, () => byForm(email, "errada")));
    expect(answers.filter(({ status }) => status === 401)).toHaveLength(5);
  });

  test("are forgotten one by one, 15 minutes later, tried again or not", async () => {
    const email = await createAccount();
    vi.useFakeTimers({ toFake: ["Date"] });
    await byForm(email, "errada");
    vi.setSystemTime(Date.now() + 10 * 60_000);
    for (let i = 0; i < 4; i++) await byForm(email, "errada");
    vi.setSystemTime(Date.now() + 4.5 * 60_000);
    expect((await byForm(email, RIGHT)).message).toContain("Tente de novo em 1 minuto.");

    vi.setSystemTime(Date.now() + 60_000);
    expect((await byForm(email, RIGHT)).status).toBe(200);
    expect((await byForm(email, "errada")).status).toBe(401);
    expect((await byForm(email, RIGHT)).message).toContain("Tente de novo em 10 minutos.");
  });

  test("are counted right when the 15 minutes end in the middle of a login", async () => {
    const email = await createAccount();
    vi.useFakeTimers({ toFake: ["Date"] });
    await byForm(email, "errada");
    const crossing = await startLogin(email, RIGHT);
    vi.setSystemTime(Date.now() + 15 * 60_000);
    const answers = [await byForm(email, "errada")];
    expect((await crossing.answer).status).toBe(200);
    for (let i = 0; i < 5; i++) answers.push(await byForm(email, "errada"));
    expect(answers.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401, 429]);
  });

  test("count even when checking them takes longer than any login should", async () => {
    const email = await createAccount();
    vi.useFakeTimers({ toFake: ["Date"] });
    const slow = await startLogin(email, "errada");
    vi.setSystemTime(Date.now() + 60_000);
    const answers = [await byForm(email, "errada"), await slow.answer];
    for (let i = 0; i < 4; i++) answers.push(await byForm(email, "errada"));
    expect(answers.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401, 429]);
  });
});

describe("right passwords", () => {
  test("do not count", async () => {
    const email = await createAccount();
    for (let i = 0; i < 8; i++) expect((await byForm(email, RIGHT)).status).toBe(200);
  });

  test("sent at the same time all get in, and do not count either", async () => {
    const email = await createAccount();
    const answers = await Promise.all(Array.from({ length: 12 }, () => byForm(email, RIGHT)));
    expect(answers.filter(({ status }) => status === 200)).toHaveLength(12);
    expect((await byForm(email, RIGHT)).status).toBe(200);
  });

  test("that meet an error on the way do not count as wrong ones", async () => {
    const email = await createAccount();
    vi.useFakeTimers({ toFake: ["Date"] });
    await db.run(sql`alter table session rename to session_away`);
    for (let i = 0; i < 5; i++) await expect(byForm(email, RIGHT)).rejects.toThrow('insert into "session"');
    await db.run(sql`alter table session_away rename to session`);

    const next = byForm(email, RIGHT);
    vi.setSystemTime(Date.now() + 30_000);
    expect((await next).status).toBe(200);
  });
});
