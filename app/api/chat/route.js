import { NextResponse } from "next/server";
import { executeSql, requireCustomerSession } from "@/lib/supabase";
import { generateSql, generateNaturalAnswer } from "@/lib/gemini";

export async function POST(request) {
  const body = await request.json().catch(() => ({}));
  const question = (body.question || "").trim();
  const sessionId = body.session_id;

  if (!question || !sessionId) {
    return NextResponse.json(
      { sql: null, answer: null, data: null, error: "question, session_id ต้องระบุ" },
      { status: 400 }
    );
  }

  const session = await requireCustomerSession();
  if (!session) {
    return NextResponse.json(
      { sql: null, answer: null, data: null, error: "กรุณาเข้าสู่ระบบใหม่อีกครั้ง" },
      { status: 401 }
    );
  }
  const { client, contractNo } = session;

  // Short-term memory: last few turns of this session, scoped to this customer
  const { data: priorLogs } = await client
    .from("chat_logs")
    .select("user_question, natural_answer, created_at")
    .eq("session_id", sessionId)
    .eq("username", contractNo)
    .order("created_at", { ascending: true })
    .limit(4);

  const history = [];
  for (const row of priorLogs || []) {
    history.push({ role: "user", parts: [{ text: row.user_question }] });
    history.push({ role: "model", parts: [{ text: row.natural_answer || "..." }] });
  }

  const { sql, explanation } = await generateSql(question, contractNo, history);

  let answer = null;
  let data = null;
  let error = null;

  if (!sql) {
    answer = explanation || "ขออภัยครับ ไม่สามารถตอบคำถามนี้ได้ในระบบนี้ครับ";
    error = "OUT_OF_SCOPE";
  } else {
    const { rows, error: dbErr } = await executeSql(sql, contractNo);
    if (dbErr) {
      error = dbErr;
    } else {
      data = rows;
      answer = await generateNaturalAnswer(question, sql, rows, history);
    }
  }

  const { data: insertedLog, error: insertError } = await client
    .from("chat_logs")
    .insert({
      session_id: sessionId,
      username: contractNo,
      user_question: question,
      generated_sql: sql,
      natural_answer: answer,
      error_message: error,
    })
    .select("id")
    .single();

  if (insertError) {
    console.error("Failed to save chat log:", insertError.message);
  }

  return NextResponse.json({ sql, answer, data, error, chat_log_id: insertedLog?.id ?? null });
}
