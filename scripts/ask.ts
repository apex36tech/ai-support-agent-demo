// Ask the agent anything: pnpm ask "How do refunds work?"
// Needs Claude credentials: `ant auth login`, or ANTHROPIC_API_KEY in the environment.
import { claude } from "../src/answer.js";
import { handle } from "../src/agent.js";
import { connect } from "../src/db.js";

const question = process.argv.slice(2).join(" ").trim();
if (!question) {
  console.error('Usage: pnpm ask "your question"');
  process.exit(1);
}
const db = connect();
const turn = await handle(db, claude(), question);
console.log(`Looked at: ${turn.search.looked.map((l) => `${l.title} (${l.similarity.toFixed(2)})`).join(", ")}`);
console.log(`Read ${turn.search.passages.length} passages above the cut-off.\n`);
console.log(`[${turn.reply.decision}] ${turn.reply.answer}`);
console.log(`\nWhy: ${turn.reply.reason}`);
for (const s of turn.reply.sources) console.log(`Source: ${s.passage_id}, sentences ${s.sentences.join(", ")}`);
if (turn.problems.length) console.log(`\nProblems: ${turn.problems.join("; ")}`);
await db.end();
