// A local server for typing your own questions: pnpm chat [path/to/page.html]
// POST /api/ask {"question": "..."} answers; give it an HTML file to serve a test page at /.
// For this computer only. It is not a public server: no accounts, no spend ledger, one process.
import { createServer, type ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { claude } from "../src/answer.js";
import { handle } from "../src/agent.js";
import { connect } from "../src/db.js";

const PORT = Number(process.env.PORT ?? 4173);
const PAGE = process.argv[2];
const PER_MINUTE = 15; // a stuck page or script can't run up a bill
const PER_RUN = 200;
const HOSTS = [`localhost:${PORT}`, `127.0.0.1:${PORT}`];

const db = connect();
const ask = claude();
let recent: number[] = [];
let total = 0;

const send = (res: ServerResponse, status: number, body: unknown) => {
  res.writeHead(status, { "content-type": "application/json", "cache-control": "no-store" });
  res.end(JSON.stringify(body));
};

createServer(async (req, res) => {
  // Only this machine's own page may call: stops other websites spending the key through your browser.
  const host = req.headers.host ?? "";
  if (!HOSTS.includes(host)) return send(res, 403, { error: "Not allowed" });
  if (req.method === "GET" && req.url === "/") {
    if (!PAGE) return send(res, 200, { ok: true, ask: "POST /api/ask" });
    res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" });
    return res.end(readFileSync(PAGE));
  }
  if (req.method !== "POST" || req.url !== "/api/ask") return send(res, 404, { error: "Not found" });
  if (req.headers.origin !== `http://${host}` || req.headers["content-type"] !== "application/json") return send(res, 403, { error: "Not allowed" });

  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 4096) return send(res, 413, { error: "That message is too long." });
  }
  let question: unknown;
  try {
    question = JSON.parse(raw).question;
  } catch {
    return send(res, 400, { error: "Bad request" });
  }
  if (typeof question !== "string" || !question.trim()) return send(res, 400, { error: "Type a question first." });

  const now = Date.now();
  recent = recent.filter((t) => now - t < 60_000);
  if (recent.length >= PER_MINUTE || total >= PER_RUN) return send(res, 429, { error: "Demo limit reached for now. Wait a minute and try again." });
  recent.push(now);
  total++;

  try {
    const t = await handle(db, ask, question);
    const used = new Map(t.reply.sources.map((s) => [s.passage_id, s.sentences]));
    send(res, 200, {
      decision: t.reply.decision,
      answer: t.reply.answer,
      reason: t.reply.reason,
      blocked: t.blocked,
      problems: t.problems,
      looked: t.search.looked.map(({ title, category, similarity }) => ({ title, category, similarity })),
      read: t.search.passages.length,
      sources: t.blocked ? [] : t.search.passages.filter((p) => used.has(p.id)).map((p) => ({
        title: p.title,
        category: p.category,
        sentences: p.sentences.map((text, i) => ({ text, used: used.get(p.id)!.includes(i + 1) })),
      })),
    });
  } catch (e) {
    console.error((e as Error).message.slice(0, 200));
    send(res, 502, { error: "The assistant could not reply. Check the terminal for the reason." });
  }
}).listen(PORT, "127.0.0.1", () => console.log(`Open http://localhost:${PORT}`));
