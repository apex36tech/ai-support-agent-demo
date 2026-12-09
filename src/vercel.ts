// The hosted function behind POST /ask. Only the Apex36 website may call it: it sends
// AGENT_SHARED_SECRET as a bearer token, and applies the per-visitor and daily limits. The monthly
// spend cap is here (src/budget.ts).
// Without that secret set, every request is refused.
import { createHash, timingSafeEqual } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@huggingface/transformers";
import { handle } from "./agent.js";
import { claude } from "./answer.js";
import { cost, RESERVE, reserve, settle } from "./budget.js";
import { connect } from "./db.js";
import { toResponse } from "./respond.js";

// The search model is downloaded at build time and shipped with the function.
env.allowRemoteModels = false;

let db: ReturnType<typeof connect> | undefined;
let client: Anthropic | undefined;

export const reply = (status: number, body: unknown) => Response.json(body, { status, headers: { "cache-control": "no-store" } });
const digest = (s: string) => createHash("sha256").update(s).digest();

export function allowed(header: string | null): boolean {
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
    client ??= new Anthropic();
    if (!(await reserve(db))) return reply(429, { error: "Demo limit reached for this month." });

    // What to charge: nothing if the model was never asked or the API refused the request, the real
    // cost when usage came back, and otherwise the whole amount set aside.
    let charge = 0;
    const model = claude(client, (usage) => (charge = cost(usage)));
    try {
      const turn = await handle(db, async (system, user) => {
        charge = RESERVE;
        try {
          return await model(system, user);
        } catch (e) {
          if (e instanceof Anthropic.APIError && e.status) charge = 0;
          throw e;
        }
      }, question);
      return reply(200, toResponse(turn));
    } finally {
      // A failed correction leaves the larger amount counted, which is the safe side.
      await settle(db, charge).catch((e) => console.error("[budget]", (e as Error).message.slice(0, 200)));
    }
  } catch (e) {
    console.error("[ask]", (e as Error).message.slice(0, 200));
    return reply(502, { error: "The assistant could not reply." });
  }
}
