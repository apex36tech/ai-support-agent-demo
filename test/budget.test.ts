// The monthly spend cap, against the local database. These tests clear the spend table, so they
// connect to localhost only, whatever DATABASE_URL says.
import pg from "pg";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { cost, MONTHLY_BUDGET_USD, RESERVE, reserve, settle } from "../src/budget.js";

const db = new pg.Pool({ connectionString: "postgresql://postgres:local-only@localhost:5434/support", max: 5 });
const spent = async () => Number((await db.query("select usd_micros from spend")).rows[0]?.usd_micros ?? 0);
const setSpent = (micros: number) => db.query("update spend set usd_micros = $1", [micros]);

beforeEach(() => db.query("delete from spend"));
afterAll(async () => {
  await db.query("delete from spend");
  await db.end();
});

describe("monthly budget", () => {
  it("prices a reply from its token counts", () => {
    expect(cost({ input_tokens: 2400, output_tokens: 900 })).toBe(690);
  });
  it("sets aside the worst case, then keeps only the real cost", async () => {
    expect(await reserve(db)).toBe(true);
    expect(await spent()).toBe(RESERVE);
    await settle(db, 690);
    expect(await spent()).toBe(690);
  });
  it("refuses once the next call could pass the cap", async () => {
    await reserve(db);
    await setSpent(MONTHLY_BUDGET_USD * 1_000_000 - RESERVE + 1);
    expect(await reserve(db)).toBe(false);
  });
  it("never lets calls arriving together pass the cap", async () => {
    await reserve(db);
    await setSpent(MONTHLY_BUDGET_USD * 1_000_000 - 3 * RESERVE);
    const results = await Promise.all(Array.from({ length: 10 }, () => reserve(db)));
    expect(results.filter(Boolean)).toHaveLength(3);
    expect(await spent()).toBeLessThanOrEqual(MONTHLY_BUDGET_USD * 1_000_000);
  });
});
