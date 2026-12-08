# PLAN: Demo 2, AI support agent

Source: the Labs handoff of 4 Dec 2026 (`spec/LABS-TIER1-PART2-AND-TIER2.md`, section 2). **The scope below replaces much of that spec**, by the owner's decision on 4 Dec 2026: fewer AI services, a simple architecture, and no running cost.

## Update, 7 Dec 2026

The website page is being built as a **live chat** instead of a replay, so some rows below about the website no longer describe it. The agent is hosted on Vercel with its passages in Neon; the website limits requests and `src/budget.ts` caps spend.

## What changed from the spec, and why

| Spec | This repo | Why |
|---|---|---|
| Live chat on the website, streamed answers, one AI call per visitor message | The website replays **one saved run** of 10 preset questions (`replays/<date>.json`). Anyone can run the agent live from this repo with their own credentials | No running cost, nothing to abuse, no key on a server |
| Voyage `voyage-4-lite` embeddings, `vector(1024)` | `bge-small-en-v1.5` (MIT) running locally via transformers.js, `vector(384)` in pgvector | Vector search without a second AI company, account or bill |
| Neon `support` schema, `labs_shared` ledger, migrations | Local Docker Postgres 18 with pgvector (`docker-compose.yml`, `db/schema.sql`) | Nothing is hosted. Neon's `support` schema and `labs-db-support-url` stay untouched |
| Rate limits, answer cache, kill switch, spend slice, CORS, Cloud Run, health route | Not built | Nothing is hosted, so there is nothing to protect or pay for |
| Hand-over form, 30-day retention, `/report` with live counts | Not built. The website shows a report for the visitor's own session, from the replay | No visitor data is collected |
| LLM judge (`claude-sonnet-5-5`) and 85% / 90% eval targets | Plain-code checks on each reply (`src/answer.ts` `check`), the preset set with expected decisions, and a search-only check | One model in the project; the checks are deterministic and cost nothing |
| 10-item prompt-injection set | Two injection-style presets (ignore the rules, off topic) plus a rule in the prompt | Enough for a demo; a client build gets a full set |
| Next.js app (`app/page.tsx`, API routes) | Command-line scripts (`pnpm ask`, `pnpm replay`) | The chat UI lives on the Labs page; the repo stays small |
| Recording | Not needed | The page replays real outputs |

## How it works

1. `pnpm ingest`: the 35 articles in `content/help/` are split into passages of a few sentences; each passage (with its title and the other words people use for the topic) becomes a 384-number vector and goes into pgvector.
2. A question becomes a vector the same way (with bge's query instruction), and pgvector returns the 8 closest passages. Passages under the similarity cut-off are dropped; at most 5 go to the model.
3. **One** Claude Haiku 5.5 call (`src/answer.ts`) reads the question and those passages and returns JSON: a decision (`answer`, `handover`, `not_covered`, `refuse`), the reply, a reason for the support team, and the passage ids and sentence numbers it used.
4. Plain code checks the reply: cited passages and sentences must exist in what search returned; an answer must cite something; the site's copy rules hold. Problems are reported, never fixed by hand.

## Build-day facts (4 Dec 2026)

| Check | Result |
|---|---|
| Embedding model | `Xenova/bge-small-en-v1.5` at revision `ea104dac...`, q8 ONNX, **34 MB** download, 384 dimensions, CLS pooling, query prefix "Represent this sentence for searching relevant passages: " |
| Answer model | `claude-haiku-5-5`, structured output with zod, effort `medium`. Temperature can't be set on this model, so a re-run can word replies differently; the saved replay is the record |
| `@anthropic-ai/sdk` | 1.17.0, pinned |
| `@huggingface/transformers` | 4.3.2, pinned |
| Postgres | `pgvector/pgvector:pg18` in Docker on port 5434 |
| Node | 22.23.5 via nvm |
| Similarity cut-off | **0.6** (see below) |

## Tasks

- [x] Repo layout, `docker-compose.yml`, `db/schema.sql`, `.env.example`
- [x] `src/content.ts`: load articles, split into passages and numbered sentences
- [x] `src/embed.ts`, `src/db.ts`, `src/retrieve.ts`: local vectors, pgvector search, cut-off
- [x] `src/answer.ts`, `src/agent.ts`: the one model call and the checks
- [x] Scripts: `ingest`, `search-check`, `ask`, `replay`
- [x] Unit tests with no model call (`test/content.test.ts`, `test/answer.test.ts`)
- [x] 35 Billpond articles in `content/help/`, CC BY 4.0: 265 to 383 words each, 116 passages
- [x] `eval/search-questions.json` (36 covered, 10 not covered) and the cut-off chosen from it
- [x] Search integration test on the Docker database (`test/search.test.ts`)
- [x] README
- [x] The replay run, saved to `replays/`
- [x] Guardrails (`src/guard.ts`) and attack questions (`pnpm guardrails`)
- [x] Hosted on Vercel with Neon; per-visitor limits on the website route; $30 monthly spend cap (`src/budget.ts`)
- [x] Website: the Labs page (live chat)

## Choosing the cut-off

`pnpm search-check` on 4 Dec 2026, 46 questions:

- The right article came first for 33 of 36 covered questions, and was among the 5 passages the model reads for **36 of 36**.
- Covered questions scored 0.621 at the lowest. Not-covered questions scored up to 0.758 ("Can Billpond file my tax return?" lands on the tax settings article).

So no cut-off separates covered from uncovered questions, and the cut-off isn't asked to. It is set just under the lowest covered score, at **0.6**, and only drops messages far from every article (the poem, the weather, a mobile app, dark mode). For everything above it, the model reads the passages and decides whether they answer the question, which is why `not_covered` is one of its decisions. The website should not claim "nothing matched" as a search result for questions that cleared the cut-off.
