import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

// GET ?session_id=xxx        -> full chat log rows for one session
// GET ?contract_no=xxx       -> list of past sessions (for the sidebar)
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const sessionId = searchParams.get("session_id");
  const contractNo = searchParams.get("contract_no");

  const client = getSupabaseClient();

  if (sessionId) {
    const { data, error } = await client
      .from("chat_logs")
      .select("*")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ logs: data || [] });
  }

  if (contractNo) {
    const { data, error } = await client
      .from("chat_logs")
      .select("session_id, user_question, created_at")
      .eq("username", contractNo)
      .order("created_at", { ascending: true });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const sessions = new Map();
    for (const row of data || []) {
      if (!sessions.has(row.session_id)) {
        sessions.set(row.session_id, {
          session_id: row.session_id,
          title: row.user_question,
          last_created_at: row.created_at,
        });
      } else {
        sessions.get(row.session_id).last_created_at = row.created_at;
      }
    }

    const list = Array.from(sessions.values()).sort(
      (a, b) => new Date(b.last_created_at) - new Date(a.last_created_at)
    );

    return NextResponse.json({ sessions: list });
  }

  return NextResponse.json({ error: "ต้องระบุ session_id หรือ contract_no" }, { status: 400 });
}
