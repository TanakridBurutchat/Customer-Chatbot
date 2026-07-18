"use client";

import { useEffect, useRef, useState } from "react";
import MessageBubble from "./MessageBubble";
import TicketPanel from "./TicketPanel";

const EXAMPLE_QUESTIONS = [
  "ผมค้างชำระกี่งวด",
  "งวดหน้าต้องจ่ายเท่าไหร่ วันไหน",
  "ประกัน PA ของผมหมดอายุวันไหน",
  "สัญญาของผมเหลืออีกกี่งวด",
  "ยอดคงเหลือที่ต้องผ่อนทั้งหมดเท่าไหร่",
];

export default function ChatWindow({
  messages,
  onSend,
  loading,
  contractNo,
  activeTicketId,
  onContactAdmin,
  contactingAdmin,
}) {
  const [input, setInput] = useState("");
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  function handleSubmit(e) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;
    onSend(trimmed);
    setInput("");
  }

  return (
    <div className="flex h-full flex-1 flex-col">
      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-4">
          {messages.length === 0 && (
            <div className="rounded-xl border border-border bg-surface p-5">
              <p className="text-sm text-muted">ลองถามคำถามเหล่านี้ดูได้เลยครับ</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {EXAMPLE_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    onClick={() => onSend(q)}
                    disabled={loading}
                    className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-xs text-foreground hover:border-accent disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((msg, i) => (
            <MessageBubble key={i} message={msg} />
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-sm border border-border bg-surface px-4 py-2.5">
                <span className="text-sm text-muted">กำลังคิด...</span>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>
      </div>

      {activeTicketId && (
        <div className="px-4">
          <TicketPanel ticketId={activeTicketId} contractNo={contractNo} />
        </div>
      )}

      <form onSubmit={handleSubmit} className="border-t border-border bg-background px-4 py-4">
        <div className="mx-auto flex max-w-2xl items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="พิมพ์คำถามของคุณ (ภาษาไทย/อังกฤษ)..."
            disabled={loading}
            className="flex-1 rounded-lg border border-border bg-surface px-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="rounded-lg bg-accent px-5 py-2.5 font-medium text-accent-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            ส่ง
          </button>
        </div>
        <div className="mx-auto mt-2 flex max-w-2xl justify-end">
          <button
            type="button"
            onClick={onContactAdmin}
            disabled={contactingAdmin || !!activeTicketId}
            className="text-xs text-muted hover:text-accent disabled:opacity-50"
          >
            {activeTicketId
              ? "ติดต่อ Admin แล้ว (ดูสถานะด้านบน)"
              : contactingAdmin
              ? "กำลังเปิด Ticket..."
              : "ติดต่อ Admin"}
          </button>
        </div>
      </form>
    </div>
  );
}
