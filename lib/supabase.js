import { createClient } from "@supabase/supabase-js";

let supabase;

export function getSupabaseClient() {
  if (!supabase) {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    supabase = createClient(url, key);
  }
  return supabase;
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
