"use client";

import { useRouter } from "next/navigation";

export default function RoleSelectPage() {
  const router = useRouter();

  return (
    <main className="flex flex-1 items-center justify-center px-4">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold text-foreground">Next Capital</h1>
          <p className="mt-1 text-sm text-muted">กรุณาเลือกประเภทผู้ใช้งาน</p>
        </div>

        <div className="flex flex-col gap-4">
          <button
            onClick={() => router.push("/customer")}
            className="rounded-xl border border-border bg-surface p-6 text-left shadow-lg transition hover:border-accent"
          >
            <p className="text-base font-medium text-foreground">ลูกค้า</p>
            <p className="mt-1 text-sm text-muted">
              เข้าสู่ระบบด้วยเลขที่สัญญา เพื่อสอบถามข้อมูลสัญญาของคุณ
            </p>
          </button>

          <button
            onClick={() => router.push("/staff")}
            className="rounded-xl border border-border bg-surface p-6 text-left shadow-lg transition hover:border-accent"
          >
            <p className="text-base font-medium text-foreground">เจ้าหน้าที่ Customer Service</p>
            <p className="mt-1 text-sm text-muted">
              เข้าสู่ระบบเพื่อดูและตอบกลับ Ticket ของลูกค้า
            </p>
          </button>
        </div>
      </div>
    </main>
  );
}
