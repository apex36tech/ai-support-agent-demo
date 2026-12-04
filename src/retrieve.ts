// Search: the question becomes a vector, pgvector returns the closest passages,
// and only passages above the similarity cut-off go to the model.
import type pg from "pg";
import { nearest, type Hit } from "./db.js";
import { embedQuery } from "./embed.js";

/** Passages less similar than this are treated as "not about the question". Chosen from eval/search-questions.json (see PLAN.md). */
export const MIN_SIMILARITY = Number(process.env.MIN_SIMILARITY ?? 0.6);
const LOOK_AT = 8; // passages pulled from the database
const SEND = 5; // passages the model reads at most

export interface Search {
  /** Every article in the closest passages, best first, with its best similarity: what the agent "looked at". */
  looked: { article: string; title: string; category: string; similarity: number }[];
  /** The passages above the cut-off that the model reads. */
  passages: Hit[];
  best: number;
}

export async function search(db: pg.Pool, question: string): Promise<Search> {
  const hits = await nearest(db, await embedQuery(question), LOOK_AT);
  const looked = new Map<string, Search["looked"][number]>();
  for (const h of hits) if (!looked.has(h.article)) looked.set(h.article, { article: h.article, title: h.title, category: h.category, similarity: h.similarity });
  return {
    looked: [...looked.values()].slice(0, 4),
    passages: hits.filter((h) => h.similarity >= MIN_SIMILARITY).slice(0, SEND),
    best: hits[0]?.similarity ?? 0,
  };
}
