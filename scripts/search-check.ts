// Search only, no AI call and no cost: for each question in eval/search-questions.json, shows the closest
// article and its similarity, so the cut-off (MIN_SIMILARITY) is chosen from data rather than by eye.
import { readFileSync } from "node:fs";
import { connect, nearest } from "../src/db.js";
import { embedQuery } from "../src/embed.js";

type Q = { question: string; expect: string | null };
const qs: Q[] = JSON.parse(readFileSync("eval/search-questions.json", "utf8"));
const db = connect();
let right = 0;
let inTop5 = 0;
const covered: number[] = [];
const uncovered: number[] = [];
for (const q of qs) {
  const hits = await nearest(db, await embedQuery(q.question), 5);
  const [top] = hits;
  if (q.expect && hits.some((h) => h.article === q.expect)) inTop5++;
  const ok = q.expect === null || top.article === q.expect;
  if (q.expect !== null && ok) right++;
  (q.expect ? covered : uncovered).push(top.similarity);
  console.log(`${ok ? "ok  " : "MISS"} ${top.similarity.toFixed(3)}  ${top.article.padEnd(42)} ${q.question}${ok ? "" : `  (expected ${q.expect})`}`);
}
const n = qs.filter((q) => q.expect).length;
console.log(`\nTop article right: ${right} of ${n}. Right article among the 5 passages the model reads: ${inTop5} of ${n}`);
console.log(`Covered questions, lowest similarity: ${Math.min(...covered).toFixed(3)}`);
console.log(`Not-covered questions, highest similarity: ${Math.max(...uncovered).toFixed(3)}`);
await db.end();
