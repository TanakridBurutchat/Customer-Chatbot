"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { v4 as uuidv4 } from "uuid";
import SessionSidebar from "@/components/SessionSidebar";
import ChatWindow from "@/components/ChatWindow";

export default function ChatPage() {
  const router = useRouter();
  const [contractNo, setContractNo] = useState(null);
  const [customerName, setCustomerName] = useState("");
  const [sessionId, setSessionId] = useState(null);
  const [messages, setMessages] = useState([]);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTicket, setActiveTicket] = useState(null);
  const [contactingAdmin, setContactingAdmin] = useState(false);

  // Auth gate — redirect back to the customer login if no contract_no is stored.
  // Reads from localStorage (an external system), so setState here is
  // syncing React to that external source, not deriving from props/state.
  useEffect(() => {
    const storedContractNo = localStorage.getItem("contract_no");
    if (!storedContractNo) {
      router.replace("/customer");
      return;
    }
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setContractNo(storedContractNo);
    setCustomerName(localStorage.getItem("customer_name") || "");
    setSessionId(uuidv4());
  }, [router]);

  const loadSessions = useCallback(async (cNo) => {
    try {
      const res = await fetch(`/api/history?contract_no=${encodeURIComponent(cNo)}`);
      const result = await res.json();
      setSessions(result.sessions || []);
    } catch {
      // Non-fatal — sidebar just stays empty
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (contractNo) loadSessions(contractNo);
  }, [contractNo, loadSessions]);

  function handleNewChat() {
    setSessionId(uuidv4());
    setMessages([]);
    setActiveTicket(null);
  }

  async function handleSelectSession(sid) {
    if (sid === sessionId) return;
    setSessionId(sid);
    setActiveTicket(null);
    try {
      const res = await fetch(`/api/history?session_id=${encodeURIComponent(sid)}`);
      const result = await res.json();
      const loaded = [];
      for (const row of result.logs || []) {
        loaded.push({ role: "user", content: row.user_question });
        if (row.generated_sql || row.natural_answer || row.error_message) {
          loaded.push({
            role: "assistant",
            id: row.id,
            sql: row.generated_sql,
            natural_answer: row.natural_answer,
            data: null,
            error: row.error_message,
            feedback: row.feedback,
          });
        }
      }
      setMessages(loaded);
    } catch {
      setMessages([]);
    }
  }

  function handleLogout() {
    localStorage.removeItem("contract_no");
    localStorage.removeItem("customer_name");
    router.replace("/");
  }

  async function handleSend(question) {
    setMessages((prev) => [...prev, { role: "user", content: question }]);
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question,
          contract_no: contractNo,
          session_id: sessionId,
        }),
      });
      const result = await res.json();

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          id: result.chat_log_id,
          sql: result.sql,
          natural_answer: result.answer,
          data: result.data,
          error: result.error,
          feedback: null,
        },
      ]);

      loadSessions(contractNo);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          id: null,
          sql: null,
          natural_answer: null,
          data: null,
          error: "เชื่อมต่อระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง",
        },
      ]);
    } finally {
      setLoading(false);
    }
  }

  async function handleContactAdmin() {
    if (contactingAdmin || activeTicket) return;
    setContactingAdmin(true);
    try {
      const res = await fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contract_no: contractNo, session_id: sessionId }),
      });
      const result = await res.json();
      if (result.ok) {
        setActiveTicket(result.ticket);
        setMessages((prev) => [
          ...prev,
          {
            role: "system",
            content: `เปิด Ticket #${result.ticket.id} แล้ว: ${result.ticket.subject} — เจ้าหน้าที่จะติดต่อกลับเร็วๆ นี้ครับ`,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: "system", content: "เปิด Ticket ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        { role: "system", content: "เปิด Ticket ไม่สำเร็จ กรุณาลองใหม่อีกครั้ง" },
      ]);
    } finally {
      setContactingAdmin(false);
    }
  }

  if (!contractNo) return null;

  return (
    <div className="flex h-screen">
      <SessionSidebar
        sessions={sessions}
        currentSessionId={sessionId}
        onNewChat={handleNewChat}
        onSelectSession={handleSelectSession}
        customerName={customerName}
        onLogout={handleLogout}
      />
      <div className="flex flex-1 flex-col">
        <header className="border-b border-border px-6 py-4">
          <h1 className="text-lg font-semibold text-foreground">Next Capital — ผู้ช่วยของคุณ</h1>
          <p className="text-xs text-muted">สัญญาเลขที่ {contractNo}</p>
        </header>
        <ChatWindow
          messages={messages}
          onSend={handleSend}
          loading={loading}
          contractNo={contractNo}
          activeTicketId={activeTicket?.id || null}
          onContactAdmin={handleContactAdmin}
          contactingAdmin={contactingAdmin}
        />
      </div>
    </div>
  );
}
