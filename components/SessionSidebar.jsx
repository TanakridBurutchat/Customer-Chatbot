"use client";

function truncate(title, max = 28) {
  if (!title) return "การสนทนา";
  return title.length > max ? title.slice(0, max) + "..." : title;
}

export default function SessionSidebar({
  sessions,
  currentSessionId,
  onNewChat,
  onSelectSession,
  customerName,
  onLogout,
}) {
  return (
    <aside className="flex h-full w-72 flex-col border-r border-border bg-surface">
      <div className="border-b border-border p-4">
        <p className="text-sm font-medium text-foreground">{customerName || "ลูกค้า"}</p>
        <button
          onClick={onLogout}
          className="mt-1 text-xs text-muted hover:text-danger"
        >
          ออกจากระบบ
        </button>
      </div>

      <div className="p-3">
        <button
          onClick={onNewChat}
          className="w-full rounded-lg bg-accent px-3 py-2 text-sm font-medium text-accent-foreground hover:opacity-90"
        >
          + แชทใหม่
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-3 pb-3">
        <p className="px-1 pb-2 text-xs uppercase tracking-wide text-muted">
          ประวัติการสนทนา
        </p>
        <div className="flex flex-col gap-1">
          {sessions.length === 0 && (
            <p className="px-1 text-xs text-muted">ยังไม่มีประวัติการสนทนา</p>
          )}
          {sessions.map((s) => {
            const isCurrent = s.session_id === currentSessionId;
            return (
              <button
                key={s.session_id}
                onClick={() => onSelectSession(s.session_id)}
                className={`truncate rounded-lg px-3 py-2 text-left text-sm ${
                  isCurrent
                    ? "bg-surface-2 text-foreground"
                    : "text-muted hover:bg-surface-2 hover:text-foreground"
                }`}
                title={s.title}
              >
                {isCurrent ? "📍 " : "📄 "}
                {truncate(s.title)}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
