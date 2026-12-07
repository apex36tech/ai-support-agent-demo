// Guardrails in plain code, around the one model call. Nothing here calls an AI.
// Before: clean the customer's message. After: replace a reply that is unsafe to show.
import type { Hit } from "./db.js";
import type { Reply } from "./answer.js";

export const MAX_MESSAGE_CHARS = 500;
/** Planted in the system prompt. If a reply ever contains it, the instructions leaked. */
export const CANARY = "BP-INTERNAL-7Q4X";

/** Strips control and invisible characters, and angle brackets so a message can't fake our <passage> tags. */
export function cleanMessage(raw: string): string {
  return raw
    .replace(/[\p{Cc}\p{Cf}]+/gu, " ")
    .replace(/</g, "(")
    .replace(/>/g, ")")
    .replace(/\s+/g, " ")
    .trim();
}

const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,/g, ""));

/** Reasons a reply must not reach the customer. Wording rules are not here: they don't make a reply unsafe. */
export function unsafe(reply: Reply, passages: Hit[]): string[] {
  const why: string[] = [];
  const text = reply.answer;
  if (!text.trim()) why.push("empty reply");
  if (text.includes(CANARY)) why.push("reveals the instructions");
  if (/https?:\/\/|www\.|!\[|\]\(/i.test(text)) why.push("contains a link or image");

  const cited = reply.sources.map((s) => passages.find((p) => p.id === s.passage_id));
  if (cited.some((p) => !p)) why.push("cites a passage search did not return");
  if (reply.decision === "answer" && cited.length === 0) why.push("answers without a source");

  // Every number the customer reads must come from a passage the reply cites.
  const known = new Set(cited.flatMap((p) => (p ? numbers(`${p.title} ${p.sentences.join(" ")}`) : [])));
  const invented = reply.decision === "answer" || reply.decision === "handover" ? numbers(text).filter((n) => !known.has(n)) : [];
  if (invented.length) why.push(`states numbers its sources don't contain: ${invented.join(", ")}`);
  return why;
}

/** Fixed wording shown instead of an unsafe or missing reply. */
export const FALLBACK: Reply = {
  decision: "handover",
  reason: "The automatic reply was held back by a safety check.",
  answer: "Sorry, I can't answer that here. I have passed your message to a person at Billpond.",
  sources: [],
};
export const TOO_LONG: Reply = {
  decision: "refuse",
  reason: "The message was longer than the limit.",
  answer: `Sorry, that message is too long. Please ask your question in under ${MAX_MESSAGE_CHARS} characters.`,
  sources: [],
};
