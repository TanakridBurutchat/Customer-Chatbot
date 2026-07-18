"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export default function LoginPage() {
  const router = useRouter();
  const [contracts, setContracts] = useState([]);
  const [contractsLoading, setContractsLoading] = useState(true);
  const [contractsError, setContractsError] = useState("");
  const [contractNo, setContractNo] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    async function loadContracts() {
      try {
        const res = await fetch("/api/contracts");
        const result = await res.json();
        if (result.error) {
          setContractsError("โหลดรายชื่อสัญญาไม่สำเร็จ");
        } else {
          setContracts(result.contracts || []);
        }
      } catch {
        setContractsError("โหลดรายชื่อสัญญาไม่สำเร็จ");
      } finally {
        setContractsLoading(false);
      }
    }
    loadContracts();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    const trimmed = contractNo.trim();
    if (!trimmed) return;

    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contract_no: trimmed }),
      });
      const result = await res.json();

      if (!result.valid) {
        setError(result.error || "ไม่พบเลขที่สัญญานี้ในระบบ");
        setLoading(false);
        return;
      }

      localStorage.setItem("contract_no", trimmed);
      localStorage.setItem("customer_name", result.customer_name || "");
      router.push("/customer/chat");
    } catch (err) {
      setError("เชื่อมต่อระบบไม่สำเร็จ กรุณาลองใหม่อีกครั้ง");
      setLoading(false);
    }
  }

  const selectDisabled = contractsLoading || !!contractsError;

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
          <p className="mt-1 text-sm text-muted">ผู้ช่วยส่วนตัวลูกค้า — เลือกเลขที่สัญญาเพื่อเข้าสู่ระบบ</p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="rounded-xl border border-border bg-surface p-6 shadow-lg"
        >
          <label htmlFor="contract_no" className="block text-sm font-medium text-foreground">
            เลขที่สัญญา
          </label>
          <select
            id="contract_no"
            value={contractNo}
            onChange={(e) => setContractNo(e.target.value)}
            disabled={selectDisabled}
            className="mt-2 w-full rounded-lg border border-border bg-surface-2 px-4 py-3 text-foreground focus:border-accent focus:outline-none disabled:opacity-50"
          >
            <option value="" disabled>
              {contractsLoading
                ? "กำลังโหลดรายชื่อสัญญา..."
                : contractsError
                ? "โหลดรายชื่อสัญญาไม่สำเร็จ"
                : "เลือกเลขที่สัญญา"}
            </option>
            {contracts.map((c) => (
              <option key={c.contract_no} value={c.contract_no}>
                {c.contract_no}
                {c.customer_name ? ` — ${c.customer_name}` : ""}
              </option>
            ))}
          </select>

          {(error || contractsError) && (
            <p className="mt-3 text-sm text-danger">{error || contractsError}</p>
          )}

          <button
            type="submit"
            disabled={loading || selectDisabled || !contractNo}
            className="mt-5 w-full rounded-lg bg-accent px-4 py-3 font-medium text-accent-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "กำลังตรวจสอบ..." : "เข้าสู่ระบบ"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs text-muted">
          ระบบนี้แสดงข้อมูลเฉพาะสัญญาของคุณเท่านั้น
        </p>
      </div>
    </main>
  );
}
