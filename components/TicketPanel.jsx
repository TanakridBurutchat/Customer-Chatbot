"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const STATUS_LABEL = { Pending: "รอเจ้าหน้าที่รับเรื่อง", Working: "เจ้าหน้าที่กำลังดูแล", Closed: "ปิดเรื่องแล้ว" };
const STATUS_COLOR = { Pending: "text-muted", Working: "text-accent", Closed: "text-muted" };

export default function TicketPanel({ ticketId, contractNo }) {
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [expanded, setExpanded] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [seenCount, setSeenCount] = useState(0);
  const bottomRef = useRef(null);

  const poll = useCallback(async () => {
    try {
      const qs = `?contract_no=${encodeURIComponent(contractNo)}`;
      const [tRes, mRes] = await Promise.all([
        fetch(`/api/tickets/${ticketId}${qs}`),
        fetch(`/api/tickets/${ticketId}/messages${qs}`),
      ]);
      const tResult = await tRes.json();
      const mResult = await mRes.json();
      if (tResult.ok) setTicket(tResult.ticket);
      if (mResult.ok) setMessages(mResult.messages);
    } catch {
      // Non-fatal — try again on next tick
    }
  }, [ticketId, contractNo]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    poll();
    const interval = setInterval(poll, 6000);
    return () => clearInterval(interval);
  }, [poll]);

  useEffect(() => {
    if (expanded) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSeenCount(messages.length);
    }
  }, [messages, expanded]);

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending || ticket?.status === "Closed") return;
    setSending(true);
    try {
      await fetch(`/api/tickets/${ticketId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender_type: "customer", sender_id: contractNo, message: trimmed }),
      });
      setInput("");
      poll();
    } finally {
      setSending(false);
    }
  }

  if (!ticket) return null;

  const unread = !expanded && messages.length > seenCount;

  return (
    <div className="mx-auto mb-3 w-full max-w-2xl rounded-xl border border-border bg-surface">
      <button
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <div>
          <p className="text-sm font-medium text-foreground">
            Ticket #{ticket.id} — {ticket.subject}
            {unread && <span className="ml-2 inline-block h-2 w-2 rounded-full bg-accent" />}
          </p>
          <p className={`text-xs ${STATUS_COLOR[ticket.status]}`}>{STATUS_LABEL[ticket.status]}</p>
        </div>
        <span className="text-xs text-muted">{expanded ? "▾" : "▸"}</span>
      </button>

      {expanded && (
        <div className="border-t border-border">
          <div className="flex max-h-64 flex-col gap-2 overflow-y-auto px-4 py-3">
            {messages.length === 0 && (
              <p className="text-xs text-muted">ยังไม่มีข้อความ — เจ้าหน้าที่จะติดต่อกลับเร็วๆ นี้ครับ</p>
            )}
            {messages.map((m) => (
              <div key={m.id} className={`flex ${m.sender_type === "customer" ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[80%] rounded-xl px-3 py-1.5 text-xs ${
                    m.sender_type === "customer"
                      ? "bg-accent text-accent-foreground"
                      : "border border-border bg-surface-2 text-foreground"
                  }`}
                >
                  {m.sender_type === "agent" && (
                    <p className="mb-0.5 text-[10px] font-medium opacity-70">{m.sender_id}</p>
                  )}
                  <p className="whitespace-pre-wrap">{m.message}</p>
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          <form onSubmit={handleSend} className="flex gap-2 border-t border-border px-3 py-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              disabled={sending || ticket.status === "Closed"}
              placeholder={ticket.status === "Closed" ? "Ticket นี้ปิดแล้ว" : "พิมพ์ข้อความถึงเจ้าหน้าที่..."}
              className="flex-1 rounded-lg border border-border bg-surface-2 px-3 py-1.5 text-xs text-foreground placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={sending || !input.trim() || ticket.status === "Closed"}
              className="rounded-lg bg-accent px-3 py-1.5 text-xs font-medium text-accent-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              ส่ง
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
