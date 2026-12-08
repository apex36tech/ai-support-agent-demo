// The monthly spend cap for the hosted agent. Before a model call, the worst-case cost is set aside
// in one atomic statement, so calls arriving together cannot pass the cap; afterwards it is replaced
// with the real cost. If the total cannot be read or written, no call is made.
// This counts only calls made by this code: the model account still needs its own limit.
import type pg from "pg";

export const MONTHLY_BUDGET_USD = 30;
// claude-haiku-5-5, US dollars per million tokens, for prompts up to 100,000 tokens (checked 8 Dec 2026).
// Update these if the model in answer.ts changes.
const INPUT_PER_MTOK = 0.1;
const OUTPUT_PER_MTOK = 0.5;
// Money is kept in micro-dollars: a price per million tokens is micro-dollars per token.
const CAP = MONTHLY_BUDGET_USD * 1_000_000;
/** More than one call can cost: 10,000 input tokens and a full max_tokens reply. */
export const RESERVE = Math.ceil(10_000 * INPUT_PER_MTOK + 4_000 * OUTPUT_PER_MTOK);

export interface Usage {
  input_tokens: number;
  output_tokens: number;
  cache_creation_input_tokens?: number | null;
  cache_read_input_tokens?: number | null;
}

/** Cost in micro-dollars, rounded up. Cache tokens are counted at the dearer cache-write rate. */
export function cost(u: Usage): number {
  const cached = (u.cache_creation_input_tokens ?? 0) + (u.cache_read_input_tokens ?? 0);
  return Math.ceil(u.input_tokens * INPUT_PER_MTOK + cached * INPUT_PER_MTOK * 1.25 + u.output_tokens * OUTPUT_PER_MTOK);
}

const MONTH = "date_trunc('month', now() at time zone 'utc')::date";

async function write<T>(db: pg.Pool, run: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query("begin read write"); // the hosted login is read only unless a transaction asks
    const out = await run(client);
    await client.query("commit");
    return out;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Sets aside the worst case for one call. False means this month's budget is used up. */
export function reserve(db: pg.Pool): Promise<boolean> {
  return write(db, async (c) => {
    await c.query(`insert into spend (month) values (${MONTH}) on conflict do nothing`);
    const r = await c.query(
      `update spend set usd_micros = usd_micros + $1, calls = calls + 1 where month = ${MONTH} and usd_micros + $1 <= $2`,
      [RESERVE, CAP],
    );
    return r.rowCount === 1;
  });
}

/** Replaces the amount set aside with what the call really cost (0 when no call was made). */
export async function settle(db: pg.Pool, actual: number): Promise<void> {
  await write(db, (c) => c.query(`update spend set usd_micros = greatest(0, usd_micros - $1 + $2) where month = ${MONTH}`, [RESERVE, actual]));
}
