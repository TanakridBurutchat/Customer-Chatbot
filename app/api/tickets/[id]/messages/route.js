import { NextResponse } from "next/server";
import { resolveTicketActor, requireCustomerSession, getServiceRoleClient } from "@/lib/supabase";

// A verified customer session -> RLS scopes this to their own ticket's
// messages. No session at all -> staff, unrestricted. A broken session is
// denied rather than falling through to staff access.
export async function GET(_request, { params }) {
  const { id } = await params;
  const actor = await resolveTicketActor();
  if (actor.role === "invalid") {
    return NextResponse.json({ ok: false, error: "กรุณาเข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });
  }

  const { data, error } = await actor.client
    .from("ticket_messages")
    .select("*")
    .eq("ticket_id", id)
    .order("created_at", { ascending: true });

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, messages: data || [] });
}

// POST { sender_type: 'customer' | 'agent', sender_id, message }
// customer -> requires a real session; RLS also enforces sender_id ===
// the caller's own contract_no and that the ticket belongs to them.
// agent -> staff-only, service role (staff has no Supabase Auth session).
export async function POST(request, { params }) {
  const { id } = await params;
  const body = await request.json().catch(() => ({}));
  const senderType = body.sender_type;
  const senderId = (body.sender_id || "").trim();
  const message = (body.message || "").trim();

  if (!["customer", "agent"].includes(senderType) || !senderId || !message) {
    return NextResponse.json(
      { ok: false, error: "sender_type, sender_id, message ต้องระบุ" },
      { status: 400 }
    );
  }

  let insertClient;
  if (senderType === "customer") {
    const session = await requireCustomerSession();
    if (!session || session.contractNo !== senderId) {
      return NextResponse.json({ ok: false, error: "กรุณาเข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });
    }
    insertClient = session.client;
  } else {
    insertClient = getServiceRoleClient();
  }

  const { data: inserted, error } = await insertClient
    .from("ticket_messages")
    .insert({ ticket_id: id, sender_type: senderType, sender_id: senderId, message })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Bump the ticket's updated_at so the staff board can sort by recent
  // activity. Always via service role — customers don't have an UPDATE
  // policy on tickets, and this bookkeeping step isn't part of their
  // authorization boundary.
  await getServiceRoleClient()
    .from("tickets")
    .update({ updated_at: new Date().toISOString() })
    .eq("id", id);

  return NextResponse.json({ ok: true, message: inserted });
}
