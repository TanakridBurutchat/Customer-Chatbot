# Customer Smart Portal (cs-helper)

Customer-facing chat portal. A customer logs in with their contract number
(no password) and can ask questions in Thai about their own contract —
installments, payment due dates, PA insurance expiry, remaining balance.
Every generated SQL query is scoped to `WHERE contract_no = '<their contract>'`,
so a customer can never see another customer's data.

This replaces the earlier internal Streamlit CS tool (`app.py`, `config.py`,
`llm.py`, `db.py`) with a Next.js app deployable to Vercel.

## Features

### 1. Interface — Next.js App

A Thai-first portal with separate customer and customer-service entry points.

- Contract selection and validation before entering chat
- Customer Service login choices for `Agent001`, `Agent002`, and `Agent003`
- Suggested questions for common contract, payment, and PA insurance topics
- Natural chat bubbles with tables for multi-row query results
- Optional SQL viewer for transparency
- New-chat, chat history, and logout controls

### 2. Gemini Generative Engine

Gemini interprets the customer's question, generates a scoped read-only SQL query,
and turns the returned data into a clear, customer-friendly answer in Thai.

- Understands questions in Thai or English
- Uses contract data context and recent conversation history
- Produces SQL only for the active contract
- Summarizes real database results in natural language

### 3. Supabase PostgreSQL

Supabase stores customer contract data and chat history, and runs approved read-only
queries through a database RPC.

- Supports contract, installment, payment, PA insurance, document, and guarantor data
- Uses the `v_contract_360` view for unified contract information
- Blocks write operations and executes queries through `execute_readonly_sql`
- Saves chat questions, generated SQL, answers, errors, and timestamps in `chat_logs`

### 4. API & Data Journey Flow

1. The customer sends a **question**, active **contract number**, and **session ID** to `POST /api/chat`.
2. The Gemini engine interprets the question and writes a contract-scoped SQL query.
3. The app validates that the query is read-only and restricted to the active contract, then calls Supabase's `execute_readonly_sql` RPC.
4. Gemini converts the returned rows into a natural Thai answer.
5. The chat displays the answer and, when useful, a result table; the interaction is saved to chat history.

### 5. AI-Generated Customer Response

After the database query completes, Gemini performs a second response-generation pass
to turn the real query result into a concise, friendly answer for the customer.

- Uses the actual rows returned by Supabase, not a generic response
- Communicates naturally in Thai and can match the customer's language
- Summarizes key values instead of exposing technical database details
- Shows a result table alongside the answer when multiple records are relevant

### 6. Answer Feedback

Customers can rate each AI answer directly under the response.

- 👍 marks the answer as helpful and saves the rating
- 👎 optionally asks why the answer was not helpful
- Ratings and optional comments are saved to Supabase for later quality review

### 7. Admin Ticketing

Customers can contact an administrator when they need human support.

- A customer enters a problem description and Gemini generates a short Ticket subject
- Each Ticket has its own ID and starts in the `Pending` status
- Customer Service agents manage Tickets in `Pending`, `Working`, and `Closed` states
- Agents can reply in the Ticket conversation and close a resolved Ticket

## How Gemini Works

Gemini is called server-side from `POST /api/chat`; there is no separate
`/api/gemini` endpoint. Each customer question uses a two-pass process:

```text
Customer question + contract number + session ID
        │
        ▼
Gemini pass 1: question → contract-scoped SQL
        │
        ▼
SQL safety validation → Supabase read-only RPC → result rows
        │
        ▼
Gemini pass 2: result rows → natural-language customer answer
        │
        ▼
Save the question, SQL, answer, and any error to chat history
```

1. **Question to SQL** — `buildSystemPrompt(contractNo)` provides the database
   schema, few-shot examples, the active contract number, and SQL safety rules.
   Gemini returns a SQL block plus a short explanation.
2. **Safety validation** — before a query reaches Supabase, `validateSql()`
   permits only `SELECT` or `WITH` queries, blocks write/dangerous keywords,
   and requires the active customer contract number in the SQL.
3. **Database query** — validated SQL runs through the Supabase
   `execute_readonly_sql(query_text)` RPC and returns JSON rows.
4. **Customer-friendly answer** — Gemini receives the question and a compact
   summary of the returned rows, then writes a concise Thai response. Result
   tables are shown when multiple records are useful.
5. **Chat memory and audit trail** — each interaction is stored in `chat_logs`.
   The route uses saved session history as context for later questions.

If Gemini determines that a question is out of scope or does not return a SQL
block, the database query and second Gemini pass are skipped and its explanation
is returned directly to the customer.

> **Demo security note:** contract filtering is enforced in the application SQL
> guardrail. A production deployment should add authenticated sessions, API
> authorization, and Postgres Row Level Security (RLS).

## Technology Stack

- Next.js App Router (JavaScript) + Tailwind CSS
- Gemini (`@google/generative-ai`) — question → SQL → natural-language answer
- Supabase (`@supabase/supabase-js`) — PostgreSQL data, `execute_readonly_sql` RPC, and `chat_logs`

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

   To enable answer feedback and Ticketing, also run
   [`supabase/ticketing_schema.sql`](supabase/ticketing_schema.sql) in the Supabase SQL Editor.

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
