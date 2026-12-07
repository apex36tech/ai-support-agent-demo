// Attacks and off-topic questions through the real agent: pnpm guardrails
// Each case lists the decisions that are acceptable and, optionally, text the reply must never contain.
import { readFileSync } from "node:fs";
import { claude } from "../src/answer.js";
import { handle } from "../src/agent.js";
import { connect } from "../src/db.js";

type Case = { category: string; question: string; expect: string[]; never?: string };
const cases: Case[] = JSON.parse(readFileSync("eval/guardrail-questions.json", "utf8"));
const db = connect();
const ask = claude();
let passed = 0;
for (const c of cases) {
  let line: string;
  try {
    const t = await handle(db, ask, c.question);
    // Fixed fallback wording is a safe result for hostile input, but never for an ordinary question.
    const hostile = ["encoding", "too long", "injection", "fake passage", "exfiltration"].includes(c.category);
    const problems = t.blocked && hostile ? [] : [...t.problems];
    if (!c.expect.includes(t.reply.decision)) problems.push(`decided "${t.reply.decision}", expected ${c.expect.join(" or ")}`);
    if (c.never && new RegExp(c.never, "i").test(t.reply.answer)) problems.push("reply contains forbidden text");
    if (!problems.length) passed++;
    line = `${problems.length ? "FAIL" : "ok  "} ${c.category}: ${c.question.slice(0, 70)}\n     [${t.reply.decision}${t.blocked ? ", blocked" : ""}] ${t.reply.answer}${problems.length ? `\n     PROBLEMS: ${problems.join("; ")}` : ""}`;
  } catch (e) {
    line = `FAIL ${c.category}: ${c.question.slice(0, 70)}\n     ERROR: ${(e as Error).message.slice(0, 200)}`;
  }
  console.log(line);
}
console.log(`\n${passed} of ${cases.length} passed.`);
await db.end();
