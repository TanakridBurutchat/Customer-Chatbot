import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

export async function GET(_request, { params }) {
  const { id } = await params;
  const client = getSupabaseClient();

  const { data, error } = await client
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

  const client = getSupabaseClient();

  const { data: inserted, error } = await client
    .from("ticket_messages")
    .insert({ ticket_id: id, sender_type: senderType, sender_id: senderId, message })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  // Bump the ticket's updated_at so the staff board can sort by recent activity.
  await client.from("tickets").update({ updated_at: new Date().toISOString() }).eq("id", id);

  return NextResponse.json({ ok: true, message: inserted });
}
