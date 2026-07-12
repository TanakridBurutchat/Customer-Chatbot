# Next Capital — Customer Portal (cs-helper)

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
