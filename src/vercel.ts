// The hosted function behind POST /ask. Only the Apex36 website may call it: it sends
// AGENT_SHARED_SECRET as a bearer token, and applies the per-visitor and daily limits.
// Without that secret set, every request is refused.
import { createHash, timingSafeEqual } from "node:crypto";
import { env } from "@huggingface/transformers";
import { handle } from "./agent.js";
import { claude, type AskModel } from "./answer.js";
import { connect } from "./db.js";
import { toResponse } from "./respond.js";

// The search model is downloaded at build time and shipped with the function.
env.allowRemoteModels = false;

let db: ReturnType<typeof connect> | undefined;
let ask: AskModel | undefined;

const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const digest = (s: string) => createHash("sha256").update(s).digest();

function allowed(header: string | null): boolean {
  const secret = process.env.AGENT_SHARED_SECRET ?? "";
  return secret.length >= 32 && timingSafeEqual(digest(header ?? ""), digest(`Bearer ${secret}`));
}

export async function POST(req: Request): Promise<Response> {
  if (!allowed(req.headers.get("authorization"))) return reply(401, { error: "Not allowed" });
  const raw = await req.text();
  if (raw.length > 4096) return reply(413, { error: "That message is too long." });
  let question: unknown;
  try {
    question = JSON.parse(raw)?.question;
  } catch {
    return reply(400, { error: "Bad request" });
  }
  if (typeof question !== "string" || !question.trim()) return reply(400, { error: "Type a question first." });

  try {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    db ??= connect();
    ask ??= claude();
    return reply(200, toResponse(await handle(db, ask, question)));
  } catch (e) {
    console.error("[ask]", (e as Error).message.slice(0, 200));
    return reply(502, { error: "The assistant could not reply." });
  }
}
