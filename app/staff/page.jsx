"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const AGENTS = ["Agent001", "Agent002", "Agent003"];

export default function StaffLoginPage() {
  const router = useRouter();
  const [agentId, setAgentId] = useState("");

  function handleSubmit(e) {
    e.preventDefault();
    if (!agentId) return;
    localStorage.setItem("staff_agent_id", agentId);
    router.push("/staff/tickets");
  }

  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-sm">
        <button
          onClick={() => router.push("/")}
          className="mb-4 text-xs text-muted hover:text-foreground"
        >
          ← กลับ
        </button>
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold text-foreground">Next Capital</h1>
          <p className="mt-1 text-sm text-muted">ระบบ Ticket สำหรับเจ้าหน้าที่ Customer Service</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-border bg-surface p-6 shadow-lg"
        >
          <label htmlFor="agent_id" className="block text-sm font-medium text-foreground">
            เลือกชื่อผู้ใช้งาน
          </label>
          <select
            id="agent_id"
            value={agentId}
            onChange={(e) => setAgentId(e.target.value)}
            className="mt-2 w-full rounded-lg border border-border bg-surface-2 px-4 py-3 text-foreground focus:border-accent focus:outline-none"
          >
            <option value="" disabled>
              เลือกเจ้าหน้าที่
            </option>
            {AGENTS.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>

          <button
            type="submit"
            disabled={!agentId}
            className="mt-5 w-full rounded-lg bg-accent px-4 py-3 font-medium text-accent-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            เข้าสู่ระบบ
          </button>
        </form>
      </div>
    </main>
  );
}
