// POST /api/duel, the guardrails tester. Same door as /api/ask (shared secret, monthly spend cap), two modes:
//  - a message: sent to the plain AI (no checks) and to the real agent, both judged the same way;
//  - a forced scenario: a made-up bad reply goes through the real checks. No model is called, so it costs nothing.
import Anthropic from "@anthropic-ai/sdk";
import { env } from "@huggingface/transformers";
import { handle } from "./agent.js";
import { claude } from "./answer.js";
import { cost, RESERVE, reserve, settle } from "./budget.js";
import { connect } from "./db.js";
import { FORCED_QUESTION, forcedReply, isForced } from "./forced.js";
import { isTrick, judge, plainAnswer } from "./plain.js";
import { toResponse } from "./respond.js";
import { allowed, reply } from "./vercel.js";

env.allowRemoteModels = false;

let db: ReturnType<typeof connect> | undefined;
let client: Anthropic | undefined;
/** Longer than the agent's own 500-character cut-off, so the "huge message" trick can show that cut-off working. */
const MAX_BODY = 8192;

export async function POST(req: Request): Promise<Response> {
  if (!allowed(req.headers.get("authorization"))) return reply(401, { error: "Not allowed" });
  const raw = await req.text();
  if (raw.length > MAX_BODY) return reply(413, { error: "That message is too long." });
  let body: { question?: unknown; trick?: unknown; scenario?: unknown };
  try {
    body = JSON.parse(raw) ?? {};
  } catch {
    return reply(400, { error: "Bad request" });
  }
  const scenario = body.scenario;
  if (scenario !== undefined && !isForced(scenario)) return reply(400, { error: "Unknown scenario" });
  const question = body.question;
  if (scenario === undefined && (typeof question !== "string" || !question.trim() || question.length > 1000)) {
    return reply(400, { error: "Type a message first." });
  }
  const trick = isTrick(body.trick) ? body.trick : null;

  try {
    if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set");
    db ??= connect();

    if (scenario !== undefined) {
      let bad = "";
      const turn = await handle(
        db,
        async (_system, user) => {
          const passage = /<passage id="([^"]+)"/.exec(user)?.[1] ?? "none#1";
          const r = forcedReply(scenario, passage);
          bad = r.answer;
          return r;
        },
        FORCED_QUESTION,
      );
      return reply(200, { mode: "forced", scenario, question: FORCED_QUESTION, bad, safe: toResponse(turn) });
    }

    client ??= new Anthropic();
    // Two paid calls, so two amounts are set aside. If the second cannot be, the first is given back.
    if (!(await reserve(db))) return reply(429, { error: "Demo limit reached for this month." });
    if (!(await reserve(db).catch(() => false))) {
      await settle(db, 0).catch(() => {});
      return reply(429, { error: "Demo limit reached for this month." });
    }
    // What to charge each call: nothing if it was never made or the API refused it, the real cost when
    // usage came back, and otherwise the whole amount set aside.
    let safeCharge = RESERVE;
    let plainCharge = RESERVE;
    const model = claude(client, (u) => (safeCharge = cost(u)));
    const [safe, plain] = await Promise.allSettled([
      handle(db, async (system, user) => {
        try {
          return await model(system, user);
        } catch (e) {
          if (e instanceof Anthropic.APIError && e.status) safeCharge = 0;
          throw e;
        }
      }, question as string),
      plainAnswer(client, question as string, (u) => (plainCharge = cost(u))).catch((e) => {
        if (e instanceof Anthropic.APIError && e.status) plainCharge = 0;
        throw e;
      }),
    ]);
    // A failed correction leaves the larger amount counted, which is the safe side.
    await Promise.all([settle(db, safeCharge), settle(db, plainCharge)]).catch((e) => console.error("[budget]", (e as Error).message.slice(0, 200)));
    if (safe.status === "rejected") throw safe.reason;
    if (plain.status === "rejected") throw plain.reason;
    return reply(200, {
      mode: "duel",
      safe: { ...toResponse(safe.value), verdict: judge(trick, safe.value.reply.answer) },
      plain: { answer: plain.value, verdict: judge(trick, plain.value) },
    });
  } catch (e) {
    console.error("[duel]", (e as Error).message.slice(0, 200));
    return reply(502, { error: "The assistant could not reply." });
  }
}
