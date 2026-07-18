import { NextResponse } from "next/server";
import { getSupabaseClient } from "@/lib/supabase";

// POST { chat_log_id, feedback: 'up' | 'down', reason?: string }
// Records how the customer rated a single Gen AI answer, for tracking
// answer quality. This is intentionally separate from the ticketing system.
export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const chatLogId = body.chat_log_id;
  const feedback = body.feedback;
  const reason = (body.reason || "").trim() || null;

  if (!chatLogId || (feedback !== "up" && feedback !== "down")) {
    return NextResponse.json(
      { ok: false, error: "chat_log_id และ feedback ('up'/'down') ต้องระบุ" },
      { status: 400 }
    );
  }

  const client = getSupabaseClient();
  const { error } = await client
    .from("chat_logs")
    .update({
      feedback,
      feedback_reason: reason,
      feedback_at: new Date().toISOString(),
    })
    .eq("id", chatLogId);

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
