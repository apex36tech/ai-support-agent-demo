// What a chat page receives for one turn. Shared by the local server and the hosted function.
import type { Turn } from "./agent.js";

/** What stopped or handled this reply: our code checks, a person, or the AI's own judgement. */
export const handledBy = (t: Pick<Turn, "blocked" | "reply">) => (t.blocked ? "code" : t.reply.decision === "handover" ? "person" : "ai");

export function toResponse(t: Turn) {
  const used = new Map(t.reply.sources.map((s) => [s.passage_id, s.sentences]));
  return {
    decision: t.reply.decision,
    answer: t.reply.answer,
    reason: t.reply.reason,
    blocked: t.blocked,
    by: handledBy(t),
    problems: t.problems,
    looked: t.search.looked.map(({ title, category, similarity }) => ({ title, category, similarity })),
    read: t.search.passages.length,
    sources: t.blocked
      ? []
      : t.search.passages
          .filter((p) => used.has(p.id))
          .map((p) => ({
            title: p.title,
            category: p.category,
            sentences: p.sentences.map((text, i) => ({ text, used: used.get(p.id)!.includes(i + 1) })),
          })),
  };
}
