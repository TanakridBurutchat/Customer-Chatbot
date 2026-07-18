import { NextResponse } from "next/server";
import { requireCustomerSession, getServiceRoleClient } from "@/lib/supabase";
import { generateTicketSubject } from "@/lib/gemini";

// POST { session_id } -> creates a ticket for the calling customer, subject
// written by AI from this session's chat history. Returns the created ticket.
export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const sessionId = body.session_id;

  if (!sessionId) {
    return NextResponse.json({ ok: false, error: "session_id ต้องระบุ" }, { status: 400 });
  }

  const session = await requireCustomerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "กรุณาเข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });
  }
  const { client, contractNo } = session;

  const { data: logs } = await client
    .from("chat_logs")
    .select("user_question, natural_answer")
    .eq("session_id", sessionId)
    .eq("username", contractNo)
    .order("created_at", { ascending: true });

  const conversationText = (logs || [])
    .map((row) => `ลูกค้า: ${row.user_question}\nผู้ช่วย: ${row.natural_answer || ""}`)
    .join("\n\n");

  const subject = await generateTicketSubject(conversationText);

  const { data: ticket, error } = await client
    .from("tickets")
    .insert({
      contract_no: contractNo,
      session_id: sessionId,
      subject,
      status: "Pending",
    })
    .select("*")
    .single();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, ticket });
}

// GET (staff board only — service role, no customer caller uses this route)
// Optional ?contract_no=xxx lets staff filter the board by contract.
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const contractNo = searchParams.get("contract_no");

  const client = getServiceRoleClient();
  let query = client.from("tickets").select("*").order("created_at", { ascending: false });

  if (contractNo) {
    query = query.eq("contract_no", contractNo);
  }

  const { data, error } = await query;

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, tickets: data || [] });
}
