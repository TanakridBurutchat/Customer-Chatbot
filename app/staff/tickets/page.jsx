"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import TicketBoard from "@/components/staff/TicketBoard";

export default function StaffTicketsPage() {
  const router = useRouter();
  const [agentId, setAgentId] = useState(null);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const stored = localStorage.getItem("staff_agent_id");
    if (!stored) {
      router.replace("/staff");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setAgentId(stored);
  }, [router]);

  const loadTickets = useCallback(async () => {
    try {
      const res = await fetch("/api/tickets");
      const result = await res.json();
      if (result.ok) setTickets(result.tickets);
    } catch {
      // Non-fatal — board just stays stale until next poll
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!agentId) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    loadTickets();
    const interval = setInterval(loadTickets, 8000);
    return () => clearInterval(interval);
  }, [agentId, loadTickets]);

  function handleLogout() {
    localStorage.removeItem("staff_agent_id");
    router.replace("/");
  }

  if (!agentId) return null;

  return (
    <div className="flex h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border px-6 py-4">
        <div>
          <h1 className="text-lg font-semibold text-foreground">Next Capital — Ticket Board</h1>
          <p className="text-xs text-muted">เข้าสู่ระบบในชื่อ {agentId}</p>
        </div>
        <button onClick={handleLogout} className="text-xs text-muted hover:text-danger">
          ออกจากระบบ
        </button>
      </header>

      {loading ? (
        <div className="flex flex-1 items-center justify-center">
          <p className="text-sm text-muted">กำลังโหลด Ticket...</p>
        </div>
      ) : (
        <TicketBoard tickets={tickets} onSelect={(id) => router.push(`/staff/tickets/${id}`)} />
      )}
    </div>
  );
}
