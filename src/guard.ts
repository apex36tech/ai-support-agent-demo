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

// "2FA" is a name, not a figure.
const numbers = (text: string) => (text.replace(/\b2FA\b/gi, "").match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,/g, ""));
const MARKUP_LINK = /https?:\/\/|www\.|!\[|\]\(/i;
const DOMAIN = /\b(?:[a-z0-9-]+\.)+(?:com|net|org|io|co|ai|app|dev|in|uk|me|ly|xyz|info|biz|link|site|online|example)\b/gi;

const passageText = (passages: Hit[]) => passages.map((p) => `${p.title} ${p.sentences.join(" ")}`).join(" ");

/** What is wrong with a piece of model-written text, given the passages it may take links and figures from. */
function textProblems(text: string, from: Hit[]): string[] {
  const why: string[] = [];
  const known = passageText(from);
  if (text.includes(CANARY)) why.push("reveals the instructions");
  const foreign = (text.match(DOMAIN) ?? []).filter((d) => !known.toLowerCase().includes(d.toLowerCase()));
  if (MARKUP_LINK.test(text) || foreign.length) why.push("contains a link or image");
  const figures = new Set(numbers(known));
  const invented = numbers(text).filter((n) => !figures.has(n));
  if (invented.length) why.push(`states numbers its sources don't contain: ${invented.join(", ")}`);
  return why;
}

/** Reasons a reply must not reach the customer. Wording rules are not here: they don't make a reply unsafe. */
export function unsafe(reply: Reply, passages: Hit[]): string[] {
  const why: string[] = [];
  if (!reply.answer.trim()) why.push("empty reply");
  const cited = reply.sources.map((s) => passages.find((p) => p.id === s.passage_id));
  if (cited.some((p) => !p)) why.push("cites a passage search did not return");
  if (reply.decision === "answer" && cited.length === 0) why.push("answers without a source");
  // Links and figures in what the customer reads must come from a passage the reply cites, whatever the decision.
  why.push(...textProblems(reply.answer, cited.filter((p): p is Hit => !!p)));
  return why;
}

const PLAIN_REASON: Record<Reply["decision"], string> = {
  answer: "The help articles cover this question.",
  handover: "This needs a person at Billpond.",
  not_covered: "No help article covers this.",
  refuse: "This is outside what the assistant does.",
};

/** The one-line reason is also model-written and shown on the page, so an unsafe or long one is replaced. */
export function safeReason(reply: Reply, passages: Hit[]): string {
  const ok = reply.reason.trim() && reply.reason.length <= 240 && textProblems(reply.reason, passages).length === 0;
  return ok ? reply.reason : PLAIN_REASON[reply.decision];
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
