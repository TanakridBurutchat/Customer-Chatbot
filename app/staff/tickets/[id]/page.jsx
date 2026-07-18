"use client";

import { use, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

const STATUS_LABEL = { Pending: "รอรับเรื่อง", Working: "กำลังดำเนินการ", Closed: "ปิดแล้ว" };

export default function StaffTicketDetailPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const [agentId, setAgentId] = useState(null);
  const [ticket, setTicket] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);
  const bottomRef = useRef(null);

  useEffect(() => {
    const stored = localStorage.getItem("staff_agent_id");
    if (!stored) {
      router.replace("/staff");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAgentId(stored);
  }, [router]);

  const poll = useCallback(async () => {
    try {
      const [tRes, mRes] = await Promise.all([
        fetch(`/api/tickets/${id}`),
        fetch(`/api/tickets/${id}/messages`),
      ]);
      const tResult = await tRes.json();
      const mResult = await mRes.json();
      if (tResult.ok) setTicket(tResult.ticket);
      if (mResult.ok) setMessages(mResult.messages);
    } catch {
      // Non-fatal — try again on next tick
    }
  }, [id]);

  useEffect(() => {
    if (!agentId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    poll();
    const interval = setInterval(poll, 5000);
    return () => clearInterval(interval);
  }, [agentId, poll]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function handleSend(e) {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || sending || ticket?.status === "Closed") return;
    setSending(true);
    try {
      await fetch(`/api/tickets/${id}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sender_type: "agent", sender_id: agentId, message: trimmed }),
      });
      setInput("");
      poll();
    } finally {
      setSending(false);
    }
  }

  async function updateStatus(status) {
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/tickets/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const result = await res.json();
      if (result.ok) setTicket(result.ticket);
    } finally {
      setUpdatingStatus(false);
    }
  }

  if (!agentId || !ticket) return null;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <button
            onClick={() => router.push("/staff/tickets")}
            className="text-xs text-muted hover:text-foreground"
          >
            ← กลับไป Ticket Board
          </button>
          <h1 className="mt-1 text-lg font-semibold text-foreground">
            #{ticket.id} — {ticket.subject}
          </h1>
          <p className="text-xs text-muted">
            สัญญา {ticket.contract_no}
            {ticket.customer_name ? ` — ${ticket.customer_name}` : ""} · สถานะ:{" "}
            {STATUS_LABEL[ticket.status]}
          </p>
        </div>
        <div className="flex gap-2">
          {ticket.status === "Pending" && (
            <button
              onClick={() => updateStatus("Working")}
              disabled={updatingStatus}
              className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-foreground hover:opacity-90 disabled:opacity-50"
            >
              เริ่มดำเนินการ
            </button>
          )}
          {ticket.status === "Working" && (
            <button
              onClick={() => updateStatus("Closed")}
              disabled={updatingStatus}
              className="rounded-lg border border-border px-4 py-2 text-sm text-foreground hover:border-danger hover:text-danger disabled:opacity-50"
            >
              ปิด Ticket
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <div className="mx-auto flex max-w-2xl flex-col gap-3">
          {messages.length === 0 && (
            <p className="text-center text-sm text-muted">ยังไม่มีข้อความในบทสนทนานี้</p>
          )}
          {messages.map((m) => (
            <div key={m.id} className={`flex ${m.sender_type === "agent" ? "justify-end" : "justify-start"}`}>
              <div
                className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-sm ${
                  m.sender_type === "agent"
                    ? "rounded-br-sm bg-accent text-accent-foreground"
                    : "rounded-bl-sm border border-border bg-surface text-foreground"
                }`}
              >
                {m.sender_type === "customer" && (
                  <p className="mb-0.5 text-xs font-medium opacity-70">ลูกค้า</p>
                )}
                <p className="whitespace-pre-wrap">{m.message}</p>
              </div>
            </div>
          ))}
          <div ref={bottomRef} />
        </div>
      </div>

      <form onSubmit={handleSend} className="border-t border-border bg-background px-4 py-4">
        <div className="mx-auto flex max-w-2xl gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={sending || ticket.status === "Closed"}
            placeholder={ticket.status === "Closed" ? "Ticket นี้ปิดแล้ว" : "พิมพ์ข้อความถึงลูกค้า..."}
            className="flex-1 rounded-lg border border-border bg-surface px-4 py-2.5 text-foreground placeholder:text-muted focus:border-accent focus:outline-none disabled:opacity-50"
          />
          <button
            type="submit"
            disabled={sending || !input.trim() || ticket.status === "Closed"}
            className="rounded-lg bg-accent px-5 py-2.5 font-medium text-accent-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            ส่ง
          </button>
        </div>
      </form>
    </div>
  );
}
