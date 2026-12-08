# AI support agent demo

**Demo on sample data.** Billpond is a fictional invoicing app; its help centre was written for this demo.

A small, open-source AI support agent. It answers customer questions only from a help centre, says which article and which sentences it used, and passes the customer to a person when it should: account changes, billing problems, questions the help centre doesn't cover, and attempts to make it break its rules.

It's built by [Apex36](https://www.apex36tech.com) and shown on the [Apex36 Labs page](https://www.apex36tech.com/labs/support-agent).

## How it works

```
question ──► local embedding model ──► pgvector: closest passages ──► cut-off ──► Claude Haiku (one call) ──► checks ──► reply
              (bge-small, free)          (Postgres, Docker)                        decision + answer + sources
```

1. **Search by meaning, in your own Postgres.** Each help article is split into passages of a few sentences. A small open-source model (`bge-small-en-v1.5`, MIT, 34 MB) runs on your machine and turns each passage into 384 numbers, stored with pgvector. A question is turned into numbers the same way, and Postgres returns the closest passages. "Can I get my money back?" finds the refund policy without the word "refund". There's no embeddings API, account or bill.
2. **One AI call.** Claude Haiku 5.5 reads the question and the passages that cleared the similarity cut-off, and returns structured JSON:
   - `decision`: `answer`, `handover`, `not_covered` or `refuse`
   - `answer`: what the customer reads
   - `sources`: the passage ids and sentence numbers the answer used
   - `reason`: one line for the support team
3. **Plain-code checks.** Every cited passage and sentence must be one that search returned, an answer must cite something, and the wording must follow the house style. A failing reply is reported, never patched.

## Guardrails

- **Before the call:** messages are limited to 500 characters; control characters and angle brackets are removed so a message cannot fake a help passage.
- **In the prompt:** answer only from the passages; refuse other topics; never act on accounts, give advice or reveal the instructions.
- **After the call:** a reply that contains the internal marker, links somewhere its sources do not, cites nothing real or states a figure in digits that its sources do not contain is replaced with a fixed hand-over message. So is a reply the model declines to write. The one-line reason shown beside a reply is checked the same way and replaced with a plain sentence if it fails.
- **Test it:** `pnpm guardrails` runs off-topic and attack questions through the real agent (this calls the model).

The website that calls the hosted agent applies per-visitor and daily limits, and `src/budget.ts` caps monthly spend. Not built: personal data redaction and checks across several messages (each question is answered on its own). Figures written as words are not checked. These checks reduce risk and cannot guarantee every attack is stopped.

The rules for when to hand over or refuse are in the system prompt in `src/answer.ts`. Nothing in a customer message or a help article can change them.

## Run it

Needs Node 22, pnpm and Docker.

```bash
pnpm install
pnpm db:up          # Postgres 18 with pgvector on localhost:5434
pnpm ingest         # downloads the 34 MB model once, then stores the passages
pnpm search-check   # search only: no AI call, no cost
```

To ask the agent anything, sign in to the Claude API first:

```bash
ant auth login      # or set ANTHROPIC_API_KEY
pnpm ask "How do refunds work?"
```

`pnpm replay` runs the preset questions in `eval/preset-questions.json` and saves exactly what came back to `replays/<date>.json`.

`pnpm chat` starts a server on `localhost:4173` that answers `POST /api/ask`, for trying your own questions from a page on the same computer. The website page can use it in local development through `LABS_SUPPORT_AGENT_URL`. It is not a public server: it has no per-visitor limits or spend cap.

Tests run without any AI call: `pnpm test`.

## Hosting

Runs on Vercel as one function, `POST /api/ask` (`api/ask.js`, built from `src/vercel.ts`). The build downloads the search model so it ships with the function. Deploy with `vercel deploy --prod`; pushing to GitHub does not deploy.

Settings the function needs: `ANTHROPIC_API_KEY`, `DATABASE_URL` (a login that can only read the passages table) and `AGENT_SHARED_SECRET` (32 characters or more). Callers send the secret as `Authorization: Bearer ...`; without it every request is refused. The function has no per-visitor limits of its own: the calling website applies them.

**Monthly spend cap: $30** (`src/budget.ts`), counted in the `spend` table from each reply's token usage. It refuses when the cap is reached or the total cannot be written. It only sees calls made by this code, so keep a limit on the model account too. The login in `DATABASE_URL` needs `select, insert, update` on `spend`.

## Use it with your own help centre

Replace `content/help/` with your articles (Markdown with `title`, `category`, `slug` and an optional `also` list of other words people use), run `pnpm ingest`, then change the hand-over rules in `src/answer.ts` to match your support policy. For a large help centre, a hosted embeddings model and an index on the vector column are worth adding.

## Licence

- Code: MIT (`LICENSE`).
- Help articles in `content/help/`: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), written by Apex36 for this demo.
- `bge-small-en-v1.5` by BAAI: MIT.
