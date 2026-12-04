// The pgvector side: store each passage with its vector, and find the closest passages to a question.
import pg from "pg";
import type { Passage } from "./content.js";

export function connect() {
  const url = process.env.DATABASE_URL ?? "postgresql://postgres:local-only@localhost:5434/support";
  return new pg.Pool({ connectionString: url, max: 2 });
}

const vec = (v: number[]) => `[${v.join(",")}]`;

export async function replacePassages(db: pg.Pool, rows: { passage: Passage; embedding: number[] }[]) {
  const client = await db.connect();
  try {
    await client.query("begin");
    await client.query("delete from passages");
    for (const { passage: p, embedding } of rows) {
      await client.query(
        "insert into passages (id, article, title, category, ord, sentences, embedding) values ($1,$2,$3,$4,$5,$6,$7)",
        [p.id, p.article, p.title, p.category, p.ord, JSON.stringify(p.sentences), vec(embedding)],
      );
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback");
    throw e;
  } finally {
    client.release();
  }
}

export interface Hit {
  id: string;
  article: string;
  title: string;
  category: string;
  sentences: string[];
  /** Cosine similarity, 1 = same meaning. Vectors are normalised, so this is 1 minus pgvector's cosine distance. */
  similarity: number;
}

export async function nearest(db: pg.Pool, query: number[], k: number): Promise<Hit[]> {
  const { rows } = await db.query(
    `select id, article, title, category, sentences, 1 - (embedding <=> $1::vector) as similarity
       from passages order by embedding <=> $1::vector limit $2`,
    [vec(query), k],
  );
  return rows.map((r) => ({ ...r, similarity: Number(r.similarity) }));
}
