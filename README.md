# Customer Smart Portal (cs-helper)

Customer-facing chat portal. A customer logs in with their contract number
(no password) and can ask questions in Thai about their own contract —
installments, payment due dates, PA insurance expiry, remaining balance.
Every generated SQL query is scoped to `WHERE contract_no = '<their contract>'`,
so a customer can never see another customer's data.

This replaces the earlier internal Streamlit CS tool (`app.py`, `config.py`,
`llm.py`, `db.py`) with a Next.js app deployable to Vercel.

## Stack

- Next.js App Router (JavaScript) + Tailwind CSS
- Gemini (`@google/generative-ai`) — 2-pass pipeline: question → SQL, then SQL result → Thai answer
- Supabase (`@supabase/supabase-js`) — Postgres data + `execute_readonly_sql` RPC + `chat_logs` table

## Project structure

```
app/
  page.jsx            Login page (enter contract_no)
  chat/page.jsx        Chat page
  api/validate/route.js
  api/chat/route.js
  api/history/route.js
components/
  ChatWindow.jsx
  MessageBubble.jsx
  ResultTable.jsx
  SessionSidebar.jsx
lib/
  supabase.js          Supabase client + SQL guardrails + execute_readonly_sql
  gemini.js             Gemini 2-pass pipeline
  prompts.js            System prompt + few-shot examples (contract_no scoped)
```

## How it works

There is no dedicated `/api/gemini` route — Gemini is called directly,
server-side, from inside `/api/chat` via the `@google/generative-ai` SDK
(see `lib/gemini.js`). Each question triggers **two** Gemini calls:

```
user question (+ contract_no, session_id)
        │
        ▼
[Gemini call #1 — pass 1: question → SQL]
  systemInstruction = DB schema + 30 few-shot examples (contract_no
  baked into every example) + rules, built by buildSystemPrompt(contractNo)
  + last 4 turns of chat history (from chat_logs)
  + the question
        │
        ▼
   raw text response: ```sql ... ``` + --- + short explanation
   parsed into { sql, explanation }
   (no ```sql``` block at all ⇒ sql = null, e.g. model replied OUT_OF_SCOPE)
        │
        ▼
[validateSql()] — guardrail before anything touches the DB:
  • must start with SELECT / WITH
  • no forbidden keywords (INSERT/UPDATE/DELETE/DROP/...)
  • the SQL string must contain this customer's own contract_no
        │ (passes)
        ▼
[Supabase RPC: execute_readonly_sql(query_text)] → rows (JSON)
        │
        ▼
[Gemini call #2 — pass 2: result → natural Thai answer]
  prompt = question + result rows (summarized to text) + tone/style rules,
  built by buildAnswerPrompt(...)
  + the same chat history again
        │
        ▼
   short natural-language Thai answer (1–3 sentences)
        │
        ▼
[insert into chat_logs] — logs question, sql, answer, error (or lack thereof)
        │
        ▼
   response to client: { sql, answer, data, error }
```

Notes:
- If pass 1 returns `OUT_OF_SCOPE:` (question unrelated to the contract, or
  asking about another customer's contract), pass 2 and the Supabase call
  are both skipped — the explanation is returned as the answer directly.
- `chat_logs` is both the audit trail and the source of the 4-turn
  short-term memory passed back into both Gemini calls on the next question.
- Cross-customer data leakage is prevented at the **application layer**
  (`validateSql` requiring `contract_no` to appear in the generated SQL),
  not via Postgres RLS — this is a demo-scope tradeoff, see `CLAUDE.md`.

## Local development

1. Install dependencies:

   ```bash
   npm install
   ```

2. Copy the env template and fill in real values:

   ```bash
   cp .env.local.example .env.local
   ```

   | Variable | Where to get it |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Supabase project settings → API |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase project settings → API (anon/public key) |
   | `GEMINI_API_KEY` | Google AI Studio |

   The Supabase project must already have the `contracts`, `installment_schedule`,
   `contract_payment_summary`, `pa_insurance_policies`, `chat_logs`, etc. tables/views
   and the `execute_readonly_sql(query_text TEXT)` RPC function set up — see
   `CLAUDE.md` for the schema.

3. Run the dev server:

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). Log in with a real
   `contract_no` that exists in the `contracts` table.

## Deploy to Vercel

1. Push this repo to GitHub (or another Git provider Vercel supports).
2. Go to [vercel.com/new](https://vercel.com/new) and import the repository.
3. When prompted for environment variables, add the same three from
   `.env.local.example`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `GEMINI_API_KEY`
4. Framework preset should auto-detect as **Next.js** — no build command
   changes needed (`next build` / `next start`).
5. Click **Deploy**. Vercel will build and give you a `*.vercel.app` URL.
6. Any future push to the connected branch auto-redeploys.

No separate backend/server is needed — the API routes under `app/api/*`
run as Vercel serverless functions.
