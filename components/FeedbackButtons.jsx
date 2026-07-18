"use client";

import { useState } from "react";

function ThumbIcon({ down = false }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      className={`h-4 w-4 ${down ? "rotate-180" : ""}`}
    >
      <path d="M7 10v11H4a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1h3Zm0 0 4.5-8.5a1.5 1.5 0 0 1 2.8.7l-.7 5.8H18a2 2 0 0 1 2 2.3l-1.3 7A2 2 0 0 1 16.8 21H7" />
    </svg>
  );
}

// message.id (chat_log_id) may be null right when a brand-new answer just
// streamed in but the insert hasn't resolved yet — guard against that.
export default function FeedbackButtons({ chatLogId, initialFeedback = null }) {
  const [feedback, setFeedback] = useState(initialFeedback);
  const [showReasonBox, setShowReasonBox] = useState(false);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (!chatLogId) return null;

  async function submit(value, reasonText) {
    setSubmitting(true);
    try {
      await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_log_id: chatLogId, feedback: value, reason: reasonText }),
      });
      setFeedback(value);
      setShowReasonBox(false);
    } catch {
      // Non-fatal — feedback is a nice-to-have signal, don't block the chat UI
    } finally {
      setSubmitting(false);
    }
  }

  if (feedback) {
    return (
      <p className="mt-2 border-t border-border pt-2 text-xs text-muted">
        {feedback === "up" ? "ขอบคุณสำหรับความคิดเห็นครับ 👍" : "ขอบคุณสำหรับความคิดเห็นครับ เราจะนำไปปรับปรุงต่อไป"}
      </p>
    );
  }

  return (
    <div className="mt-2 border-t border-border pt-2">
      {!showReasonBox ? (
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted">คำตอบนี้ช่วยเหลือคุณหรือไม่</span>
          <button
            type="button"
            disabled={submitting}
            onClick={() => submit("up")}
            aria-label="คำตอบนี้ช่วยเหลือ"
            className="rounded-full p-1 text-muted hover:bg-surface-2 hover:text-accent disabled:opacity-50"
          >
            <ThumbIcon />
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={() => setShowReasonBox(true)}
            aria-label="คำตอบนี้ไม่ช่วยเหลือ"
            className="rounded-full p-1 text-muted hover:bg-surface-2 hover:text-danger disabled:opacity-50"
          >
            <ThumbIcon down />
          </button>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          <span className="text-xs text-muted">ขอบคุณสำหรับความคิดเห็น ช่วยบอกเหตุผลได้ไหมครับ (ไม่บังคับ)</span>
          <textarea
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            placeholder="เช่น คำตอบไม่ตรงกับที่ถาม..."
            className="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none"
          />
          <div className="flex gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => submit("down", reason.trim() || null)}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground hover:opacity-90 disabled:opacity-50"
            >
              ส่ง
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => submit("down", null)}
              className="rounded-lg border border-border px-3 py-1.5 text-xs text-muted hover:text-foreground disabled:opacity-50"
            >
              ข้าม
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
