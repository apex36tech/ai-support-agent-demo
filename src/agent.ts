// One customer message, start to finish: search, one model call, checks.
import type pg from "pg";
import { check, SYSTEM, userMessage, type AskModel, type Reply } from "./answer.js";
import { search, type Search } from "./retrieve.js";

export interface Turn {
  question: string;
  search: Search;
  reply: Reply;
  problems: string[];
}

export async function handle(db: pg.Pool, ask: AskModel, question: string): Promise<Turn> {
  const found = await search(db, question);
  const reply = await ask(SYSTEM, userMessage(question, found.passages));
  return { question, search: found, reply, problems: check(reply, found.passages) };
}
