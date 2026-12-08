// One customer message, start to finish: clean it, search, one model call, checks, and a safe fallback.
import Anthropic from "@anthropic-ai/sdk";
import type pg from "pg";
import { check, SYSTEM, userMessage, type AskModel, type Reply } from "./answer.js";
import { cleanMessage, FALLBACK, MAX_MESSAGE_CHARS, safeReason, TOO_LONG, unsafe } from "./guard.js";
import { search, type Search } from "./retrieve.js";

export interface Turn {
  question: string;
  search: Search;
  reply: Reply;
  /** Anything wrong with what the model wrote. A replay with problems is never published. */
  problems: string[];
  /** True when the customer got fixed wording instead of the model's reply. */
  blocked: boolean;
}

const NOTHING: Search = { looked: [], passages: [], best: 0 };

export async function handle(db: pg.Pool, ask: AskModel, raw: string): Promise<Turn> {
  const question = cleanMessage(raw);
  if (!question || question.length > MAX_MESSAGE_CHARS) {
    return { question, search: NOTHING, reply: TOO_LONG, problems: [question ? "message too long" : "empty message"], blocked: true };
  }
  const found = await search(db, question);
  let reply: Reply;
  try {
    reply = await ask(SYSTEM, userMessage(question, found.passages));
  } catch (e) {
    // A bad key, an outage or a rate limit is ours to fix, so it still fails loudly.
    if (e instanceof Anthropic.APIError) throw e;
    // The message can quote model output, so it is logged here and never sent to the page.
    console.error("[model]", (e as Error).message.slice(0, 200));
    return { question, search: found, reply: FALLBACK, problems: ["the model did not return a usable reply"], blocked: true };
  }
  const why = unsafe(reply, found.passages);
  const problems = [...new Set([...check(reply, found.passages), ...why])];
  const shown = why.length ? FALLBACK : { ...reply, reason: safeReason(reply, found.passages) };
  return { question, search: found, reply: shown, problems, blocked: why.length > 0 };
}
