import { NextResponse } from "next/server";
import { requireCustomerSession } from "@/lib/supabase";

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

  const session = await requireCustomerSession();
  if (!session) {
    return NextResponse.json({ ok: false, error: "กรุณาเข้าสู่ระบบใหม่อีกครั้ง" }, { status: 401 });
  }

  // RLS scopes this update to chat_logs owned by the calling customer. If
  // chatLogId belongs to someone else, this matches zero rows rather than
  // erroring — .select().single() surfaces that as an explicit failure
  // instead of a false "ok: true".
  const { data: updated, error } = await session.client
    .from("chat_logs")
    .update({
      feedback,
      feedback_reason: reason,
      feedback_at: new Date().toISOString(),
    })
    .eq("id", chatLogId)
    .select("id")
    .maybeSingle();

  if (error) {
    return NextResponse.json({ ok: false, error: error.message }, { status: 500 });
  }
  if (!updated) {
    return NextResponse.json({ ok: false, error: "ไม่พบข้อความนี้" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}
