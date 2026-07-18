"use client";

const COLUMNS = [
  { status: "Pending", label: "รอรับเรื่อง" },
  { status: "Working", label: "กำลังดำเนินการ" },
  { status: "Closed", label: "ปิดแล้ว" },
];

function formatTime(iso) {
  if (!iso) return "";
  return new Date(iso).toLocaleString("th-TH", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function TicketBoard({ tickets, onSelect }) {
  return (
    <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-4 md:grid-cols-3">
      {COLUMNS.map((col) => {
        const colTickets = tickets.filter((t) => t.status === col.status);
        return (
          <div key={col.status} className="flex flex-col rounded-xl border border-border bg-surface">
            <div className="border-b border-border px-4 py-3">
              <p className="text-sm font-medium text-foreground">
                {col.label} <span className="text-muted">({colTickets.length})</span>
              </p>
            </div>
            <div className="flex flex-1 flex-col gap-2 overflow-y-auto p-3">
              {colTickets.length === 0 && (
                <p className="px-1 text-xs text-muted">ไม่มี Ticket ในสถานะนี้</p>
              )}
              {colTickets.map((t) => (
                <button
                  key={t.id}
                  onClick={() => onSelect(t.id)}
                  className="rounded-lg border border-border bg-surface-2 p-3 text-left transition hover:border-accent"
                >
                  <p className="text-xs text-muted">#{t.id} · สัญญา {t.contract_no}</p>
                  <p className="mt-1 text-sm text-foreground">{t.subject}</p>
                  <p className="mt-1 text-xs text-muted">{formatTime(t.updated_at)}</p>
                </button>
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
