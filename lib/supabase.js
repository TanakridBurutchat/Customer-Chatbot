import { createClient } from "@supabase/supabase-js";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

let supabase;

// Public, unauthenticated client — only for genuinely public reads that
// don't touch RLS-protected tables (contract_no existence check, the
// contracts dropdown list).
export function getSupabaseClient() {
  if (!supabase) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    supabase = createClient(url, key);
  }
  return supabase;
}

// Server-only, bypasses RLS entirely. Used for staff-side ticket actions
// (staff has no Supabase Auth session of its own) and for writing the
// auth_uid -> contract_no mapping during login. Never expose this key to
// the browser.
export function getServiceRoleClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

// Request-scoped client bound to the customer's session cookies. Every
// query made with this client is subject to RLS as that specific customer
// (their contract_no comes from the JWT's app_metadata, not from anything
// the client claims in the request body).
export async function getSessionClient() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
      },
    },
  });
}

/**
 * Resolves the calling customer's session client + verified contract_no.
 * Returns null if there is no valid, complete customer session (no
 * fallback to an unrestricted client) — callers must treat null as "deny".
 */
export async function requireCustomerSession() {
  const client = await getSessionClient();
  const { data, error } = await client.auth.getClaims();
  if (error || !data?.claims || data.claims.role !== "authenticated") {
    return null;
  }
  const contractNo = data.claims.app_metadata?.contract_no;
  if (!contractNo) {
    return null;
  }
  return { client, contractNo };
}

/**
 * For endpoints hit by both the customer chat UI and the staff dashboard.
 * A verified customer session -> scoped session client. No session at all
 * -> staff, service-role client (staff has no Supabase Auth of its own).
 * A session that exists but is missing its contract_no claim is a broken
 * identity mapping, not staff — deny rather than silently widening access.
 */
export async function resolveTicketActor() {
  const client = await getSessionClient();
  const { data, error } = await client.auth.getClaims();
  const hasSession = !error && !!data?.claims && data.claims.role === "authenticated";

  if (!hasSession) {
    return { role: "staff", client: getServiceRoleClient() };
  }
  const contractNo = data.claims.app_metadata?.contract_no;
  if (!contractNo) {
    return { role: "invalid" };
  }
  return { role: "customer", client, contractNo };
}

// Banned SQL keywords (case-insensitive, whole-word match)
const FORBIDDEN_KEYWORDS = [
  /\bINSERT\b/i, /\bUPDATE\b/i, /\bDELETE\b/i,
  /\bDROP\b/i, /\bALTER\b/i, /\bTRUNCATE\b/i,
  /\bCREATE\b/i, /\bGRANT\b/i, /\bREVOKE\b/i,
  /\bMERGE\b/i, /\bCOPY\b/i, /\bEXECUTE\b/i,
  /;\s*--/, // SQL comment injection
];

/**
 * Returns { isSafe, error }. Blocks any non-SELECT statement, dangerous
 * keywords, and (per CLAUDE.md data-access rules) any SQL that doesn't
 * scope itself to the logged-in customer's own contract_no.
 */
export function validateSql(sql, contractNo) {
  const cleaned = sql.trim().replace(/;+\s*$/, "").trim();

  if (!cleaned) {
    return { isSafe: false, error: "SQL ว่างเปล่า" };
  }

  const firstWord = cleaned.split(/\s+/, 1)[0].toUpperCase();
  if (firstWord !== "SELECT" && firstWord !== "WITH") {
    return { isSafe: false, error: `อนุญาตเฉพาะ SELECT/WITH เท่านั้น (พบ: ${firstWord})` };
  }

  for (const pattern of FORBIDDEN_KEYWORDS) {
    if (pattern.test(cleaned)) {
      return { isSafe: false, error: `พบ keyword ที่ไม่อนุญาต: ${pattern}` };
    }
  }

  if (contractNo && !cleaned.includes(contractNo)) {
    return { isSafe: false, error: "SQL ไม่ได้จำกัดเฉพาะสัญญาของลูกค้า (ต้องมี contract_no ของลูกค้าเอง)" };
  }

  return { isSafe: true, error: "" };
}

/**
 * Run SQL via the execute_readonly_sql Supabase RPC.
 * Returns { rows, error }.
 */
export async function executeSql(sql, contractNo) {
  const { isSafe, error } = validateSql(sql, contractNo);
  if (!isSafe) {
    return { rows: null, error: `SQL ถูกบล็อก: ${error}` };
  }

  const client = getSupabaseClient();
  const cleaned = sql.trim().replace(/;+\s*$/, "").trim();

  try {
    const { data, error: rpcError } = await client.rpc("execute_readonly_sql", {
      query_text: cleaned,
    });

    if (rpcError) {
      return { rows: null, error: `Database error: ${rpcError.message}` };
    }

    if (!data || (Array.isArray(data) && data.length === 0)) {
      return { rows: [], error: null };
    }

    return { rows: data, error: null };
  } catch (e) {
    return { rows: null, error: `Database error: ${String(e).slice(0, 300)}` };
  }
}
