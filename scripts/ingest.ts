// Reads the help articles, turns every passage into a vector and stores them in pgvector.
import { loadArticles, toPassages } from "../src/content.js";
import { connect, replacePassages } from "../src/db.js";
import { embedPassages } from "../src/embed.js";

const passages = loadArticles().flatMap(toPassages);
const embeddings = await embedPassages(passages.map((p) => p.embedText));
const db = connect();
await replacePassages(db, passages.map((passage, i) => ({ passage, embedding: embeddings[i] })));
console.log(`Stored ${passages.length} passages from ${new Set(passages.map((p) => p.article)).size} articles.`);
await db.end();
