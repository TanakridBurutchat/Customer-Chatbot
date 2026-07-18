import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

const VALID_STATUSES = ["Pending", "Working", "Closed"];

// GET ?contract_no=xxx (customer side: 404s if the ticket isn't theirs)
// GET with no contract_no (staff board: unrestricted)
export async function GET(request, { params }) {
  const { id } = await params;
  const { searchParams } = new URL(request.url);
  const contractNo = searchParams.get("contract_no");
  const client = getSupabaseClient();

  const { data: ticket, error } = await client
    .from("tickets")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  if (!ticket || (contractNo && ticket.contract_no !== contractNo)) {
    return NextResponse.json({ ok: false, error: "ไม่พบ Ticket นี้" }, { status: 404 });
  }

  const { data: contract } = await client
    .from("contracts")
    .select("customer_name")
    .eq("contract_no", ticket.contract_no)
    .maybeSingle();

  return NextResponse.json({
    ok: true,
    ticket: { ...ticket, customer_name: contract?.customer_name || null },
  });
}

// PATCH { status: 'Pending' | 'Working' | 'Closed' }
export async function PATCH(request, { params }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const status = body.status;

  if (!VALID_STATUSES.includes(status)) {
    return NextResponse.json(
      { ok: false, error: `status ต้องเป็นหนึ่งใน ${VALID_STATUSES.join(", ")}` },
      { status: 400 }
    );
  }

  const client = getSupabaseClient();
  const update = { status, updated_at: new Date().toISOString() };
  if (status === "Closed") update.closed_at = new Date().toISOString();

  const { data: ticket, error } = await client
    .from("tickets")
    .update(update)
    .eq("id", id)
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, ticket });
}
