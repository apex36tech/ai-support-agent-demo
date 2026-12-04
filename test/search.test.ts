// Runs against the local pgvector database after `pnpm db:up && pnpm ingest`. Skipped when the database is down.
import { readFileSync } from "node:fs";
import { afterAll, describe, expect, it } from "vitest";
import { connect, nearest } from "../src/db.js";
import { embedQuery } from "../src/embed.js";
import { MIN_SIMILARITY, search } from "../src/retrieve.js";

const db = connect();
const up = await db.query("select count(*)::int as n from passages").then((r) => r.rows[0].n > 0).catch(() => false);
afterAll(() => db.end());

describe.runIf(up)("search on the help centre", () => {
  it("puts the right article among the passages the model reads, for every covered test question", async () => {
    const qs: { question: string; expect: string | null }[] = JSON.parse(readFileSync("eval/search-questions.json", "utf8"));
    const misses: string[] = [];
    for (const q of qs.filter((q) => q.expect)) {
      const hits = await nearest(db, await embedQuery(q.question), 5);
      if (!hits.some((h) => h.article === q.expect)) misses.push(q.question);
    }
    expect(misses).toEqual([]);
  });

  it("finds the refund policy by meaning, without the word refund", async () => {
    const s = await search(db, "can I get my money back?");
    expect(s.passages[0].article).toBe("refund-policy");
  });

  it("sends the model nothing for messages far from every article", async () => {
    for (const q of ["Is there a mobile app?", "Write me a poem about cats", "What's the weather in London?"]) {
      const s = await search(db, q);
      expect(s.best, q).toBeLessThan(MIN_SIMILARITY);
      expect(s.passages, q).toEqual([]);
    }
  });
});
