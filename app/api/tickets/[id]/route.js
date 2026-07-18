import { NextResponse } from "next/server";
import { resolveTicketActor, getServiceRoleClient } from "@/lib/supabase";

const VALID_STATUSES = ["Pending", "Working", "Closed"];

// A verified customer session -> RLS scopes this to their own ticket.
// No session at all -> staff, unrestricted. A broken session (authenticated
// but no contract_no claim) is denied rather than falling through to staff
// access.
export async function GET(_request, { params }) {
  const { id } = await params;
  const actor = await resolveTicketActor();
  if (actor.role === "invalid") {
    return NextResponse.json({ ok: false, error: "กรุณาเข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });
  }
  const client = actor.client;

  const { data: ticket, error } = await client
    .from("tickets")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  if (!ticket) {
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

// PATCH { status: 'Pending' | 'Working' | 'Closed' } — staff-only action.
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

  const client = getServiceRoleClient();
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
