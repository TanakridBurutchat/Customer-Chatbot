import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

// GET -> list of { contract_no, customer_name } for the login dropdown.
// Demo-only: this intentionally lists every contract number so the login
// page can offer a picker instead of free text entry (per CLAUDE.md, this
// portal has no password gate). A real customer-facing deployment should
// not expose this endpoint.
export async function GET() {
  const client = getSupabaseClient();
  const { data, error } = await client
    .from("contracts")
    .select("contract_no, customer_name")
    .order("contract_no", { ascending: true })
    .limit(500);

  if (error) {
    return NextResponse.json({ contracts: [], error: error.message }, { status: 500 });
  }

  return NextResponse.json({ contracts: data || [], error: null });
}
