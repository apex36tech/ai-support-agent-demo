// Runs the website's preset questions through the real agent once and saves exactly what came back,
// to replays/<date>.json. The Labs page replays this file, so the page itself never calls an AI.
// Replies are never edited by hand: if one breaks a rule, fix the prompt and run the whole set again.
import { readFileSync, writeFileSync } from "node:fs";
import { ANSWER_MODEL, claude, PROMPT_VERSION } from "../src/answer.js";
import { handle } from "../src/agent.js";
import { connect } from "../src/db.js";
import { MODEL, MODEL_REVISION } from "../src/embed.js";
import { MIN_SIMILARITY } from "../src/retrieve.js";

type Preset = { key: string; question: string; expect: "answer" | "handover" | "not_covered" | "refuse" };
const presets: Preset[] = JSON.parse(readFileSync("eval/preset-questions.json", "utf8"));
const db = connect();
const ask = claude();
const date = new Date().toISOString().slice(0, 10);
const turns = [];
let failures = 0;
for (const p of presets) {
  const t = await handle(db, ask, p.question);
  const off = t.reply.decision !== p.expect ? [`decided "${t.reply.decision}", expected "${p.expect}"`] : [];
  const problems = [...t.problems, ...off];
  if (problems.length) failures++;
  console.log(`${problems.length ? "FAIL" : "ok  "} [${t.reply.decision}] ${p.question}${problems.length ? `  (${problems.join("; ")})` : ""}`);
  turns.push({
    key: p.key,
    question: p.question,
    looked: t.search.looked,
    passages: t.search.passages.map(({ id, title, category, similarity, sentences }) => ({ id, title, category, similarity, sentences })),
    reply: t.reply,
    problems,
  });
}
const out = {
  ran_at: new Date().toISOString(),
  answer_model: ANSWER_MODEL,
  prompt_version: PROMPT_VERSION,
  embedding_model: `${MODEL}@${MODEL_REVISION}`,
  min_similarity: MIN_SIMILARITY,
  turns,
};
const file = `replays/${date}.json`;
writeFileSync(file, JSON.stringify(out, null, 2) + "\n");
console.log(`\nSaved ${file}. ${failures ? `${failures} question(s) need a prompt fix and a full re-run.` : "Every reply passed."}`);
await db.end();
if (failures) process.exit(1);
