import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";
import { generateTicketSubject } from "@/lib/gemini";

// POST { contract_no, session_id } -> creates a ticket, subject written by AI
// from this session's chat history. Returns the created ticket.
export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const contractNo = (body.contract_no || "").trim();
  const sessionId = body.session_id;

  if (!contractNo || !sessionId) {
    return NextResponse.json(
      { ok: false, error: "contract_no และ session_id ต้องระบุ" },
      { status: 400 }
    );
  }

  const client = getSupabaseClient();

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

// GET (staff board: no params -> all tickets)
// GET ?contract_no=xxx (customer side: their own tickets only)
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const contractNo = searchParams.get("contract_no");

  const client = getSupabaseClient();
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
