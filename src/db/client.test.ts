import { spawn } from "node:child_process";
import { once } from "node:events";
import { sql } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, expect, test } from "vitest";
import { createSilentDb, createTestDb } from "@/test/db";
import { createDb, type Db } from "./client";

let db: Db;
let url: string;
/** Another connection to the same file: it sees only what is really there. */
let observer: Db;
let cleanup: () => Promise<void>;

beforeAll(async () => {
  ({ db, url, cleanup } = await createTestDb());
  observer = createDb(url);
  await db.run(sql`create table note (text text not null)`);
});
beforeEach(() => db.run(sql`delete from note`));
afterAll(async () => {
  observer.$client.close();
  await cleanup();
});

const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const write = (text: string) => db.run(sql`insert into note values (${text})`);

async function savedNotes() {
  const rows = await observer.all<{ text: string }>(sql`select text from note order by text`);
  return rows.map(({ text }) => text);
}

test("what is written during a transaction, and just after it, is really saved", async () => {
  const transaction = db.transaction(async (tx) => {
    await tx.run(sql`insert into note values ('transaction')`);
    await pause(20);
  });
  await pause(5);
  await Promise.all([transaction, write("during")]);
  await Promise.all([write("after 1"), write("after 2")]);
  expect(await savedNotes()).toEqual(["after 1", "after 2", "during", "transaction"]);
});

test("what is written while another process is writing is really saved", async () => {
  const script = `
    require("@libsql/client").createClient({ url: process.argv[1] }).transaction("write").then(async (tx) => {
      await tx.execute("insert into note values ('other process')");
      console.log("busy");
      setTimeout(() => tx.commit(), 200);
    });`;
  const otherProcess = spawn(process.execPath, ["-e", script, url], { stdio: ["ignore", "pipe", "inherit"] });
  const closed = once(otherProcess, "close");
  await once(otherProcess.stdout, "data");
  await Promise.all([write("during 1"), write("during 2")]);
  await closed;
  await Promise.all([write("after 1"), write("after 2")]);
  expect(await savedNotes()).toEqual(["after 1", "after 2", "during 1", "during 2", "other process"]);
});

test("a remote database that never answers is given up on", async () => {
  const silent = await createSilentDb();
  const timeout = { cause: { name: "TimeoutError" } };
  await expect(silent.db.run(sql`select 1`)).rejects.toMatchObject(timeout);
  await expect(silent.db.transaction((tx) => tx.run(sql`select 1`))).rejects.toMatchObject(timeout);
  silent.cleanup();
});
