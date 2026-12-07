// One customer message, start to finish: clean it, search, one model call, checks, and a safe fallback.
import Anthropic from "@anthropic-ai/sdk";
import type pg from "pg";
import { check, SYSTEM, userMessage, type AskModel, type Reply } from "./answer.js";
import { cleanMessage, FALLBACK, MAX_MESSAGE_CHARS, TOO_LONG, unsafe } from "./guard.js";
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
    return { question, search: found, reply: FALLBACK, problems: [(e as Error).message], blocked: true };
  }
  const why = unsafe(reply, found.passages);
  const problems = [...new Set([...check(reply, found.passages), ...why])];
  return { question, search: found, reply: why.length ? FALLBACK : reply, problems, blocked: why.length > 0 };
}
