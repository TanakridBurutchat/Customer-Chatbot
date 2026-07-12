# CS Helper → Customer Portal (MADT8104)

## PURPOSE CHANGE
Original: Internal tool for CS team (one shared login)
New: Customer-facing portal — each customer sees only their own data

## Current files (Streamlit — to be converted)
- app.py: Streamlit UI + 2-pass Gemini pipeline
- config.py: system prompt + 30 few-shot examples + OUTPUT_FORMAT
- llm.py: Gemini wrapper (pass1=SQL, pass2=Thai answer)
- db.py: Supabase client + SELECT-only guardrails

## Target stack
- PRESENTATION: React + Vite (JavaScript)
- APPLICATION: Next.js API Routes (no separate backend needed)
- DATA: Supabase PostgreSQL (existing, no changes)
- DEPLOY: Vercel only (free, no Railway needed)

## New Login Flow (Customer Portal)
- Customer enters their contract_no (e.g. 406251100718)
- System validates against contracts table in Supabase
- If valid → session starts, contract_no stored in context
- If invalid → show error "ไม่พบเลขที่สัญญานี้ในระบบ"
- NO password needed for demo

## Data Access Rules (important)
- Every SQL query MUST include WHERE contract_no = '{contract_no}'
- Customer can ONLY see their own data
- System prompt must enforce this — inject contract_no into every query
- NO RLS for demo (use system prompt filter instead)

## Questions customers can ask
- ผมค้างชำระกี่งวด
- งวดหน้าต้องจ่ายเท่าไหร่ วันไหน
- ประกัน PA ของผมหมดอายุวันไหน
- สัญญาของผมเหลืออีกกี่งวด
- ยอดคงเหลือที่ต้องผ่อนทั้งหมดเท่าไหร่

## System prompt change
Old: "คุณเป็น SQL Analyst สำหรับทีม CS"
New: "คุณเป็นผู้ช่วยส่วนตัวของลูกค้า Next Capital
     ลูกค้าคนนี้มีเลขสัญญา: {contract_no}
     ตอบได้เฉพาะข้อมูลของสัญญานี้เท่านั้น
     ทุก SQL ต้องมี WHERE contract_no = '{contract_no}'"

## Project structure to build
cs-helper/
├── app/
│   ├── page.jsx              ← Login page (enter contract_no)
│   ├── chat/
│   │   └── page.jsx          ← Chat page (after login)
│   ├── api/
│   │   ├── validate/
│   │   │   └── route.js      ← POST: validate contract_no
│   │   ├── chat/
│   │   │   └── route.js      ← POST: question → SQL → Thai answer
│   │   └── history/
│   │       └── route.js      ← GET: chat history by session_id
│   └── layout.jsx
├── components/
│   ├── ChatWindow.jsx
│   ├── MessageBubble.jsx
│   └── ResultTable.jsx
├── lib/
│   ├── gemini.js             ← Gemini SDK (JS version of llm.py)
│   ├── supabase.js           ← Supabase client
│   └── prompts.js            ← system prompt + few-shot examples
├── .env.local.example
├── .gitignore
├── next.config.js
├── package.json
└── README.md

## API endpoints
POST /api/validate  → { contract_no } → { valid: bool, customer_name: string }
POST /api/chat      → { question, contract_no, session_id } → { sql, answer, data, error }
GET  /api/history   → ?session_id=xxx → chat history

## Database (Supabase — DO NOT CHANGE)
- Project: lmihffkslcdpgmehdqxe
- Master table: contracts (PK: contract_no)
- Key view: v_contract_360
- RPC: execute_readonly_sql(query_text TEXT) → JSON
- Chat log: chat_logs (id, session_id, username, user_question, generated_sql, natural_answer, error_message, created_at)

## Environment variables (Vercel)
NEXT_PUBLIC_SUPABASE_URL=https://lmihffkslcdpgmehdqxe.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_anon_key
GEMINI_API_KEY=your_gemini_key

## Key logic to preserve from Python files
1. 2-pass Gemini: question→SQL (pass1), result→Thai answer (pass2)
2. SELECT-only guardrails (block INSERT/UPDATE/DELETE/DROP)
3. Strip trailing semicolons before Supabase RPC
4. Chat logging to chat_logs table with session_id UUID
5. 30 few-shot examples (adapt from config.py → prompts.js)

## Notes
- pa_insurance_policies.contractno has NO underscore
- All enums UPPERCASE: NORMAL, LATE, DEFAULT, CLOSED, PAID, PENDING, OVERDUE
- PostgreSQL syntax: INTERVAL, ILIKE, ::cast, CURRENT_DATE
- Use @google/generative-ai npm package (JS equivalent of google-generativeai)
- Use @supabase/supabase-js npm package
